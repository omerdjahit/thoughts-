"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * How someone has shaped their maps: bubbles they've hidden (gone from both maps, with
 * everything inside them) and bubbles they've favourited (always shown at their level,
 * never folded into "+N more", marked with a star). Kept on the device.
 */
interface MapShapeState {
  hidden: Record<string, true>;
  favourites: Record<string, true>;
  /** the last bubble hidden, for the Undo toast */
  lastHidden: string | null;
  hide: (id: string) => void;
  unhide: (id: string) => void;
  unhideAll: () => void;
  toggleFavourite: (id: string) => void;
  clearLastHidden: () => void;
  /** the bubble menu (long-press / right-click), in map screen coordinates */
  menu: { id: string; x: number; y: number } | null;
  setMenu: (menu: { id: string; x: number; y: number } | null) => void;
}

export const useMapShape = create<MapShapeState>()(
  persist(
    (set) => ({
      hidden: {},
      favourites: {},
      lastHidden: null,
      hide: (id) => set((s) => ({ hidden: { ...s.hidden, [id]: true }, lastHidden: id })),
      unhide: (id) =>
        set((s) => {
          const hidden = { ...s.hidden };
          delete hidden[id];
          return { hidden, lastHidden: s.lastHidden === id ? null : s.lastHidden };
        }),
      unhideAll: () => set({ hidden: {}, lastHidden: null }),
      toggleFavourite: (id) =>
        set((s) => {
          const favourites = { ...s.favourites };
          if (favourites[id]) delete favourites[id];
          else favourites[id] = true;
          return { favourites };
        }),
      clearLastHidden: () => set({ lastHidden: null }),
      menu: null,
      setMenu: (menu) => set({ menu }),
    }),
    {
      name: "thoughts-map-shape-v1",
      partialize: (s) => ({ hidden: s.hidden, favourites: s.favourites }),
      skipHydration: true,
    },
  ),
);
