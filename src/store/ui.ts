"use client";

import { create } from "zustand";

export type MapMode = "world" | "yours";

export interface CameraState {
  x: number;
  y: number;
  scale: number;
}

/**
 * View state that must survive switching tabs: which map is showing, each map's
 * camera, the open conversation, and where the user was in the feed.
 */
interface UiState {
  mapMode: MapMode;
  cameras: Partial<Record<MapMode, CameraState>>;
  /** thought or reply open on the map */
  selectedId: string | null;
  listView: boolean;
  mapHintSeen: boolean;
  setCamera: (m: MapMode, c: CameraState) => void;
  setSelectedId: (id: string | null) => void;
  setListView: (on: boolean) => void;
  setMapHintSeen: () => void;
  /** thoughts answered this visit; they float away from the feed (not persisted) */
  answeredIds: Record<string, true>;
  markAnswered: (id: string) => void;
  feedIndex: number;
  feedTab: "for-you" | "following";
  searchOpen: boolean;
  setMapMode: (m: MapMode) => void;
  setFeedIndex: (i: number) => void;
  setFeedTab: (t: "for-you" | "following") => void;
  setSearchOpen: (open: boolean) => void;
}

export const useUi = create<UiState>()((set) => ({
  mapMode: "yours",
  cameras: {},
  selectedId: null,
  listView: false,
  mapHintSeen: false,
  setCamera: (m, c) => set((s) => ({ cameras: { ...s.cameras, [m]: c } })),
  setSelectedId: (selectedId) => set({ selectedId }),
  setListView: (listView) => set({ listView }),
  setMapHintSeen: () => set({ mapHintSeen: true }),
  answeredIds: {},
  markAnswered: (id) => set((s) => ({ answeredIds: { ...s.answeredIds, [id]: true } })),
  feedIndex: 0,
  feedTab: "for-you",
  searchOpen: false,
  setMapMode: (mapMode) => set({ mapMode, selectedId: null }),
  setFeedIndex: (feedIndex) => set({ feedIndex }),
  setFeedTab: (feedTab) => set({ feedTab, feedIndex: 0 }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
}));
