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

const STYLES: Record<string, TopicStyle> = {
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

const FALLBACK: TopicStyle = { color: "#A78BFA", deep: "#4C1D95" };

export function topicStyle(rootTopicId: string | null | undefined): TopicStyle {
  return (rootTopicId && STYLES[rootTopicId]) || FALLBACK;
}
