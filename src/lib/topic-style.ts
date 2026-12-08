/**
 * Visual identity for each top-level territory. Colour is never the only cue:
 * every place a colour appears also shows the topic name.
 */
export interface TopicStyle {
  /** main hue for glows and accents */
  color: string;
  /** deeper shade for gradient fills */
  deep: string;
  icon: string;
}

const STYLES: Record<string, TopicStyle> = {
  psychology: { color: "#A78BFA", deep: "#5B21B6", icon: "🧠" },
  life: { color: "#34D399", deep: "#047857", icon: "🌱" },
  sport: { color: "#2DD4BF", deep: "#0F766E", icon: "⚽" },
  music: { color: "#FBBF24", deep: "#B45309", icon: "🎵" },
  science: { color: "#60A5FA", deep: "#1D4ED8", icon: "🔭" },
  technology: { color: "#22D3EE", deep: "#0E7490", icon: "💡" },
  food: { color: "#FB923C", deep: "#C2410C", icon: "🍲" },
  culture: { color: "#F472B6", deep: "#BE185D", icon: "🎭" },
  relationships: { color: "#FB7185", deep: "#BE123C", icon: "💞" },
  philosophy: { color: "#C4B5FD", deep: "#6D28D9", icon: "🏛️" },
  "money-and-work": { color: "#A3E635", deep: "#4D7C0F", icon: "💼" },
};

const FALLBACK: TopicStyle = { color: "#A78BFA", deep: "#4C1D95", icon: "💭" };

export function topicStyle(rootTopicId: string | null | undefined): TopicStyle {
  return (rootTopicId && STYLES[rootTopicId]) || FALLBACK;
}
