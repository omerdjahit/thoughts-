import { voteTotals } from "./content";
import type { Contribution, VoteValue } from "./types";

export type SortMode = "best" | "newest" | "divided";

export const SORT_LABEL: Record<SortMode, string> = { best: "Best", newest: "Newest", divided: "Most divided" };

interface VoteState {
  myVotes: Record<string, VoteValue>;
  otherVotes: Record<string, { agree: number; disagree: number }>;
  contributions: Contribution[];
}

/**
 * Order replies. Best: most net agreement, with replies counting a little.
 * Newest: most recent first. Most divided: the closest split between agree and
 * disagree, weighted by how many people voted.
 */
export function sortReplies(list: Contribution[], mode: SortMode, s: VoteState): Contribution[] {
  const replyCount = new Map<string, number>();
  for (const c of s.contributions) if (c.parentId) replyCount.set(c.parentId, (replyCount.get(c.parentId) ?? 0) + 1);
  const order = new Map(list.map((c, i) => [c.id, i]));
  const score = (c: Contribution) => {
    const { agree, disagree } = voteTotals(c, s.myVotes[c.id], s.otherVotes[c.id]);
    const total = agree + disagree;
    if (mode === "best") return agree - disagree + 0.5 * (replyCount.get(c.id) ?? 0);
    if (mode === "divided") return total ? (Math.min(agree, disagree) / Math.max(agree, disagree)) * Math.log1p(total) : -1;
    return Date.parse(c.createdAt ?? "") || order.get(c.id)!;
  };
  return [...list].sort((a, b) => score(b) - score(a) || order.get(a.id)! - order.get(b.id)!);
}
