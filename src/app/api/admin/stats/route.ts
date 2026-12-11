import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { normaliseUrl } from "@/lib/supabase";

/**
 * POST /api/admin/stats — private numbers for the owner (page: /admin).
 *
 * Locked on the server: the caller sends their sign-in token, the server checks it with
 * Supabase, and only user ids listed in ADMIN_USER_IDS (comma-separated, Vercel setting)
 * get an answer. Everyone else, including signed-out visitors and a missing setting,
 * gets a plain 404 so the page gives nothing away. Counts are read with the secret key,
 * which never leaves the server.
 */
const url = normaliseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
const admins = new Set(
  (process.env.ADMIN_USER_IDS ?? "")
    .split(/[\s,]+/)
    .map((s) => s.trim().replace(/^["']+|["']+$/g, "").toLowerCase())
    .filter(Boolean),
);

const DAYS = 30;
const DAY = 86_400_000;
const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

// The query builder's generic types are unwieldy; filters here are simple eq/is/not calls.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Query = any;
type Filter = (q: Query) => Query;

type Row = { created_at: string; user_id?: string; author_id?: string; parent_id?: string | null };

/** Rows created since `since`, read 1,000 at a time (Supabase's page size). */
async function since(db: SupabaseClient, table: string, cols: string, from: string, extra?: Filter): Promise<Row[]> {
  const out: Row[] = [];
  for (let page = 0; page < 50; page++) {
    let q = db.from(table).select(cols).gte("created_at", from).order("created_at").range(page * 1000, page * 1000 + 999);
    if (extra) q = extra(q);
    const { data, error } = await q;
    if (error) throw error;
    out.push(...((data ?? []) as unknown as Row[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function count(db: SupabaseClient, table: string, extra?: Filter): Promise<number | null> {
  let q = db.from(table).select("*", { count: "exact", head: true });
  if (extra) q = extra(q);
  const { count: n, error } = await q;
  return error ? null : (n ?? 0);
}

/** Runs a stat on its own so one missing table (say, debates not set up) doesn't sink the page. */
async function safe<T>(f: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await f();
  } catch {
    return fallback;
  }
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!url || !serviceKey || admins.size === 0 || !token) return notFound();
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: who, error } = await db.auth.getUser(token);
  if (error || !who.user || !admins.has(who.user.id.toLowerCase())) return notFound();

  let tz = "Europe/London";
  try {
    const asked = ((await request.json()) as { tz?: unknown }).tz;
    if (typeof asked === "string" && asked.length < 60) {
      new Intl.DateTimeFormat("en-GB", { timeZone: asked });
      tz = asked;
    }
  } catch {}
  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso));

  const now = Date.now();
  const from = new Date(now - DAYS * DAY).toISOString();
  const noSeed: Filter = (q) => q.eq("is_seed", false);

  // Sign-in times live on the auth users list (admin API), read 1,000 at a time.
  const users = await safe(async () => {
    const all: { id: string; created_at: string; last_sign_in_at?: string | null; email_confirmed_at?: string | null }[] = [];
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      all.push(...data.users);
      if (data.users.length < 1000) break;
    }
    return all;
  }, []);

  const [
    profiles, thoughtsTotal, repliesTotal, votesTotal, savesTotal, followsTotal, bubblesTotal, reportsTotal,
    debatesTotal, debatesDone, debatesWaiting, waitlistTotal,
    recentPosts, recentVotes, recentSaves, recentDebates,
  ] = await Promise.all([
    count(db, "profiles"),
    count(db, "contributions", (q) => noSeed(q).is("parent_id", null)),
    count(db, "contributions", (q) => noSeed(q).not("parent_id", "is", null)),
    count(db, "votes"),
    count(db, "saves"),
    count(db, "follows"),
    count(db, "bubbles"),
    count(db, "reports"),
    count(db, "debates"),
    count(db, "debates", (q) => q.eq("status", "done")),
    count(db, "debates", (q) => q.eq("status", "waiting")),
    count(db, "waitlist"),
    safe(() => since(db, "contributions", "created_at, author_id, parent_id", from, noSeed), []),
    safe(() => since(db, "votes", "created_at, user_id", from), []),
    safe(() => since(db, "saves", "created_at, user_id", from), []),
    safe(() => since(db, "debates", "created_at, a_id, b_id, status", from), []),
  ]);

  // Who did anything (signed in, posted, voted, saved, debated) in a window.
  const activeIn = (ms: number) => {
    const cut = now - ms;
    const ids = new Set<string>();
    for (const u of users) if (u.last_sign_in_at && Date.parse(u.last_sign_in_at) >= cut) ids.add(u.id);
    for (const r of recentPosts) if (Date.parse(r.created_at) >= cut && r.author_id) ids.add(r.author_id);
    for (const r of [...recentVotes, ...recentSaves]) if (Date.parse(r.created_at) >= cut && r.user_id) ids.add(r.user_id);
    for (const r of recentDebates as unknown as { created_at: string; a_id: string; b_id: string | null }[])
      if (Date.parse(r.created_at) >= cut) {
        ids.add(r.a_id);
        if (r.b_id) ids.add(r.b_id);
      }
    return ids.size;
  };

  // One row per day for the last 30 days, oldest first, in the viewer's time zone.
  const days = new Map<string, { day: string; signups: number; thoughts: number; replies: number; votes: number; debates: number }>();
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = dayOf(new Date(now - i * DAY).toISOString());
    days.set(d, { day: d, signups: 0, thoughts: 0, replies: 0, votes: 0, debates: 0 });
  }
  const bump = (iso: string, key: "signups" | "thoughts" | "replies" | "votes" | "debates") => {
    const row = days.get(dayOf(iso));
    if (row) row[key]++;
  };
  for (const u of users) bump(u.created_at, "signups");
  for (const r of recentPosts) bump(r.created_at, r.parent_id ? "replies" : "thoughts");
  for (const r of recentVotes) bump(r.created_at, "votes");
  for (const r of recentDebates) bump(r.created_at, "debates");

  const today = dayOf(new Date(now).toISOString());
  return Response.json(
    {
      generatedAt: new Date(now).toISOString(),
      timeZone: tz,
      accounts: {
        total: users.length || profiles,
        confirmed: users.filter((u) => u.email_confirmed_at).length,
        today: days.get(today)?.signups ?? 0,
        last7: users.filter((u) => Date.parse(u.created_at) >= now - 7 * DAY).length,
      },
      active: { day: activeIn(DAY), week: activeIn(7 * DAY), month: activeIn(30 * DAY) },
      content: { thoughts: thoughtsTotal, replies: repliesTotal, votes: votesTotal, saves: savesTotal, follows: followsTotal, bubbles: bubblesTotal, reports: reportsTotal },
      debates: { total: debatesTotal, finished: debatesDone, waiting: debatesWaiting },
      waitlist: waitlistTotal,
      daily: [...days.values()],
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
