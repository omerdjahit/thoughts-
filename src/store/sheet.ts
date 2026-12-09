"use client";

import { create } from "zustand";

/** One action sheet at a time, opened from a thought's ⋯ menu (see ThoughtSheets). */
export type SheetKind = "edit" | "delete" | "report" | "mute" | "block" | "collect" | "quote";

interface SheetState {
  kind: SheetKind | null;
  id: string | null;
  open: (kind: SheetKind, id: string) => void;
  close: () => void;
}

export const useSheet = create<SheetState>()((set) => ({
  kind: null,
  id: null,
  open: (kind, id) => set({ kind, id }),
  close: () => set({ kind: null, id: null }),
}));
