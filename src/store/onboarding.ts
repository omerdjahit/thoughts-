"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * First-visit journey: the demo, then an invitation to make an account, five warm-up
 * cards that teach answering, then choosing topics (or letting us work them out).
 * Kept on the device so it only plays once; /welcome plays it again.
 */
export type Stage =
  | "new" // never started
  | "demo" // watching the demo
  | "prompt" // invited to make an account
  | "confirm-skip" // said "not now": are you sure?
  | "signup" // the account sheet is open
  | "warmup" // five cards that teach how answering works
  | "topics" // choosing topics
  | "figure" // "Let us figure it out": quick cards with Not interested
  | "result" // here's the map we built
  | "done";

/** What someone did with a card: answered it (engaged), passed on it, or said not interested. */
export type Signal = "engaged" | "skipped" | "not-interested";

interface OnboardingState {
  stage: Stage;
  /** thought id → what they did with it during onboarding */
  signals: Record<string, Signal>;
  setStage: (stage: Stage) => void;
  signal: (thoughtId: string, s: Signal) => void;
  restart: () => void;
}

export const useOnboarding = create<OnboardingState>()(
  persist(
    (set) => ({
      stage: "new",
      signals: {},
      setStage: (stage) => set({ stage }),
      signal: (id, s) => set((st) => ({ signals: { ...st.signals, [id]: s } })),
      restart: () => set({ stage: "new", signals: {} }),
    }),
    { name: "thoughts-onboarding-v1", skipHydration: true },
  ),
);
