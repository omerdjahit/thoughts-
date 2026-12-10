import type { ContributionType } from "./types";

/**
 * The app's visual theme: Neon, the vision-deck look (chosen by Omer, 8 Dec 2026).
 * It sets territory colours, thought-type tones, agree/disagree tones and how map bubbles
 * are drawn (glow, fill, rims). The matching CSS (ambient light, For You card glow,
 * background orbs, agree/disagree colours) lives in globals.css.
 * Other looks were tried (Aurora, Gilded, Calm); see git history of this file.
 */
export interface Theme {
  id: string;
  name: string;
  note: string;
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
  "movies-and-film": { color: "#EF4444", deep: "#7F1D1D" },
};

export const THEMES: Theme[] = [
  {
    id: "neon",
    name: "Neon",
    note: "The vision deck: glowing topic colours, dark glass thoughts",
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
];

const current: Theme = THEMES[0];

/** Tone tables shared by Explore and For You (re-exported by type-style.ts). */
export const liveTypes: Record<ContributionType, string> = { ...current.types };
export const liveStance = { ...current.stance };

export function activeTheme(): Theme {
  return current;
}
