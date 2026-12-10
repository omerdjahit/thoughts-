import { SEED, rootOf } from "./content";
import type { Topic } from "./types";

/**
 * Free, on-device topic suggestions for the composer: simple keyword matching
 * against topic names plus a hand-written vocabulary per topic. No paid AI.
 */
const VOCAB: Record<string, string[]> = {
  psychology: ["mind", "brain", "think", "thinking", "feel", "feeling", "anxiety", "anxious", "mental", "therapy", "stress", "confidence", "self"],
  "psychology--overthinking": ["overthink", "overthinking", "worry", "worrying", "ruminate", "replay", "cringe"],
  "psychology--memory": ["memory", "memories", "remember", "forget", "nostalgia", "nostalgic", "past"],
  "psychology--habits": ["habit", "habits", "routine", "discipline", "motivation", "procrastinate", "procrastination"],
  "psychology--happiness": ["happy", "happiness", "joy", "content", "contentment", "gratitude", "sad"],
  "psychology--fear": ["fear", "scared", "afraid", "anxiety", "courage", "brave", "nervous"],
  "psychology--emotions": ["emotion", "emotions", "anger", "angry", "cry", "crying", "lonely", "loneliness"],
  life: ["life", "living", "purpose", "meaning", "goals", "future", "adult", "age", "grow"],
  "life--meaning": ["meaning", "meaningful", "purpose", "point", "why"],
  "life--time": ["time", "years", "busy", "older", "young", "clock", "week"],
  "life--growing-up": ["parents", "teenager", "childhood", "kid", "kids", "growing"],
  "life--regret": ["regret", "regrets", "mistake", "mistakes", "wish"],
  relationships: ["relationship", "relationships", "partner", "people", "together"],
  "relationships--friendship": ["friend", "friends", "friendship", "mates", "bestie"],
  "relationships--love": ["love", "romance", "romantic", "soulmate", "marriage", "married"],
  "relationships--family": ["family", "mum", "dad", "mother", "father", "sibling", "siblings", "brother", "sister", "parents"],
  "relationships--dating": ["dating", "date", "dates", "tinder", "hinge", "apps", "single"],
  "relationships--breakups": ["ex", "breakup", "break", "divorce"],
  sport: ["sport", "sports", "team", "match", "game", "athlete", "win", "winning", "olympics"],
  "sport--football": ["football", "soccer", "premier", "league", "club", "goal", "striker", "manager", "var"],
  "sport--fitness": ["gym", "fitness", "run", "running", "workout", "exercise", "train", "training", "health"],
  "sport--competition": ["compete", "competition", "losing", "lose", "score"],
  "sport--esports": ["esports", "gaming", "gamer", "games"],
  music: ["music", "song", "songs", "album", "artist", "band", "listen", "listening", "playlist", "sing", "singer"],
  "music--industry": ["spotify", "streaming", "label", "charts", "industry"],
  "music--live-music": ["gig", "gigs", "concert", "festival", "live"],
  science: ["science", "scientist", "research", "evidence", "nature", "universe"],
  "science--space": ["space", "mars", "moon", "planet", "aliens", "alien", "stars", "universe", "nasa", "galaxy"],
  "science--biology": ["biology", "dna", "genes", "evolution", "ageing", "aging", "body", "cells"],
  "science--mind": ["dream", "dreams", "consciousness", "conscious", "free", "will", "sleep"],
  "science--environment": ["climate", "environment", "planet", "carbon", "pollution", "green", "nature", "fashion"],
  "science--physics": ["physics", "time", "gravity", "quantum", "relativity"],
  technology: ["technology", "tech", "phone", "phones", "internet", "online", "app", "apps", "computer", "digital"],
  "technology--ai": ["ai", "robot", "robots", "chatgpt", "claude", "machine", "algorithm", "automation"],
  "technology--social-media": ["social", "instagram", "tiktok", "twitter", "likes", "followers", "influencer", "scroll", "scrolling"],
  "technology--privacy": ["privacy", "data", "tracking", "surveillance", "hack", "hacked"],
  "technology--future": ["future", "jobs", "invention", "innovation"],
  "technology--gaming": ["video", "games", "gaming", "playstation", "xbox", "console"],
  food: ["food", "eat", "eating", "cook", "cooking", "meal", "dinner", "lunch", "breakfast", "recipe", "restaurant"],
  "food--ethics": ["vegan", "vegetarian", "meat", "animals", "waste"],
  "food--health": ["diet", "healthy", "sugar", "calories", "nutrition"],
  culture: ["culture", "society", "generation", "trend", "trends", "art", "language", "tradition"],
  "culture--society": ["society", "cancel", "politics", "politeness", "community", "generation"],
  "culture--identity": ["identity", "hometown", "background", "who", "belong", "belonging"],
  "culture--art": ["art", "artist", "painting", "creative", "creativity", "books"],
  "culture--language": ["language", "words", "texting", "slang", "english"],
  philosophy: ["philosophy", "moral", "morality", "truth", "existence", "reality", "god", "right", "wrong"],
  "philosophy--ethics": ["ethics", "ethical", "lie", "lying", "honest", "honesty", "moral"],
  "philosophy--existence": ["death", "die", "dying", "existence", "exist", "simulation", "afterlife"],
  "philosophy--justice": ["justice", "fair", "fairness", "equality", "prison", "law"],
  "money-and-work": ["money", "work", "job", "jobs", "career", "salary", "pay", "business", "boss"],
  "money-and-work--work": ["work", "office", "remote", "home", "colleagues", "boss", "week"],
  "money-and-work--money": ["money", "rich", "poor", "save", "saving", "debt", "spend", "spending", "wealth"],
  "money-and-work--careers": ["career", "ambition", "hustle", "burnout", "promotion"],
  "money-and-work--business": ["business", "startup", "entrepreneur", "company", "profit", "customers"],
  "movies-and-film": ["film", "films", "movie", "movies", "cinema", "actor", "actress", "director", "hollywood", "trailer", "sequel"],
  "movies-and-film--genres": ["horror", "romcom", "sci-fi", "scifi", "superhero", "marvel", "animation", "animated", "pixar", "ghibli"],
  "movies-and-film--directors": ["director", "directors", "nolan", "tarantino", "gerwig", "villeneuve", "scorsese", "spielberg"],
  "movies-and-film--franchises": ["franchise", "sequel", "remake", "bond", "jedi", "potter", "reboot"],
  "movies-and-film--watching": ["netflix", "streaming", "cinema", "popcorn", "subtitles", "rewatch", "watching"],
  "movies-and-film--awards": ["oscars", "oscar", "baftas", "bafta", "awards", "critics", "review", "reviews"],
  "movies-and-film--classics": ["classic", "classics", "godfather", "kubrick", "hitchcock"],
};

const words = (s: string) => s.toLowerCase().match(/[a-z]+/g) ?? [];

/** Best-matching topics for some text, most specific first. */
export function suggestTopics(text: string, max = 3): Topic[] {
  const tokens = new Set(words(text));
  if (!tokens.size) return [];
  const scored = SEED.topics
    .map((t) => {
      const vocab = [...words(t.name), ...(VOCAB[t.id] ?? [])];
      let score = 0;
      for (const w of vocab) if (tokens.has(w)) score += 1;
      // Prefer specific subtopics over whole territories on a tie.
      if (score && t.parentId) score += 0.5;
      return { t, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  const out: Topic[] = [];
  for (const { t } of scored) {
    // Skip a territory when one of its subtopics is already suggested.
    if (out.some((o) => rootOf(o.id)?.id === t.id || o.id === t.id)) continue;
    out.push(t);
    if (out.length >= max) break;
  }
  return out;
}

/** topicIds for a contribution: each chosen topic followed by its ancestors, no duplicates. */
export function topicIdsFor(chosen: Topic[]): string[] {
  const ids: string[] = [];
  const byId = new Map(SEED.topics.map((t) => [t.id, t]));
  for (const t of chosen) {
    for (let cur: Topic | undefined = t; cur; cur = cur.parentId ? byId.get(cur.parentId) : undefined) {
      if (!ids.includes(cur.id)) ids.push(cur.id);
    }
  }
  return ids;
}
