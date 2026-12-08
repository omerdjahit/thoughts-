import type { Contribution } from "./types";

/**
 * Free, on-device posting filters. They run before anything is posted (and the
 * database repeats the important ones; see supabase/setup.sql). Each check returns
 * a friendly reason, or null when the post is fine.
 */

export const LIMITS = {
  thought: { minChars: 10, minWords: 3, maxChars: 280 },
  reply: { minChars: 2, minWords: 1, maxChars: 500 },
  /** posts allowed in the rolling window */
  windowMs: 10 * 60_000,
  thoughtsPerWindow: 5,
  repliesPerWindow: 20,
  /** minimum gap between any two posts */
  minGapMs: 8_000,
  /** links unlock after this long and this many posts */
  linkAfterMs: 24 * 60 * 60_000,
  linkAfterPosts: 5,
};

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };

/** Lowercase, undo common letter swaps, squash repeated letters ("loooser" → "loser"). */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[013457@$!]/g, (ch) => LEET[ch] ?? ch)
    .replace(/(.)\1{2,}/g, "$1$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** For duplicate checks: letters and digits only. */
const fingerprint = (text: string) => normalise(text).replace(/[^a-z0-9]/g, "");

// Severe slurs and direct harassment. Matched on whole words after normalising, with
// optional separators between letters ("f.a.g") and common plural/suffix forms.
const BLOCKED_WORDS = [
  "nigger", "nigga", "faggot", "fag", "retard", "retarded", "kike", "spic", "chink", "tranny",
  "paki", "wetback", "gook", "coon", "dyke",
];
const BLOCKED_PHRASES = ["kill yourself", "kys", "go die", "hope you die", "neck yourself"];

const wordPattern = (w: string) => w.split("").map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[\\s._*-]?");
const SLUR_RE = new RegExp(`\\b(${BLOCKED_WORDS.map(wordPattern).join("|")})(s|z|es|ed)?\\b`, "i");
const PHRASE_RE = new RegExp(`\\b(${BLOCKED_PHRASES.map((p) => p.replace(/ /g, "\\s+")).join("|")})\\b`, "i");

const SPAM_RE =
  /\b(buy now|click here|free money|make \$?\d+k? (a|per) (day|week)|work from home and earn|dm me for|check my (bio|profile)|onlyfans|crypto (signal|giveaway)|airdrop|forex|casino bonus|promo code|whatsapp me)\b/i;

const LINK_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|uk|ly|me|app|xyz|info|biz|gg|tv)\b)/i;

export interface PostContext {
  /** the current user's own thoughts and replies */
  mine: Contribution[];
  /** everything visible, for duplicate checks */
  all: Contribution[];
  /** when this person started using thoughts? (ms) */
  firstSeen: number;
  now?: number;
}

export function checkPost(kind: "thought" | "reply", body: string, parentId: string | null, ctx: PostContext): string | null {
  const now = ctx.now ?? Date.now();
  const text = body.trim();
  const rules = LIMITS[kind];
  const words = text.split(/\s+/).filter(Boolean).length;

  if (text.length < rules.minChars || words < rules.minWords)
    return kind === "thought"
      ? "Say a little more: a thought needs at least a few words."
      : "That reply is a bit short. Add a few words.";
  if (text.length > rules.maxChars) return `Keep it under ${rules.maxChars} characters.`;

  const norm = normalise(text);
  if (SLUR_RE.test(norm) || PHRASE_RE.test(norm))
    return "That includes language we don't allow. Disagree with ideas, never attack people.";
  if (SPAM_RE.test(norm)) return "That looks like spam, so it wasn't posted.";
  if (/(.)\1{9,}/.test(text) || (text.length > 30 && text === text.toUpperCase() && /[A-Z]{20,}/.test(text)))
    return "Please don't shout or repeat characters.";

  if (LINK_RE.test(text)) {
    const established = now - ctx.firstSeen >= LIMITS.linkAfterMs && ctx.mine.length >= LIMITS.linkAfterPosts;
    if (!established) return "Links unlock once you've been here a day and posted a few times. Try it without the link.";
  }

  const fp = fingerprint(text);
  const recentMine = ctx.mine.filter((c) => now - Date.parse(c.createdAt ?? "0") < 24 * 60 * 60_000);
  if (recentMine.some((c) => fingerprint(c.body) === fp)) return "You've already posted that.";
  if (kind === "thought" && ctx.all.some((c) => !c.parentId && fingerprint(c.body) === fp))
    return "That thought is already on the map. Find it with search and join the conversation.";
  if (kind === "reply" && ctx.all.some((c) => c.parentId === parentId && fingerprint(c.body) === fp))
    return "Someone has already said exactly that here.";

  const inWindow = ctx.mine.filter((c) => now - Date.parse(c.createdAt ?? "0") < LIMITS.windowMs);
  const last = Math.max(0, ...ctx.mine.map((c) => Date.parse(c.createdAt ?? "0")));
  if (now - last < LIMITS.minGapMs) return "Slow down a little. Try again in a few seconds.";
  if (kind === "thought" && inWindow.filter((c) => !c.parentId).length >= LIMITS.thoughtsPerWindow)
    return "You've posted a lot of thoughts in the last few minutes. Take a breather and try again soon.";
  if (kind === "reply" && inWindow.filter((c) => c.parentId).length >= LIMITS.repliesPerWindow)
    return "You've replied a lot in the last few minutes. Try again soon.";

  return null;
}

/** Names and descriptions (e.g. community bubbles): no slurs, spam or links. */
export function checkText(text: string, { min, max, label }: { min: number; max: number; label: string }): string | null {
  const t = text.trim();
  if (t.length < min) return `${label} needs at least ${min} characters.`;
  if (t.length > max) return `${label} can be up to ${max} characters.`;
  const norm = normalise(t);
  if (SLUR_RE.test(norm) || PHRASE_RE.test(norm)) return `That ${label.toLowerCase()} includes language we don't allow.`;
  if (SPAM_RE.test(norm) || LINK_RE.test(t)) return `Please keep links and adverts out of the ${label.toLowerCase()}.`;
  return null;
}
