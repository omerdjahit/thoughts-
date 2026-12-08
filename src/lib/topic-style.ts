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

// A restrained palette: soft, desaturated tones that sit together on the near-black base.
const STYLES: Record<string, TopicStyle> = {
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
};

const FALLBACK: TopicStyle = { color: "#A99CDB", deep: "#3E3566" };

export function topicStyle(rootTopicId: string | null | undefined): TopicStyle {
  return (rootTopicId && STYLES[rootTopicId]) || FALLBACK;
}
