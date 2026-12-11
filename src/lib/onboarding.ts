import { SEED, rootOf, rootTopics } from "./content";
import type { Contribution } from "./types";

/**
 * The taste check: pick a few territories, react to four quick takes from them, and say
 * how you argue. About 20 seconds of taps. The follows come from the territories, the
 * takes become real votes (so the thinking profile and For You learn from them straight
 * away), and the answer to "how do you argue" sets the thinking profile's first read.
 */

/** How many quick takes the taste check deals. */
export const TAKES = 4;

/** Short perspectives and ideas from each territory, in the starter content's order. */
const takesByRoot: Map<string, Contribution[]> = (() => {
  const out = new Map<string, Contribution[]>();
  for (const c of SEED.contributions) {
    if (c.parentId || c.type === "question" || c.body.length > 95) continue;
    const root = rootOf(c.topicIds[0])?.id;
    if (!root) continue;
    out.set(root, [...(out.get(root) ?? []), c]);
  }
  return out;
})();

/**
 * Four quick takes, dealt round-robin across the territories they picked (a perspective
 * first, then an idea from the same territory if it comes round again). With nothing
 * picked, one from each of the first few territories.
 */
export function quickTakes(roots: string[]): Contribution[] {
  const from = roots.length ? roots : rootTopics.slice(0, TAKES).map((t) => t.id);
  const queues = from.map((r) => {
    const all = takesByRoot.get(r) ?? [];
    const persp = all.filter((c) => c.type === "perspective");
    const ideas = all.filter((c) => c.type === "idea");
    const mixed: Contribution[] = [];
    for (let i = 0; i < Math.max(persp.length, ideas.length); i++) {
      if (persp[i]) mixed.push(persp[i]);
      if (ideas[i]) mixed.push(ideas[i]);
    }
    return mixed;
  });
  const out: Contribution[] = [];
  for (let round = 0; out.length < TAKES && queues.some((q) => q.length > round); round++)
    for (const q of queues) if (q[round] && out.length < TAKES) out.push(q[round]);
  return out;
}

/** "Someone disagrees with you. You…" The answer becomes the thinking profile's first read. */
export const THINKERS = {
  debater: {
    pick: "Make my case",
    sub: "Facts, logic, round two",
    title: "The debater",
    body: "You make your case and you enjoy the back-and-forth.",
  },
  curious: {
    pick: "Ask them why",
    sub: "Their reasons first",
    title: "The curious one",
    body: "You want to know why people think what they think.",
  },
  bridge: {
    pick: "Find the middle",
    sub: "Both can be a bit right",
    title: "The bridge-builder",
    body: "You look for the common ground in an argument.",
  },
  listener: {
    pick: "Mostly listen",
    sub: "Take it in, decide later",
    title: "The quiet observer",
    body: "You take it all in before you take a side.",
  },
} as const;
export type Thinker = keyof typeof THINKERS;
