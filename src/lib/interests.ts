import { SEED, subtopicsOf, topicsById } from "./content";
import { lineage, subtopicIds, type Follows } from "./follows";

/**
 * The interest picker in onboarding: people tick topics, open them, and keep ticking
 * as niche as they like. What they end up following is the most specific thing they
 * ticked on each path: tick Music alone and you follow all of Music; tick Music, then
 * Genres, then Hip-hop, and you follow Hip-hop.
 */
export type Picked = Record<string, true>;

/** Real subtopics only (community bubbles join the tree at runtime but aren't offered here). */
export const branchesOf = (id: string) =>
  subtopicsOf(id).filter((t) => !t.id.startsWith("bubble:"));

/** Tick a topic (and the path above it), or untick it and everything inside it. */
export function togglePick(picked: Picked, id: string): Picked {
  const next = { ...picked };
  if (next[id]) {
    const drop = (t: string) => {
      delete next[t];
      subtopicIds(t).forEach(drop);
    };
    drop(id);
  } else {
    for (const t of lineage(id)) next[t] = true;
  }
  return next;
}

/** How many ticked topics sit inside this one. */
export function pickedInside(picked: Picked, id: string): number {
  let n = 0;
  const walk = (t: string) =>
    subtopicIds(t).forEach((c) => {
      if (picked[c]) n++;
      walk(c);
    });
  walk(id);
  return n;
}

/** Turn ticks into follows: the deepest ticked topic on each path. */
export function followsFromPicks(picked: Picked): Follows {
  const out: Follows = {};
  for (const id of Object.keys(picked)) {
    if (!topicsById.has(id)) continue;
    if (subtopicIds(id).some((c) => picked[c])) continue;
    out[id] = true;
  }
  return out;
}

/** Every topic inside this one, deepest included, for the "add your own" suggestions. */
export function allInside(id: string): { id: string; name: string }[] {
  const out: { id: string; name: string }[] = [];
  const walk = (t: string) =>
    branchesOf(t).forEach((c) => {
      out.push({ id: c.id, name: c.name });
      walk(c.id);
    });
  walk(id);
  return out;
}

/** A real topic inside `within` with this name, if there is one. */
export function findInside(within: string, name: string) {
  const key = name.trim().toLowerCase();
  return allInside(within).find((t) => t.name.toLowerCase() === key);
}

/** What the "add your own" box asks for, by territory. */
export const ADD_PROMPT: Record<string, string> = {
  music: "Add a favourite artist, band or genre",
  sport: "Add your team, player or sport",
  food: "Add a dish, cuisine or guilty pleasure",
  culture: "Add a show, film, book or game",
  technology: "Add an app, gadget or tech you follow",
  science: "Add a corner of science you love",
  psychology: "Add something about the mind",
  life: "Add a part of life you think about",
  relationships: "Add something about people",
  philosophy: "Add a big question or thinker",
  "money-and-work": "Add a job, side hustle or money topic",
};

/** A few examples to tap, so the box never starts empty. */
export const EXAMPLES: Record<string, string[]> = {
  music: [
    "Drake",
    "Taylor Swift",
    "Kendrick Lamar",
    "Beyoncé",
    "Arctic Monkeys",
    "Dave",
    "Billie Eilish",
    "Jazz",
  ],
  sport: [
    "Arsenal",
    "Liverpool",
    "Lewis Hamilton",
    "LeBron James",
    "Padel",
    "UFC",
    "Man United",
  ],
  food: [
    "Ramen",
    "Sourdough",
    "Jollof rice",
    "Street food",
    "Veganism",
    "Spicy food",
  ],
  culture: [
    "The Office",
    "Anime",
    "Marvel",
    "Love Island",
    "Harry Potter",
    "Fantasy books",
  ],
  technology: [
    "iPhone",
    "ChatGPT",
    "Gaming PCs",
    "Electric cars",
    "Coding",
    "VR",
  ],
  science: ["Dinosaurs", "Quantum physics", "Oceans", "Neuroscience", "Mars"],
  psychology: [
    "Introverts",
    "ADHD",
    "Procrastination",
    "Self-esteem",
    "Burnout",
  ],
  life: ["Minimalism", "Solo travel", "Morning routines", "Living abroad"],
  relationships: [
    "Sisters",
    "Wedding planning",
    "Friendship breakups",
    "Flatmates",
  ],
  philosophy: [
    "Stoicism",
    "Free will",
    "Nietzsche",
    "Ethics of AI",
    "Simulation theory",
  ],
  "money-and-work": [
    "Side hustles",
    "Investing",
    "Remote work",
    "Startups",
    "Crypto",
  ],
};

export const examplesFor = (rootId: string) =>
  EXAMPLES[rootId] ?? ["Something niche"];

/** Topics with a lot inside them read as bigger bubbles in the first step. */
export function weightOf(id: string): number {
  const n = SEED.contributions.filter(
    (c) => !c.parentId && c.topicIds.some((t) => lineage(t).includes(id)),
  ).length;
  return n;
}
