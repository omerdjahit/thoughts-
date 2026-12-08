"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { SEED, voteTotals } from "@/lib/content";
import { canVote, type Contribution, type ContributionType, type VoteValue } from "@/lib/types";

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
  /** replies written by the current user (persisted; seed content always comes from code) */
  myReplies: Contribution[];
  vote: (id: string, value: VoteValue) => void;
  toggleSave: (id: string) => void;
  toggleFollow: (topicId: string) => void;
  addReply: (parentId: string, body: string, stance?: VoteValue) => void;
  /** publish a new root thought; returns its id */
  addThought: (input: { type: ContributionType; body: string; topicIds: string[] }) => string;
}

const DEFAULT_FOLLOWS = ["psychology", "music", "technology"];

export const useContent = create<ContentState>()(
  persist(
    (set) => ({
      contributions: SEED.contributions,
      myVotes: {},
      saved: {},
      followedTopics: Object.fromEntries(DEFAULT_FOLLOWS.map((t) => [t, true as const])),
      myReplies: [],

      addReply: (parentId, body, stance) =>
        set((s) => {
          const parent = s.contributions.find((c) => c.id === parentId);
          const text = body.trim();
          if (!parent || !text) return s;
          const reply: Contribution = {
            id: `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
            type: "perspective",
            body: text,
            parentId,
            rootId: parent.rootId ?? parent.id,
            topicIds: parent.topicIds,
            authorName: "You",
            createdAt: new Date().toISOString(),
            ...(stance && canVote(parent.type) ? { stance } : {}),
          };
          return { contributions: [...s.contributions, reply], myReplies: [...s.myReplies, reply] };
        }),

      addThought: ({ type, body, topicIds }) => {
        const id = `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        const thought: Contribution = {
          id,
          type,
          body: body.trim(),
          parentId: null,
          rootId: null,
          topicIds,
          authorName: "You",
          createdAt: new Date().toISOString(),
        };
        // Stored with the user's replies so it persists the same way.
        set((s) => ({ contributions: [...s.contributions, thought], myReplies: [...s.myReplies, thought] }));
        return id;
      },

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
      partialize: (s) => ({
        myVotes: s.myVotes,
        saved: s.saved,
        followedTopics: s.followedTopics,
        myReplies: s.myReplies,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<ContentState>;
        const myReplies = p.myReplies ?? [];
        return { ...current, ...p, myReplies, contributions: [...SEED.contributions, ...myReplies] };
      },
    },
  ),
);

/** Real counts only. Seed thoughts start at zero; there is no fake engagement. */
/** Real counts plus (in the prototype only) demo counts on seed content. */
export function useVoteCounts(id: string) {
  const mine = useContent((s) => s.myVotes[id]);
  const c = useContent((s) => s.contributions.find((x) => x.id === id));
  return { ...voteTotals(c, mine), mine };
}

export function useReplyCount(id: string) {
  return useContent((s) => s.contributions.filter((c) => c.parentId === id).length);
}

/** Direct replies to a thought, oldest first (stable reference via the store array). */
export function useReplies(id: string) {
  const all = useContent((s) => s.contributions);
  return useMemo(() => all.filter((c) => c.parentId === id), [all, id]);
}
