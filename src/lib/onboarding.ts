import { SEED, rootOf, rootTopics, topicsById } from "./content";
import { lineage, type Follows } from "./follows";
import type { Contribution } from "./types";
import type { Signal } from "@/store/onboarding";

const byId = new Map(SEED.contributions.map((c) => [c.id, c]));

/** Pick the listed thoughts that exist; fall back to a question from each territory. */
function pick(ids: string[], fallbackPerRoot: number): Contribution[] {
  const found = ids.map((id) => byId.get(id)).filter((c): c is Contribution => !!c && !c.parentId);
  if (found.length >= Math.min(ids.length, 3)) return found;
  return rootTopics.flatMap((r) =>
    SEED.contributions.filter((c) => !c.parentId && c.type === "question" && c.topicIds.includes(r.id)).slice(0, fallbackPerRoot),
  );
}

/** Five warm-up cards: a mix of questions, a perspective and an idea, from different territories. */
export const warmupCards = (): Contribution[] => pick(["t1", "t1348", "t1402", "t175", "t1675"], 1).slice(0, 5);

/** "Let us figure it out": one lively question from every territory. */
export const figureCards = (): Contribution[] =>
  pick(["t1140", "t1223", "t1266", "t220", "t1393", "t1437", "t396", "t1554", "t1613", "t1683", "t1708"], 1);

/** Where a thought lives, as "Sport › Football › Running". */
export function topicPath(c: Contribution): string[] {
  return lineage(c.topicIds[0])
    .reverse()
    .map((id) => topicsById.get(id)?.name ?? id);
}

/** The first-level subtopic a thought belongs to (e.g. Football for a Premier League thought), or its territory. */
function branchOf(c: Contribution): string {
  const path = lineage(c.topicIds[0]).reverse(); // [territory, branch, …]
  return path[1] ?? path[0];
}

/**
 * Work out what to follow from the cards: a branch for each card they answered, the whole
 * territory when they answered two or more there, nothing where they said not interested.
 */
export function inferFollows(signals: Record<string, Signal>, fallback: string[]): Follows {
  const engagedByRoot = new Map<string, Contribution[]>();
  const notInterested = new Set<string>();
  const skippedRoots = new Set<string>();
  for (const [id, s] of Object.entries(signals)) {
    const c = byId.get(id);
    const root = c && rootOf(c.topicIds[0])?.id;
    if (!c || !root) continue;
    if (s === "engaged") engagedByRoot.set(root, [...(engagedByRoot.get(root) ?? []), c]);
    else if (s === "not-interested") notInterested.add(root);
    else skippedRoots.add(root);
  }
  const out: Follows = {};
  for (const [root, cards] of engagedByRoot) {
    if (cards.length >= 2) out[root] = true;
    else out[branchOf(cards[0])] = true;
  }
  if (Object.keys(out).length) return out;
  // Nothing answered: fall back to what they passed on without ruling out, then the defaults.
  const soft = [...skippedRoots].filter((r) => !notInterested.has(r));
  const base = soft.length ? soft : fallback.filter((r) => !notInterested.has(r));
  return Object.fromEntries(base.map((r) => [r, true as const]));
}
