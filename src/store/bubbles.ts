"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { registerTopics, topicsById } from "@/lib/content";
import * as backend from "@/lib/backend";
import { checkText } from "@/lib/moderation";
import { backendEnabled } from "@/lib/supabase";
import { requireAccount, useAccount } from "./account";
import { useContent } from "./content";
import { useNotice } from "./notice";

/**
 * Community bubbles: a group's own space on the map (a running club, a book club,
 * a team's fans). A bubble lives inside a territory as a topic with the id
 * "bubble:<id>"; joining one is simply following that topic, and posts made in it
 * carry its bubbleId. Without the shared database, bubbles are kept on this device.
 */
export interface Bubble {
  id: string;
  name: string;
  description: string;
  /** the topic it sits under on the map, e.g. "sport" or "sport--running" */
  anchorTopic: string;
  createdBy: string;
  createdAt: string;
}

export const bubbleTopicId = (id: string) => `bubble:${id}`;
export const isBubbleTopic = (topicId: string) => topicId.startsWith("bubble:");
export const bubbleIdOf = (topicId: string) => topicId.slice("bubble:".length);

interface BubbleState {
  /** created on this device (local mode) */
  local: Bubble[];
  /** from the shared database */
  remote: Bubble[];
  /** real member counts from the database */
  members: Record<string, number>;
  /** bumped whenever the set of bubbles changes, so the map can rebuild */
  version: number;
  create: (input: { name: string; description: string; anchorTopic: string }) => string | null;
  setRemote: (bubbles: Bubble[], members: Record<string, number>) => void;
}

function register(list: Bubble[]) {
  registerTopics(list.map((b) => ({ id: bubbleTopicId(b.id), name: b.name, parentId: b.anchorTopic })));
}

export const useBubbles = create<BubbleState>()(
  persist(
    (set, get) => ({
      local: [],
      remote: [],
      members: {},
      version: 0,

      create: ({ name, description, anchorTopic }) => {
        if (!requireAccount("to create a bubble")) return null;
        const problem =
          checkText(name, { min: 3, max: 40, label: "Name" }) ??
          (description.trim() ? checkText(description, { min: 0, max: 200, label: "Description" }) : null);
        if (problem) {
          useNotice.getState().show(problem);
          return null;
        }
        const all = [...get().local, ...get().remote];
        if (all.some((b) => b.name.trim().toLowerCase() === name.trim().toLowerCase())) {
          useNotice.getState().show("There's already a bubble with that name. Join it, or pick another name.");
          return null;
        }
        const today = all.filter((b) => b.createdBy === meId() && Date.now() - Date.parse(b.createdAt) < 86_400_000);
        if (today.length >= 3) {
          useNotice.getState().show("You can create up to 3 bubbles a day.");
          return null;
        }
        if (!topicsById.has(anchorTopic)) return null;
        const id = backendEnabled && "randomUUID" in crypto ? crypto.randomUUID() : `b${Date.now().toString(36)}`;
        const bubble: Bubble = {
          id,
          name: name.trim(),
          description: description.trim(),
          anchorTopic,
          createdBy: meId(),
          createdAt: new Date().toISOString(),
        };
        const shared = useAccount.getState().status === "signed-in";
        set((s) => (shared ? { remote: [...s.remote, bubble] } : { local: [...s.local, bubble] }));
        register([bubble]);
        set((s) => ({ version: s.version + 1 }));
        // The creator joins their own bubble.
        const content = useContent.getState();
        if (!content.followedTopics[bubbleTopicId(id)]) content.toggleFollow(bubbleTopicId(id));
        if (shared)
          backend
            .insertBubble({ id, name: bubble.name, description: bubble.description, anchor_topic: anchorTopic })
            .catch((e) => {
              set((s) => ({ remote: s.remote.filter((b) => b.id !== id), version: s.version + 1 }));
              useNotice.getState().show(`Your bubble wasn't created: ${backend.explain(e)}`);
            });
        return id;
      },

      setRemote: (remote, members) => {
        register(remote);
        set((s) => ({ remote, members, version: s.version + 1 }));
      },
    }),
    {
      name: "thoughts-bubbles-v1",
      skipHydration: true,
      partialize: (s) => ({ local: s.local }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        register(state.local);
        useBubbles.setState((s) => ({ version: s.version + 1 }));
      },
    },
  ),
);

function meId() {
  return useAccount.getState().me?.id ?? "local";
}

export function allBubbles(s: Pick<BubbleState, "local" | "remote"> = useBubbles.getState()): Bubble[] {
  const seen = new Set<string>();
  return [...s.remote, ...s.local].filter((b) => (seen.has(b.id) ? false : (seen.add(b.id), true)));
}

export function fromBubbleRow(r: backend.BubbleRow): Bubble {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    anchorTopic: r.anchor_topic,
    createdBy: r.created_by,
    createdAt: r.created_at,
  };
}
