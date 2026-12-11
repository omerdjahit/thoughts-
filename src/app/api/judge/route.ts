import { createClient } from "@supabase/supabase-js";
import { normaliseUrl } from "@/lib/supabase";
import seedJson from "@/data/seed.generated.json";
import type { SeedData } from "@/lib/types";
import type { DebateTurn, Side } from "@/lib/debate";
import { motionFor } from "@/lib/motions";
import { GeminiError, judgeAvailable, judgeDebate, validDebate } from "@/lib/judge";

/**
 * POST /api/judge — the AI judge for 1v1 debates (see lib/judge.ts).
 *
 * Rated debates (shared database): { id } of a debate that has finished its six turns. The
 * server reads the debate itself (so nobody can feed the judge a doctored transcript),
 * judges it and records the result and rating changes with the service key.
 * Practice games (against the AI, or pass-and-play on one device): { statement, turns };
 * the verdict is only returned, and no rating changes.
 */
const seed = seedJson as SeedData;
const url = normaliseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

// A light brake for pass-and-play so the free quota can't be drained from one place.
const recent = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  hits.push(now);
  recent.set(ip, hits);
  return hits.length > 12;
}

// Room for a retry and the fallback model when Gemini is busy.
export const maxDuration = 60;

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  if (!judgeAvailable())
    return fail(503, "The AI judge isn't switched on yet. Add a free Gemini key as GEMINI_API_KEY in Vercel.");
  let body: { id?: unknown; statement?: unknown; turns?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail(400, "Bad request");
  }

  if (body.id !== undefined) {
    if (!url || !serviceKey) return fail(503, "The judge needs SUPABASE_SECRET_KEY in Vercel to record results (docs/debates-setup.md).");
    if (typeof body.id !== "string") return fail(400, "Which debate?");
    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: d, error } = await db.from("debates").select("id, thought_id, status, verdict").eq("id", body.id).maybeSingle();
    if (error || !d) return fail(404, "Debate not found");
    if (d.status === "done") return Response.json({ verdict: d.verdict });
    if (d.status !== "judging") return fail(409, "This debate hasn't finished yet");
    const { data: rows } = await db.from("debate_turns").select("side, body, created_at").eq("debate_id", d.id).order("idx");
    const turns: DebateTurn[] = (rows ?? []).map((r) => ({ side: r.side as Side, body: r.body, at: r.created_at }));
    let statement = motionFor(d.thought_id)?.motion ?? seed.contributions.find((c) => c.id === d.thought_id)?.body;
    if (!statement) {
      const { data: c } = await db.from("contributions").select("body").eq("id", d.thought_id).maybeSingle();
      statement = c?.body;
    }
    if (!statement || !validDebate(statement, turns)) return fail(422, "This debate can't be judged");
    try {
      const verdict = await judgeDebate(statement, turns);
      const { error: e } = await db.rpc("settle_debate", { target: d.id, winner: verdict.winner, result: verdict });
      if (e) throw e;
      return Response.json({ verdict });
    } catch (e) {
      console.error("judge", e);
      return fail(502, e instanceof GeminiError ? e.reason : "The judge couldn't decide just now. Try again in a minute.");
    }
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (tooMany(ip)) return fail(429, "The judge has had a lot of debates from here this hour. Try again later.");
  if (!validDebate(body.statement, body.turns)) return fail(400, "That isn't a finished debate");
  try {
    return Response.json({ verdict: await judgeDebate(body.statement as string, body.turns) });
  } catch (e) {
    console.error("judge", e);
    return fail(502, e instanceof GeminiError ? e.reason : "The judge couldn't decide just now. Try again in a minute.");
  }
}
