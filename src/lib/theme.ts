import type { ContributionType } from "./types";

/**
 * Visual themes, switchable live from the Style picker on Explore (TEMPORARY picker:
 * once Omer chooses, keep that theme as the default and remove the others if wanted).
 *
 * A theme sets: territory colours, thought-type tones, agree/disagree tones, how map
 * bubbles are drawn (glow, fill, rims) and, through html[data-theme], the CSS for
 * For You cards, background orbs and ambient light.
 */
export interface Theme {
  id: string;
  name: string;
  note: string;
  /** colours for the swatch in the picker */
  swatch: string[];
  topics: Record<string, { color: string; deep: string }>;
  types: Record<ContributionType, string>;
  stance: { agree: string; disagree: string };
  map: {
    /** thought bubbles take their rim from the topic (vision deck) or from their type */
    thoughtRim: "topic" | "type";
    /** how topic bubbles are filled */
    topicFill: "luminous" | "glass" | "jewel";
    /** how close to the dark base a thought's body is (1 = pure ink) */
    thoughtInk: number;
    /** outer glow: blur in texture px and strength 0..1 */
    glowTopic: number;
    glowThought: number;
    glowAlpha: number;
    /** soft light just inside the rim */
    innerAlpha: number;
    edgeWidth: number;
    edgeAlpha: number;
    /** fixed colour for every fine edge (e.g. gold), else the rim colour */
    edgeColor?: string;
    /** a second hue washed across topic bubbles for an iridescent sheen */
    iris?: string;
    /** connector strength 0..1 */
    edgeLine: number;
  };
}

const VIVID_TOPICS = {
  psychology: { color: "#A78BFA", deep: "#5B21B6" },
  life: { color: "#34D399", deep: "#047857" },
  sport: { color: "#2DD4BF", deep: "#0F766E" },
  music: { color: "#FBBF24", deep: "#B45309" },
  science: { color: "#60A5FA", deep: "#1D4ED8" },
  technology: { color: "#22D3EE", deep: "#0E7490" },
  food: { color: "#FB923C", deep: "#C2410C" },
  culture: { color: "#F472B6", deep: "#BE185D" },
  relationships: { color: "#FB7185", deep: "#BE123C" },
  philosophy: { color: "#C4B5FD", deep: "#6D28D9" },
  "money-and-work": { color: "#A3E635", deep: "#4D7C0F" },
};

export const THEMES: Theme[] = [
  {
    id: "neon",
    name: "Neon",
    note: "The vision deck: glowing topic colours, dark glass thoughts",
    swatch: ["#A78BFA", "#34D399", "#F472B6", "#FBBF24", "#22D3EE"],
    topics: VIVID_TOPICS,
    types: { question: "#7DD3FC", perspective: "#C4B5FD", idea: "#FCD34D" },
    stance: { agree: "#6EE7B7", disagree: "#FDA4AF" },
    map: {
      thoughtRim: "topic",
      topicFill: "luminous",
      thoughtInk: 0.8,
      glowTopic: 30,
      glowThought: 22,
      glowAlpha: 0.75,
      innerAlpha: 0.5,
      edgeWidth: 2,
      edgeAlpha: 0.95,
      edgeLine: 1,
    },
  },
  {
    id: "aurora",
    name: "Aurora",
    note: "Our violet, spread into pink and blue light",
    swatch: ["#A78BFA", "#E879F9", "#818CF8", "#7DD3FC", "#F9A8D4"],
    topics: {
      psychology: { color: "#A78BFA", deep: "#4C1D95" },
      life: { color: "#818CF8", deep: "#3730A3" },
      sport: { color: "#67E8F9", deep: "#155E75" },
      music: { color: "#E879F9", deep: "#86198F" },
      science: { color: "#60A5FA", deep: "#1E3A8A" },
      technology: { color: "#7DD3FC", deep: "#075985" },
      food: { color: "#F9A8D4", deep: "#9D174D" },
      culture: { color: "#F472B6", deep: "#831843" },
      relationships: { color: "#FDA4AF", deep: "#9F1239" },
      philosophy: { color: "#C4B5FD", deep: "#5B21B6" },
      "money-and-work": { color: "#A5B4FC", deep: "#3730A3" },
    },
    types: { question: "#7DD3FC", perspective: "#D8B4FE", idea: "#F9A8D4" },
    stance: { agree: "#99F6E4", disagree: "#FDA4AF" },
    map: {
      thoughtRim: "topic",
      topicFill: "luminous",
      thoughtInk: 0.7,
      glowTopic: 34,
      glowThought: 18,
      glowAlpha: 0.6,
      innerAlpha: 0.4,
      edgeWidth: 1.6,
      edgeAlpha: 0.8,
      iris: "#F0ABFC",
      edgeLine: 0.85,
    },
  },
  {
    id: "gilded",
    name: "Gilded",
    note: "Jewel-toned topics, fine gold edges, candlelit glow",
    swatch: ["#E8C77E", "#3FBF94", "#4F8FE6", "#D9649A", "#9F7AEA"],
    topics: {
      psychology: { color: "#9F7AEA", deep: "#44337A" },
      life: { color: "#3FBF94", deep: "#14523F" },
      sport: { color: "#2BB3A6", deep: "#124D48" },
      music: { color: "#E0B252", deep: "#6B4E16" },
      science: { color: "#4F8FE6", deep: "#1C3D6E" },
      technology: { color: "#3FB6D3", deep: "#164C5A" },
      food: { color: "#E07B4F", deep: "#6B2E16" },
      culture: { color: "#D9649A", deep: "#5E1E3E" },
      relationships: { color: "#E05C72", deep: "#5E1A26" },
      philosophy: { color: "#B39DDB", deep: "#463A66" },
      "money-and-work": { color: "#A3C25A", deep: "#3F4F1E" },
    },
    types: { question: "#9CC3E6", perspective: "#E8D3A2", idea: "#F2C46D" },
    stance: { agree: "#8FD3B0", disagree: "#E8A0A8" },
    map: {
      thoughtRim: "type",
      topicFill: "jewel",
      thoughtInk: 0.9,
      glowTopic: 24,
      glowThought: 14,
      glowAlpha: 0.45,
      innerAlpha: 0.22,
      edgeWidth: 1.5,
      edgeAlpha: 0.85,
      edgeColor: "#E8C77E",
      edgeLine: 0.7,
    },
  },
  {
    id: "calm",
    name: "Calm",
    note: "Muted and minimal (the previous look)",
    swatch: ["#A99CDB", "#93BBA6", "#86B5B2", "#CFB486", "#92A9D2"],
    topics: {
      psychology: { color: "#A99CDB", deep: "#3E3566" },
      life: { color: "#93BBA6", deep: "#2F4A3E" },
      sport: { color: "#86B5B2", deep: "#2B4746" },
      music: { color: "#CFB486", deep: "#54452C" },
      science: { color: "#92A9D2", deep: "#2E3C59" },
      technology: { color: "#8BB2C4", deep: "#2B4250" },
      food: { color: "#CFA088", deep: "#553A2E" },
      culture: { color: "#C39DB5", deep: "#4D3546" },
      relationships: { color: "#CC9DA2", deep: "#523439" },
      philosophy: { color: "#B4ACD6", deep: "#3F3A5E" },
      "money-and-work": { color: "#A9BA8E", deep: "#3B4630" },
    },
    types: { question: "#9FB7D6", perspective: "#B8A9E3", idea: "#D6BE8A" },
    stance: { agree: "#9CC8B2", disagree: "#D7A3AC" },
    map: {
      thoughtRim: "type",
      topicFill: "glass",
      thoughtInk: 0.86,
      glowTopic: 12,
      glowThought: 12,
      glowAlpha: 0.2,
      innerAlpha: 0.06,
      edgeWidth: 1.3,
      edgeAlpha: 0.55,
      edgeLine: 0.6,
    },
  },
];

export const DEFAULT_THEME = "neon";
const KEY = "thoughts-theme";
const listeners = new Set<() => void>();
let current: Theme = THEMES[0];

/** Shared, mutable tone tables (read by type-style.ts / topic-style.ts users). */
export const liveTypes: Record<ContributionType, string> = { ...current.types };
export const liveStance = { ...current.stance };

export function activeTheme(): Theme {
  return current;
}

function apply(id: string) {
  current = THEMES.find((t) => t.id === id) ?? THEMES[0];
  Object.assign(liveTypes, current.types);
  Object.assign(liveStance, current.stance);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.dataset.theme = current.id;
    root.style.setProperty("--color-agree", current.stance.agree);
    root.style.setProperty("--color-disagree", current.stance.disagree);
  }
}

export const themeChoice = {
  get: () => current.id,
  /** Load the saved theme (call once on the client, after hydration). */
  restore() {
    let id = DEFAULT_THEME;
    try {
      id = localStorage.getItem(KEY) ?? DEFAULT_THEME;
    } catch {}
    if (id !== current.id) this.set(id, false);
    else apply(id);
  },
  set(id: string, persist = true) {
    apply(id);
    if (persist) {
      try {
        localStorage.setItem(KEY, id);
      } catch {}
    }
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
