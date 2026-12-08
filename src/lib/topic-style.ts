import { activeTheme } from "./theme";

/**
 * Visual identity for each top-level territory. Colour is never the only cue:
 * every place a colour appears also shows the topic name.
 */
export interface TopicStyle {
  /** main hue for glows and accents */
  color: string;
  /** deeper shade for gradient fills */
  deep: string;
}

const FALLBACK: TopicStyle = { color: "#A78BFA", deep: "#4C1D95" };

/** Territory colours come from the active theme (src/lib/theme.ts). */
export function topicStyle(rootTopicId: string | null | undefined): TopicStyle {
  return (rootTopicId && activeTheme().topics[rootTopicId]) || FALLBACK;
}
