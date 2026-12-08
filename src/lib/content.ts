import seedJson from "@/data/seed.generated.json";
import type { Contribution, SeedData, Topic } from "./types";

const seed = seedJson as SeedData;

export const SEED: SeedData = seed;

/**
 * Whether seed content shows a visible label. Off for the private prototype
 * (Omer's decision); must be revisited before real users join. See docs/decisions.md.
 */
export const SHOW_SEED_LABEL = false;

export const topicsById = new Map<string, Topic>(SEED.topics.map((t) => [t.id, t]));

export const rootTopics = SEED.topics.filter((t) => t.parentId === null);

export const subtopicsOf = (topicId: string) => SEED.topics.filter((t) => t.parentId === topicId);

/** The top-level territory a topic belongs to. */
export function rootOf(topicId: string): Topic | undefined {
  let t = topicsById.get(topicId);
  while (t?.parentId) t = topicsById.get(t.parentId);
  return t;
}

/** "LIFE / QUESTION"-style label, using the most specific topic. */
export function primaryTopic(c: Contribution): Topic | undefined {
  return topicsById.get(c.topicIds[0]);
}
