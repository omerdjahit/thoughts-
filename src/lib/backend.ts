import type { Contribution, ContributionType, VoteValue } from "./types";
import { supabase } from "./supabase";

/**
 * Everything that talks to the shared database. Each call is a no-op (or empty
 * result) when the database isn't configured, so callers don't need to check.
 */

export type VoteCounts = Record<string, { agree: number; disagree: number }>;

interface ContributionRow {
  id: string;
  author_id: string;
  author_name: string;
  type: ContributionType;
  body: string;
  parent_id: string | null;
  root_id: string | null;
  topic_ids: string[];
  stance: VoteValue | null;
  created_at: string;
}

export function fromRow(r: ContributionRow): Contribution {
  return {
    id: r.id,
    type: r.type,
    body: r.body,
    parentId: r.parent_id,
    rootId: r.root_id,
    topicIds: r.topic_ids,
    authorId: r.author_id,
    authorName: r.author_name,
    createdAt: r.created_at,
    ...(r.stance ? { stance: r.stance } : {}),
  };
}

const MAX_LOAD = 5000;

/** Everyone's thoughts and replies, oldest first. */
export async function loadContributions(): Promise<Contribution[]> {
  const db = supabase();
  if (!db) return [];
  const { data, error } = await db
    .from("contributions")
    .select("id, author_id, author_name, type, body, parent_id, root_id, topic_ids, stance, created_at")
    .order("created_at", { ascending: true })
    .limit(MAX_LOAD);
  if (error) throw error;
  return (data as ContributionRow[]).map(fromRow);
}

/** Agree/disagree totals across everyone (including the current user's own votes). */
export async function loadVoteCounts(): Promise<VoteCounts> {
  const db = supabase();
  if (!db) return {};
  const { data, error } = await db.rpc("vote_counts");
  if (error) throw error;
  const out: VoteCounts = {};
  for (const r of (data ?? []) as { contribution_id: string; agree: number; disagree: number }[]) {
    out[r.contribution_id] = { agree: Number(r.agree), disagree: Number(r.disagree) };
  }
  return out;
}

export interface MyData {
  votes: Record<string, VoteValue>;
  saved: string[];
  follows: string[];
}

export async function loadMine(): Promise<MyData> {
  const db = supabase();
  if (!db) return { votes: {}, saved: [], follows: [] };
  const [v, s, f] = await Promise.all([
    db.from("votes").select("contribution_id, value"),
    db.from("saves").select("contribution_id"),
    db.from("follows").select("topic_id"),
  ]);
  if (v.error) throw v.error;
  if (s.error) throw s.error;
  if (f.error) throw f.error;
  return {
    votes: Object.fromEntries((v.data ?? []).map((r) => [r.contribution_id, r.value as VoteValue])),
    saved: (s.data ?? []).map((r) => r.contribution_id as string),
    follows: (f.data ?? []).map((r) => r.topic_id as string),
  };
}

export async function insertContribution(c: Contribution) {
  const db = supabase();
  if (!db) return;
  const { error } = await db.from("contributions").insert({
    id: c.id,
    type: c.type,
    body: c.body,
    parent_id: c.parentId,
    root_id: c.rootId,
    topic_ids: c.topicIds,
    stance: c.stance ?? null,
  });
  if (error) throw error;
}

export async function putVote(contributionId: string, value: VoteValue | null) {
  const db = supabase();
  if (!db) return;
  const { error } =
    value === null
      ? await db.from("votes").delete().eq("contribution_id", contributionId)
      : await db.from("votes").upsert({ contribution_id: contributionId, value }, { onConflict: "user_id,contribution_id" });
  if (error) throw error;
}

export async function putSave(contributionId: string, on: boolean) {
  const db = supabase();
  if (!db) return;
  const { error } = on
    ? await db.from("saves").upsert({ contribution_id: contributionId }, { onConflict: "user_id,contribution_id" })
    : await db.from("saves").delete().eq("contribution_id", contributionId);
  if (error) throw error;
}

export async function putFollow(topicId: string, on: boolean) {
  const db = supabase();
  if (!db) return;
  const { error } = on
    ? await db.from("follows").upsert({ topic_id: topicId }, { onConflict: "user_id,topic_id" })
    : await db.from("follows").delete().eq("topic_id", topicId);
  if (error) throw error;
}

export async function putMany(table: "saves" | "follows", ids: string[]) {
  const db = supabase();
  if (!db || !ids.length) return;
  const col = table === "saves" ? "contribution_id" : "topic_id";
  const { error } = await db
    .from(table)
    .upsert(ids.map((id) => ({ [col]: id })), { onConflict: `user_id,${col}`, ignoreDuplicates: true });
  if (error) throw error;
}

/** New thoughts and replies from anyone, as they're posted. Returns an unsubscribe function. */
export function onNewContribution(cb: (c: Contribution) => void): () => void {
  const db = supabase();
  if (!db) return () => {};
  const channel = db
    .channel("contributions-feed")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "contributions" }, (payload) =>
      cb(fromRow(payload.new as ContributionRow)),
    )
    .subscribe();
  return () => {
    db.removeChannel(channel);
  };
}

/** Friendly wording for the errors people are likely to hit. */
export function explain(error: unknown): string {
  const msg = (error as { message?: string })?.message ?? String(error);
  if (/reserved/i.test(msg)) return "That display name is reserved. Please pick another.";
  if (/profiles_display_name_key|duplicate key/i.test(msg)) return "That display name is taken. Please pick another.";
  if (/invalid login credentials/i.test(msg)) return "That email and password don't match an account.";
  if (/email not confirmed/i.test(msg)) return "Please confirm your email first. Check your inbox for the link.";
  if (/already registered|already been registered/i.test(msg)) return "There's already an account with that email. Try signing in.";
  if (/password/i.test(msg) && /(characters|short|weak)/i.test(msg)) return "Please use a password of at least 8 characters.";
  if (/rate limit|too many/i.test(msg)) return "Too many tries just now. Please wait a minute and try again.";
  if (/database error saving new user/i.test(msg)) return "We couldn't create that account. The display name may be taken.";
  if (/failed to fetch|network/i.test(msg)) return "Can't reach the server. Check your connection and try again.";
  return msg;
}
