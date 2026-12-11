"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { Thinker } from "@/lib/onboarding";

/**
 * First-visit journey: the demo, then making an account (required), then the taste check
 * (a few territories, four quick takes, how you argue: about 20 seconds). The taste check is
 * optional: "Skip for now" starts you on popular topics, and Profile offers it again later
 * (tasteSkipped).
 * Kept on the device so it only plays once; /welcome plays it again.
 */
export type Stage =
  | "new" // never started
  | "demo" // watching the demo
  | "prompt" // invited to make an account
  | "confirm-skip" // said "not now": are you sure?
  | "signup" // the account sheet is open
  | "taste" // the taste check
  // Older journeys saved on a device: all of these now show the taste check.
  | "interests-intro"
  | "interests"
  | "warmup"
  | "topics"
  | "figure"
  | "result"
  | "done";

/** What someone did with a card: answered it (engaged), passed on it, or said not interested. */
export type Signal = "engaged" | "skipped" | "not-interested";

interface OnboardingState {
  stage: Stage;
  /** thought id → what they did with it during onboarding */
  signals: Record<string, Signal>;
  /** things they typed into "add your own" while picking interests; kept on this device, never posted */
  custom: { parentId: string; name: string }[];
  addCustom: (parentId: string, name: string) => void;
  removeCustom: (parentId: string, name: string) => void;
  /** skipped finding their interests; Profile offers it again until they do it */
  tasteSkipped: boolean;
  setTasteSkipped: (v: boolean) => void;
  /** how they said they argue, in the taste check */
  thinker: Thinker | null;
  setThinker: (t: Thinker | null) => void;
  /** run the taste check from Profile, after skipping it the first time */
  findLater: () => void;
  setStage: (stage: Stage) => void;
  signal: (thoughtId: string, s: Signal) => void;
  restart: () => void;
}

export const useOnboarding = create<OnboardingState>()(
  persist(
    (set) => ({
      stage: "new",
      signals: {},
      custom: [],
      tasteSkipped: false,
      setTasteSkipped: (tasteSkipped) => set({ tasteSkipped }),
      thinker: null,
      setThinker: (thinker) => set({ thinker }),
      findLater: () => set({ stage: "taste", signals: {} }),
      addCustom: (parentId, name) =>
        set((st) =>
          st.custom.some((c) => c.parentId === parentId && c.name.toLowerCase() === name.toLowerCase())
            ? st
            : { custom: [...st.custom, { parentId, name }] },
        ),
      removeCustom: (parentId, name) =>
        set((st) => ({
          custom: st.custom.filter((c) => !(c.parentId === parentId && c.name === name)),
        })),
      setStage: (stage) => set({ stage }),
      signal: (id, s) => set((st) => ({ signals: { ...st.signals, [id]: s } })),
      restart: () => set({ stage: "new", signals: {}, custom: [], tasteSkipped: false, thinker: null }),
    }),
    { name: "thoughts-onboarding-v1", skipHydration: true },
  ),
);
