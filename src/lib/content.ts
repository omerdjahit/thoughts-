import seedJson from "@/data/seed.generated.json";
import { dailyContributions } from "./daily";
import type { Contribution, SeedData, Topic } from "./types";

const seed = seedJson as SeedData;

// The seeded content plus one big question for each day so far (see lib/daily.ts).
export const SEED: SeedData = { ...seed, contributions: [...seed.contributions, ...dailyContributions()] };

/**
 * Whether seed content shows a visible label. Off for the private prototype
 * (Omer's decision); must be revisited before real users join. See docs/decisions.md.
 */
export const SHOW_SEED_LABEL = false;

/**
 * Whether demo agree/disagree counts on seed content are counted. On for the private
 * prototype so bubble sizes and counts can be demoed (Omer, 8 Dec 2026). Must be off
 * before real users join: real counts only. Switch it off without a code change by
 * setting NEXT_PUBLIC_DEMO_VOTES=off in Vercel. See docs/decisions.md.
 */
export const USE_SEED_ENGAGEMENT = process.env.NEXT_PUBLIC_DEMO_VOTES !== "off";

/**
 * Agree/disagree totals for a contribution: other people's votes from the shared
 * database (if any), plus the current user's own vote, plus demo counts if switched on.
 */
export function voteTotals(
  c: Contribution | undefined,
  mine: 1 | -1 | undefined,
  others: { agree: number; disagree: number } = { agree: 0, disagree: 0 },
) {
  const seed = USE_SEED_ENGAGEMENT && c?.seedVotes ? c.seedVotes : { agree: 0, disagree: 0 };
  return {
    agree: seed.agree + others.agree + (mine === 1 ? 1 : 0),
    disagree: seed.disagree + others.disagree + (mine === -1 ? 1 : 0),
  };
}

/**
 * Topics that moved when Movies & Film became its own territory (10 Dec 2026). Saved follows
 * and people's thoughts that still point at the old ids are read as the new ones.
 */
const MOVED_TOPICS: Record<string, string> = {
  "culture--film": "movies-and-film",
  "culture--film--horror": "movies-and-film--genres--horror",
  "culture--film--superheroes": "movies-and-film--genres--superheroes",
  "culture--film--superheroes--marvel": "movies-and-film--genres--superheroes--marvel",
  "culture--film--superheroes--marvel--spider-man": "movies-and-film--genres--superheroes--marvel--spider-man",
  "culture--film--animation": "movies-and-film--genres--animation",
  "culture--film--animation--pixar": "movies-and-film--genres--animation--pixar",
  "culture--film--cinema-trips": "movies-and-film--watching--cinema-trips",
  "culture--film--remakes-and-sequels": "movies-and-film--franchises--remakes-and-sequels",
};
export const currentTopicId = (id: string) => MOVED_TOPICS[id] ?? id;
export const currentTopicIds = (ids: string[]) => [...new Set(ids.map(currentTopicId))];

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

/**
 * Community bubbles (see store/bubbles.ts) join the topic tree at runtime as topics with
 * ids like "bubble:<id>" under the territory they belong to, so the map, follows,
 * breadcrumbs and search treat them like any other topic.
 */
const topicListeners = new Set<() => void>();

export function registerTopics(extra: Topic[]) {
  let changed = false;
  for (const t of extra) {
    const existing = topicsById.get(t.id);
    if (existing) {
      if (existing.name !== t.name) {
        existing.name = t.name;
        changed = true;
      }
      continue;
    }
    if (!topicsById.has(t.parentId ?? "")) continue; // its territory must exist
    SEED.topics.push(t);
    topicsById.set(t.id, t);
    changed = true;
  }
  if (changed) topicListeners.forEach((fn) => fn());
}

export function onTopicsChange(fn: () => void): () => void {
  topicListeners.add(fn);
  return () => topicListeners.delete(fn);
}
