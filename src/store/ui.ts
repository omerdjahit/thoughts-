"use client";

import { create } from "zustand";

export type MapMode = "world" | "yours";

/**
 * View state that must survive switching tabs: which map is showing,
 * and where the user was in the feed. (Camera positions join in slice 2.)
 */
interface UiState {
  mapMode: MapMode;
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
  feedIndex: 0,
  feedTab: "for-you",
  searchOpen: false,
  setMapMode: (mapMode) => set({ mapMode }),
  setFeedIndex: (feedIndex) => set({ feedIndex }),
  setFeedTab: (feedTab) => set({ feedTab, feedIndex: 0 }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
}));
