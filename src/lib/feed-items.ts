import { isDailyId } from "./daily";
import { canVote, type Contribution } from "./types";

/** What can appear in the For You feed. */
export type FeedItem =
  | { kind: "thought"; key: string; thought: Contribution }
  | { kind: "swipe"; key: string; target: Contribution; parent: Contribution | undefined }
  | { kind: "chain"; key: string; chain: Contribution[] }
  | { kind: "daily"; key: string; prompt: Contribution };

/** Deterministic shuffle so the feed order is stable between visits. */
export function seededShuffle<T>(items: T[], seed = 7): T[] {
  const a = [...items];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const topRoot = (c: Contribution) => c.topicIds[c.topicIds.length - 1];

/** Reorder so neighbours come from different topics where possible (keeps the rest of the order). */
function spread(items: Contribution[]): Contribution[] {
  const left = [...items];
  const out: Contribution[] = [];
  while (left.length) {
    const last = out.length ? topRoot(out[out.length - 1]) : "";
    const i = left.findIndex((c) => topRoot(c) !== last);
    out.push(left.splice(i === -1 ? 0 : i, 1)[0]);
  }
  return out;
}

/** The longest run of replies down a conversation, from its root. */
function longestChain(root: Contribution, kids: Map<string, Contribution[]>): Contribution[] {
  let best = [root];
  for (const k of kids.get(root.id) ?? []) {
    const path = [root, ...longestChain(k, kids)];
    if (path.length > best.length) best = path;
  }
  return best;
}

/**
 * For You blends followed topics with discovery (roughly 2 followed : 1 other for now;
 * proper ranking comes in Phase 3). Following shows only followed topics.
 *
 * Between thoughts it mixes in quick "swipe" cards (an argument from the map you can
 * agree or disagree with) and, now and then, a "chain" of replies. The list is built from
 * the full pools and answered items are filtered out afterwards, so cards never jump
 * around as you work through the feed.
 */
export function buildFeed(
  contributions: Contribution[],
  isFollowed: (c: Contribution) => boolean,
  tab: "for-you" | "following",
  /** Id of today's daily question (known on the client only). */
  dailyToday?: string,
  /** Bumped by the refresh button for a fresh order (0 = the usual order). */
  shuffle = 0,
  /** Keys of cards already shown. They go to the back so a session never repeats until everything is seen. */
  seen: Record<string, true> = {},
): FeedItem[] {
  const byId = new Map(contributions.map((c) => [c.id, c]));
  const kids = new Map<string, Contribution[]>();
  for (const c of contributions) if (c.parentId) kids.set(c.parentId, [...(kids.get(c.parentId) ?? []), c]);

  // Unseen first (topics spread out), seen at the back.
  const fresh = (items: Contribution[], keyOf: (c: Contribution) => string) =>
    [...spread(items.filter((c) => !seen[keyOf(c)])), ...spread(items.filter((c) => seen[keyOf(c)]))];
  const roots0 = seededShuffle(contributions.filter((c) => !c.parentId && !isDailyId(c.id)), 7 + shuffle * 101); // daily questions have their own card
  const roots = fresh(roots0, (c) => c.id);
  const mine = roots.filter(isFollowed);
  let thoughts: Contribution[];
  if (tab === "following") thoughts = mine;
  else {
    const other = roots.filter((c) => !isFollowed(c));
    thoughts = [];
    const m = [...mine];
    while (m.length || other.length) {
      if (m.length) thoughts.push(m.shift()!);
      if (m.length) thoughts.push(m.shift()!);
      if (other.length) thoughts.push(other.shift()!);
    }
  }

  const inScope = (c: Contribution) => tab === "for-you" || isFollowed(c);
  // Arguments from the map: replies that can be agreed or disagreed with.
  const swipes = fresh(
    seededShuffle(contributions.filter((c) => c.parentId && canVote(c.type) && inScope(c)), 11 + shuffle * 101),
    (c) => `s:${c.id}`,
  );
  const chains = seededShuffle(roots0.filter(inScope), 13 + shuffle * 101)
    .map((r) => longestChain(r, kids))
    .filter((p) => p.length >= 3)
    .map((p) => p.slice(-5))
    .sort((a, b) => Number(!!seen[`c:${a[0].id}`]) - Number(!!seen[`c:${b[0].id}`]));

  const out: FeedItem[] = [];
  const today = dailyToday ? byId.get(dailyToday) : undefined;
  const dailyItem: FeedItem | null = tab === "for-you" && today ? { kind: "daily", key: `d:${today.id}`, prompt: today } : null;
  // Normally today's question leads. After a refresh it moves down a little so the top card is visibly new.
  if (dailyItem && shuffle === 0) out.push(dailyItem);
  let si = 0;
  let ci = 0;
  thoughts.forEach((t, i) => {
    out.push({ kind: "thought", key: t.id, thought: t });
    if ((i + 1) % 2 === 0 && si < swipes.length) {
      const target = swipes[si++];
      out.push({ kind: "swipe", key: `s:${target.id}`, target, parent: target.parentId ? byId.get(target.parentId) : undefined });
    }
    if ((i + 1) % 5 === 0 && ci < chains.length) {
      const chain = chains[ci++];
      out.push({ kind: "chain", key: `c:${chain[0].id}`, chain });
    }
  });
  if (dailyItem && shuffle > 0) out.splice(Math.min(4, out.length), 0, dailyItem);
  return out;
}
