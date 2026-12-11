"use client";

import { create } from "zustand";

export type MapMode = "world" | "yours";
export type ThoughtType = "question" | "perspective" | "idea";
/** How an open conversation shows: a small preview card, the full thread, or just the map. */
export type PanelView = "peek" | "thread" | "map";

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
  /** topic levels left open on each map, restored when you come back */
  expanded: Partial<Record<MapMode, string[]>>;
  setExpanded: (m: MapMode, ids: string[]) => void;
  /** thought or reply open on the map */
  selectedId: string | null;
  panelView: PanelView;
  setPanelView: (v: PanelView) => void;
  /** map filter: only thoughts of this type (null = all) */
  typeFilter: ThoughtType | null;
  setTypeFilter: (t: ThoughtType | null) => void;
  listView: boolean;
  mapHintSeen: boolean;
  /** bumped by the reset-zoom button */
  resetToken: number;
  /** the topic level the map is showing (for the breadcrumb trail), null at the overview */
  trail: string | null;
  setTrail: (id: string | null) => void;
  /** a breadcrumb was tapped: jump the map to that level (null = overview) */
  jump: { id: string | null; n: number };
  jumpTo: (id: string | null) => void;
  resetMap: () => void;
  setCamera: (m: MapMode, c: CameraState) => void;
  setSelectedId: (id: string | null) => void;
  setListView: (on: boolean) => void;
  setMapHintSeen: () => void;
  feedIndex: number;
  feedTab: "for-you" | "following";
  /** For You: show only one kind of thought (null = everything) */
  feedType: ThoughtType | null;
  setFeedType: (t: ThoughtType | null) => void;
  searchOpen: boolean;
  /** "take me there": the map flies to this topic, thought or reply (search, links) */
  goTo: { id: string; n: number } | null;
  showOnMap: (id: string) => void;
  /** Focus mode: the one topic the map is showing, null when off */
  focus: string | null;
  setFocus: (id: string | null) => void;
  /** Clear view: the map's controls, header and dock step aside so only the bubbles show */
  clearView: boolean;
  setClearView: (on: boolean) => void;
  /** Writing a debate turn on a phone: the dock tucks away so the writing box gets the room */
  dockAway: boolean;
  setDockAway: (on: boolean) => void;
  setMapMode: (m: MapMode) => void;
  setFeedIndex: (i: number) => void;
  setFeedTab: (t: "for-you" | "following") => void;
  setSearchOpen: (open: boolean) => void;
}

export const useUi = create<UiState>()((set) => ({
  mapMode: "yours",
  cameras: {},
  expanded: {},
  setExpanded: (m, ids) => set((s) => ({ expanded: { ...s.expanded, [m]: ids } })),
  selectedId: null,
  panelView: "peek",
  setPanelView: (panelView) => set({ panelView }),
  typeFilter: null,
  setTypeFilter: (typeFilter) => set({ typeFilter }),
  listView: false,
  mapHintSeen: false,
  resetToken: 0,
  trail: null,
  setTrail: (trail) => set({ trail }),
  jump: { id: null, n: 0 },
  jumpTo: (id) => set((s) => ({ jump: { id, n: s.jump.n + 1 }, selectedId: null })),
  resetMap: () => set((s) => ({ resetToken: s.resetToken + 1, selectedId: null, focus: null })),
  setCamera: (m, c) => set((s) => ({ cameras: { ...s.cameras, [m]: c } })),
  // A newly opened conversation starts as a small preview, so the map stays in view.
  setSelectedId: (selectedId) => set((s) => ({ selectedId, panelView: selectedId && s.selectedId ? s.panelView : "peek" })),
  setListView: (listView) => set({ listView, clearView: false }),
  setMapHintSeen: () => set({ mapHintSeen: true }),
  feedIndex: 0,
  feedTab: "for-you",
  feedType: null,
  setFeedType: (feedType) => set({ feedType, feedIndex: 0 }),
  searchOpen: false,
  setMapMode: (mapMode) => set({ mapMode, selectedId: null, trail: null, focus: null }),
  setFeedIndex: (feedIndex) => set({ feedIndex }),
  setFeedTab: (feedTab) => set({ feedTab, feedIndex: 0 }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  goTo: null,
  focus: null,
  setFocus: (focus) => set({ focus, selectedId: null }),
  clearView: false,
  setClearView: (clearView) => set({ clearView }),
  dockAway: false,
  setDockAway: (dockAway) => set({ dockAway }),
  showOnMap: (id) => set((s) => ({ goTo: { id, n: (s.goTo?.n ?? 0) + 1 }, listView: false, selectedId: null })),
}));
