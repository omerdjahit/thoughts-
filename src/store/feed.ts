"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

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
      partialize: (s) => ({ answeredIds: s.answeredIds, seen: s.seen }),
      onRehydrateStorage: () => () => useFeedState.setState({ hydrated: true }),
    },
  ),
);
