"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * First-visit journey: the demo, then making an account (required), the bubble picker (or
 * letting us work it out), then three warm-up cards that teach answering. Finding your
 * interests is optional: "Skip for now" starts you on popular topics, and Profile offers
 * it again later (tasteSkipped).
 * Kept on the device so it only plays once; /welcome plays it again.
 */
export type Stage =
  | "new" // never started
  | "demo" // watching the demo
  | "prompt" // invited to make an account
  | "confirm-skip" // said "not now": are you sure?
  | "signup" // the account sheet is open
  | "interests-intro" // (older journeys) a slideshow before the picker; now goes straight to it
  | "interests" // the bubble picker: tick topics, open them, go as niche as you like
  | "warmup" // three cards that teach how answering works
  | "topics" // (older journeys) the list picker; now shows the bubble picker
  | "figure" // "Let us figure it out": quick cards with Not interested
  | "result" // here's the map we built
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
  /** run "Let us figure it out" again from Profile, after skipping it the first time */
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
      findLater: () => set({ stage: "figure", signals: {} }),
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
      restart: () => set({ stage: "new", signals: {}, custom: [], tasteSkipped: false }),
    }),
    { name: "thoughts-onboarding-v1", skipHydration: true },
  ),
);
