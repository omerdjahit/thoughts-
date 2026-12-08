import type { ContributionType } from "./types";

/**
 * One colour per thought type, so you can tell at a glance what you're looking at:
 * questions are sky blue, perspectives lavender, ideas amber.
 * Kept apart from topic colours (which say what it's about).
 */
export const TYPE_TONE: Record<ContributionType, string> = {
  question: "#38BDF8",
  perspective: "#A78BFA",
  idea: "#FBBF24",
};
