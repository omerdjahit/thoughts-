"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { rootOf } from "@/lib/content";
import type { Contribution } from "@/lib/types";

/**
 * What the feed learns from. Each signal nudges how much you like a topic (its subtopic
 * fully, its territory by half). Disagreeing still counts as interest: you cared enough to vote.
 */
export const SIGNAL = {
  vote: 2,
  reply: 4,
  save: 3,
  /** stayed on the card a while */
  linger: 1,
  /** swiped straight past */
  skip: -1,
  seeLess: -12,
} as const;
export type Signal = keyof typeof SIGNAL;
const clamp = (n: number) => Math.max(-30, Math.min(40, n));

/**
 * Which For You thoughts you've already responded to. They float away when answered and
 * stay gone after a reload. Lives on the device (like the rest of Phase 1).
 */
interface FeedState {
  answeredIds: Record<string, true>;
  /** cards that have been on screen; later refreshes put them at the back */
  seen: Record<string, true>;
  markSeen: (key: string) => void;
  hydrated: boolean;
  markAnswered: (id: string) => void;
  unmark: (id: string) => void;
  /** the most recent swipe, so "Bring back" can undo it (not persisted) */
  lastSwipe: { key: string; thoughtId: string; value: 1 | -1; prev: 1 | -1 | undefined; at: number } | null;
  setLastSwipe: (s: FeedState["lastSwipe"]) => void;
  /** set by "Bring back" so the card with that key returns to its voting state */
  undo: { key: string; n: number } | null;
  requestUndo: (key: string) => void;
  /** how much you like each topic, learned from what you do in the feed */
  affinity: Record<string, number>;
  /** topics you asked to see less of (topic id → when) */
  seeLess: Record<string, number>;
  learn: (thought: Contribution, signal: Signal) => void;
  /** cards set aside this session by "See less" (not persisted: they may come back another day) */
  dismissed: Record<string, true>;
  /** the last "See less", so it can be undone */
  lastSeeLess: { topicId: string; name: string; keys: string[]; at: number } | null;
  seeLessOf: (topicId: string, name: string, keys: string[]) => void;
  undoSeeLess: () => void;
  /** has swiped to a next card at least once (the "swipe up" hint then goes away) */
  swiped: boolean;
  setSwiped: () => void;
  /** refresh counter: each bump reshuffles the feed (not persisted) */
  shuffle: number;
  refresh: () => void;
  reset: () => void;
}

export const useFeedState = create<FeedState>()(
  persist(
    (set) => ({
      answeredIds: {},
      seen: {},
      markSeen: (key) => set((s) => (s.seen[key] ? s : { seen: { ...s.seen, [key]: true } })),
      hydrated: false,
      markAnswered: (id) => set((s) => ({ answeredIds: { ...s.answeredIds, [id]: true } })),
      unmark: (id) =>
        set((s) => {
          const answeredIds = { ...s.answeredIds };
          delete answeredIds[id];
          return { answeredIds };
        }),
      affinity: {},
      seeLess: {},
      learn: (thought, signal) =>
        set((s) => {
          const sub = thought.topicIds[0];
          const root = sub ? rootOf(sub)?.id : undefined;
          if (!sub) return s;
          const w = SIGNAL[signal];
          const affinity = { ...s.affinity, [sub]: clamp((s.affinity[sub] ?? 0) + w) };
          if (root && root !== sub) affinity[root] = clamp((affinity[root] ?? 0) + w / 2);
          return { affinity };
        }),
      dismissed: {},
      lastSeeLess: null,
      seeLessOf: (topicId, name, keys) =>
        set((s) => ({
          seeLess: { ...s.seeLess, [topicId]: Date.now() },
          affinity: { ...s.affinity, [topicId]: clamp((s.affinity[topicId] ?? 0) + SIGNAL.seeLess) },
          dismissed: { ...s.dismissed, ...Object.fromEntries(keys.map((k) => [k, true as const])) },
          lastSeeLess: { topicId, name, keys, at: Date.now() },
        })),
      undoSeeLess: () =>
        set((s) => {
          const l = s.lastSeeLess;
          if (!l) return s;
          const seeLess = { ...s.seeLess };
          delete seeLess[l.topicId];
          const dismissed = { ...s.dismissed };
          for (const k of l.keys) delete dismissed[k];
          return {
            seeLess,
            dismissed,
            affinity: { ...s.affinity, [l.topicId]: clamp((s.affinity[l.topicId] ?? 0) - SIGNAL.seeLess) },
            lastSeeLess: null,
          };
        }),
      swiped: false,
      setSwiped: () => set((s) => (s.swiped ? s : { swiped: true })),
      lastSwipe: null,
      undo: null,
      requestUndo: (key) => set((s) => ({ undo: { key, n: (s.undo?.n ?? 0) + 1 } })),
      setLastSwipe: (lastSwipe) => set({ lastSwipe }),
      shuffle: 0,
      refresh: () => set((s) => ({ shuffle: s.shuffle + 1 })),
      reset: () => set({ answeredIds: {}, seen: {} }),
    }),
    {
      name: "thoughts-feed-v1",
      // Rehydrated by the For You page, after mount, to avoid server/client mismatches.
      skipHydration: true,
      partialize: (s) => ({ answeredIds: s.answeredIds, seen: s.seen, affinity: s.affinity, seeLess: s.seeLess, swiped: s.swiped }),
      onRehydrateStorage: () => () => useFeedState.setState({ hydrated: true }),
    },
  ),
);
