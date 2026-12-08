import type { ContributionType } from "./types";

/**
 * A quiet tone per thought type. Used sparingly: the small type label and a fine rim,
 * never as a fill, so the map stays calm. Questions are mist blue, perspectives soft
 * lavender, ideas muted gold. Shared by Explore and For You.
 */
export const TYPE_TONE: Record<ContributionType, string> = {
  question: "#9FB7D6",
  perspective: "#B8A9E3",
  idea: "#D6BE8A",
};

/** Replies that take a side: muted sage for agree, dusty rose for disagree. */
export const STANCE_TONE = { agree: "#9CC8B2", disagree: "#D7A3AC" } as const;
