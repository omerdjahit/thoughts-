"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * The current person's own preferences and housekeeping, kept on the device:
 * who they've muted or blocked, what they've reported, conversations they follow,
 * unsent drafts, saved collections, settings, and when they last read notifications.
 * (Votes, saves and follows live in the content store, which syncs to the database.)
 */
export interface Collection {
  id: string;
  name: string;
  ids: string[];
}

export interface Settings {
  notifyReplies: boolean;
  notifyFollowed: boolean;
  notifyBubbles: boolean;
  notifyDaily: boolean;
  /** hide the thinking profile on Activity (it is always private either way) */
  hideProfile: boolean;
  reduceMotion: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  notifyReplies: true,
  notifyFollowed: true,
  notifyBubbles: true,
  notifyDaily: true,
  hideProfile: false,
  reduceMotion: false,
};

interface SocialState {
  /** when this person started using thoughts? on this device (ms), for link limits */
  firstSeen: number;
  /** author key (account id, or display name) → display name */
  muted: Record<string, string>;
  blocked: Record<string, string>;
  /** contribution id → reason; reported things are hidden for the reporter */
  reported: Record<string, string>;
  /** root thought ids whose new replies show up in notifications */
  followedConvos: Record<string, true>;
  /** unsent text: "compose" for a new thought, otherwise the id being replied to */
  drafts: Record<string, string>;
  collections: Collection[];
  settings: Settings;
  /** notifications newer than this are unread */
  notifSeenAt: number;

  mute: (key: string, name: string) => void;
  unmute: (key: string) => void;
  block: (key: string, name: string) => void;
  unblock: (key: string) => void;
  report: (id: string, reason: string) => void;
  toggleConvo: (rootId: string) => void;
  setDraft: (key: string, text: string) => void;
  addCollection: (name: string) => string;
  renameCollection: (id: string, name: string) => void;
  deleteCollection: (id: string) => void;
  toggleInCollection: (collectionId: string, thoughtId: string) => void;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  markNotificationsRead: () => void;
}

export const useSocial = create<SocialState>()(
  persist(
    (set) => ({
      firstSeen: Date.now(),
      muted: {},
      blocked: {},
      reported: {},
      followedConvos: {},
      drafts: {},
      collections: [],
      settings: DEFAULT_SETTINGS,
      notifSeenAt: 0,

      mute: (key, name) => set((s) => ({ muted: { ...s.muted, [key]: name } })),
      unmute: (key) =>
        set((s) => {
          const muted = { ...s.muted };
          delete muted[key];
          return { muted };
        }),
      block: (key, name) => set((s) => ({ blocked: { ...s.blocked, [key]: name } })),
      unblock: (key) =>
        set((s) => {
          const blocked = { ...s.blocked };
          delete blocked[key];
          return { blocked };
        }),
      report: (id, reason) => set((s) => ({ reported: { ...s.reported, [id]: reason } })),
      toggleConvo: (rootId) =>
        set((s) => {
          const followedConvos = { ...s.followedConvos };
          if (followedConvos[rootId]) delete followedConvos[rootId];
          else followedConvos[rootId] = true;
          return { followedConvos };
        }),
      setDraft: (key, text) =>
        set((s) => {
          const drafts = { ...s.drafts };
          if (text.trim()) drafts[key] = text;
          else delete drafts[key];
          return { drafts };
        }),
      addCollection: (name) => {
        const id = `col-${Date.now().toString(36)}`;
        set((s) => ({ collections: [...s.collections, { id, name: name.trim() || "Untitled", ids: [] }] }));
        return id;
      },
      renameCollection: (id, name) =>
        set((s) => ({ collections: s.collections.map((c) => (c.id === id ? { ...c, name: name.trim() || c.name } : c)) })),
      deleteCollection: (id) => set((s) => ({ collections: s.collections.filter((c) => c.id !== id) })),
      toggleInCollection: (collectionId, thoughtId) =>
        set((s) => ({
          collections: s.collections.map((c) =>
            c.id !== collectionId
              ? c
              : { ...c, ids: c.ids.includes(thoughtId) ? c.ids.filter((x) => x !== thoughtId) : [...c.ids, thoughtId] },
          ),
        })),
      setSetting: (key, value) => set((s) => ({ settings: { ...s.settings, [key]: value } })),
      markNotificationsRead: () => set({ notifSeenAt: Date.now() }),
    }),
    {
      name: "thoughts-social-v1",
      skipHydration: true,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<SocialState>;
        return { ...current, ...p, settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) } };
      },
    },
  ),
);

/** How a person is identified for mute/block: their account id, or their display name on this device. */
export const authorKey = (c: { authorId?: string; authorName?: string }) => c.authorId ?? `name:${c.authorName ?? ""}`;

/** Draft helpers for text boxes: read once on mount, save as they type. */
export const draftFor = (key: string) => useSocial.getState().drafts[key] ?? "";
export const saveDraft = (key: string, text: string) => useSocial.getState().setDraft(key, text);
