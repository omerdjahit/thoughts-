"use client";

import { create } from "zustand";

/**
 * The one-click investor demo: a ~60-second guided tour that drives the real app
 * (map, conversation, votes, For You, profile). Nothing it does is saved.
 */
interface DemoState {
  active: boolean;
  /** the tour has played through and the closing card is showing */
  ended: boolean;
  /** bumped each time a demo starts, so the director restarts cleanly */
  run: number;
  start: () => void;
  stop: () => void;
  finish: () => void;
}

export const useDemo = create<DemoState>()((set) => ({
  active: false,
  ended: false,
  run: 0,
  start: () => set((s) => ({ active: true, ended: false, run: s.run + 1 })),
  stop: () => set({ active: false, ended: false }),
  finish: () => set({ ended: true }),
}));
