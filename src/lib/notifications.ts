import { dailyIdFor } from "./daily";
import { lineage } from "./follows";
import { rootTopics, subtopicsOf, topicsById } from "./content";
import type { Contribution, Topic, VoteValue } from "./types";
import type { Settings } from "@/store/social";

/**
 * In-app notifications, worked out from the shared content store: replies to what you
 * wrote, new replies in conversations you follow, new thoughts in your bubbles, quotes
 * of your thoughts, and the daily question. Nothing here is invented: with no other
 * people around (before the shared database is connected) the list stays quiet.
 */
export interface Notification {
  id: string;
  kind: "reply" | "followed" | "bubble" | "quote" | "daily";
  /** the contribution to open */
  targetId: string;
  title: string;
  body: string;
  at: number;
}

const short = (t: string, n = 90) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export function buildNotifications(input: {
  contributions: Contribution[];
  isMine: (c: Contribution) => boolean;
  followedConvos: Record<string, true>;
  followedTopics: Record<string, true>;
  settings: Settings;
  now: number;
}): Notification[] {
  const { contributions, isMine, followedConvos, followedTopics, settings, now } = input;
  const byId = new Map(contributions.map((c) => [c.id, c]));
  const out: Notification[] = [];
  const at = (c: Contribution) => Date.parse(c.createdAt ?? "") || 0;

  for (const c of contributions) {
    if (c.isSeed || c.deleted || isMine(c)) continue;
    const who = c.authorName ?? "Someone";
    const parent = c.parentId ? byId.get(c.parentId) : undefined;
    if (parent && isMine(parent)) {
      if (settings.notifyReplies)
        out.push({
          id: `r:${c.id}`,
          kind: "reply",
          targetId: c.id,
          title: `${who} replied to you`,
          body: short(c.body),
          at: at(c),
        });
      continue;
    }
    if (c.rootId && followedConvos[c.rootId] && settings.notifyFollowed) {
      const root = byId.get(c.rootId);
      out.push({
        id: `f:${c.id}`,
        kind: "followed",
        targetId: c.id,
        title: `New reply on “${short(root?.body ?? "a conversation", 50)}”`,
        body: `${who}: ${short(c.body)}`,
        at: at(c),
      });
      continue;
    }
    const quoted = c.quoteId ? byId.get(c.quoteId) : undefined;
    if (quoted && isMine(quoted) && settings.notifyReplies) {
      out.push({ id: `q:${c.id}`, kind: "quote", targetId: c.id, title: `${who} quoted your thought`, body: short(c.body), at: at(c) });
      continue;
    }
    if (!c.parentId && c.bubbleId && followedTopics[`bubble:${c.bubbleId}`] && settings.notifyBubbles) {
      const bubble = topicsById.get(`bubble:${c.bubbleId}`);
      out.push({
        id: `b:${c.id}`,
        kind: "bubble",
        targetId: c.id,
        title: `New in ${bubble?.name ?? "your bubble"}`,
        body: `${who}: ${short(c.body)}`,
        at: at(c),
      });
    }
  }

  if (settings.notifyDaily) {
    const id = dailyIdFor(now);
    const q = byId.get(id);
    if (q) {
      const midnight = now - (now % 86_400_000);
      out.push({ id: `d:${id}`, kind: "daily", targetId: id, title: "Today's question is here", body: q.body, at: midnight });
    }
  }

  return out.sort((a, b) => b.at - a.at).slice(0, 50);
}

/**
 * Topics you might like: places where you've voted, replied or saved but don't follow
 * yet, then neighbours of what you already follow. Real behaviour only, no popularity.
 */
export function suggestTopics(input: {
  contributions: Contribution[];
  myVotes: Record<string, VoteValue>;
  saved: Record<string, true>;
  followed: Record<string, true>;
  isMine: (c: Contribution) => boolean;
  limit?: number;
}): Topic[] {
  const { contributions, myVotes, saved, followed, isMine, limit = 6 } = input;
  const byId = new Map(contributions.map((c) => [c.id, c]));
  const covered = (id: string) => lineage(id).some((x) => followed[x]);
  const score = new Map<string, number>();
  const bump = (c: Contribution | undefined, w: number) => {
    if (!c) return;
    for (const t of c.topicIds) {
      if (t.startsWith("bubble:") || covered(t) || !topicsById.has(t)) continue;
      // Prefer specific subtopics over whole territories.
      const depth = lineage(t).length - 1;
      score.set(t, (score.get(t) ?? 0) + w * (1 + depth * 0.5));
    }
  };
  for (const id of Object.keys(myVotes)) bump(byId.get(id), 1);
  for (const id of Object.keys(saved)) bump(byId.get(id), 2);
  for (const c of contributions) if (c.parentId && isMine(c)) bump(byId.get(c.rootId ?? c.parentId), 3);

  const picked = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => topicsById.get(id)!);

  // Not much activity yet: suggest siblings of what you follow, then untouched territories.
  if (picked.length < limit) {
    for (const f of Object.keys(followed)) {
      const t = topicsById.get(f);
      const siblings = t?.parentId ? subtopicsOf(t.parentId) : subtopicsOf(f);
      for (const s of siblings) if (!covered(s.id) && !s.id.startsWith("bubble:") && !picked.includes(s)) picked.push(s);
    }
    for (const r of rootTopics) if (!covered(r.id) && !picked.includes(r)) picked.push(r);
  }
  return picked.slice(0, limit);
}
