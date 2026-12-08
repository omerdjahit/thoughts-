"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { SEED } from "@/lib/content";
import type { Contribution, VoteValue } from "@/lib/types";

/**
 * The single shared content store. Every view (map, feed, activity) reads from
 * here, so a vote or save in one place shows up everywhere.
 *
 * Phase 1 keeps everything on-device (localStorage). Phase 2 swaps the
 * actions for API calls with optimistic updates.
 */
interface ContentState {
  contributions: Contribution[];
  /** the current user's single active vote per contribution */
  myVotes: Record<string, VoteValue>;
  saved: Record<string, true>;
  followedTopics: Record<string, true>;
  vote: (id: string, value: VoteValue) => void;
  toggleSave: (id: string) => void;
  toggleFollow: (topicId: string) => void;
}

const DEFAULT_FOLLOWS = ["psychology", "music", "technology"];

export const useContent = create<ContentState>()(
  persist(
    (set) => ({
      contributions: SEED.contributions,
      myVotes: {},
      saved: {},
      followedTopics: Object.fromEntries(DEFAULT_FOLLOWS.map((t) => [t, true as const])),

      // Tapping the same vote again removes it; tapping the other one switches it.
      vote: (id, value) =>
        set((s) => {
          const myVotes = { ...s.myVotes };
          if (myVotes[id] === value) delete myVotes[id];
          else myVotes[id] = value;
          return { myVotes };
        }),

      toggleSave: (id) =>
        set((s) => {
          const saved = { ...s.saved };
          if (saved[id]) delete saved[id];
          else saved[id] = true;
          return { saved };
        }),

      toggleFollow: (topicId) =>
        set((s) => {
          const followedTopics = { ...s.followedTopics };
          if (followedTopics[topicId]) delete followedTopics[topicId];
          else followedTopics[topicId] = true;
          return { followedTopics };
        }),
    }),
    {
      name: "thoughts-content-v1",
      // Rehydrated on the client by <AppShell> to avoid server/client mismatches.
      skipHydration: true,
      // Seed content always comes from code; only the user's own actions persist.
      partialize: (s) => ({ myVotes: s.myVotes, saved: s.saved, followedTopics: s.followedTopics }),
    },
  ),
);

/** Real counts only. Seed thoughts start at zero; there is no fake engagement. */
export function useVoteCounts(id: string) {
  const mine = useContent((s) => s.myVotes[id]);
  return { agree: mine === 1 ? 1 : 0, disagree: mine === -1 ? 1 : 0, mine };
}

export function useReplyCount(id: string) {
  return useContent((s) => s.contributions.filter((c) => c.parentId === id).length);
}
