"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Which For You thoughts you've already responded to. They float away when answered and
 * stay gone after a reload. Lives on the device (like the rest of Phase 1).
 */
interface FeedState {
  answeredIds: Record<string, true>;
  hydrated: boolean;
  markAnswered: (id: string) => void;
  reset: () => void;
}

export const useFeedState = create<FeedState>()(
  persist(
    (set) => ({
      answeredIds: {},
      hydrated: false,
      markAnswered: (id) => set((s) => ({ answeredIds: { ...s.answeredIds, [id]: true } })),
      reset: () => set({ answeredIds: {} }),
    }),
    {
      name: "thoughts-feed-v1",
      // Rehydrated by the For You page, after mount, to avoid server/client mismatches.
      skipHydration: true,
      partialize: (s) => ({ answeredIds: s.answeredIds }),
      onRehydrateStorage: () => () => useFeedState.setState({ hydrated: true }),
    },
  ),
);
