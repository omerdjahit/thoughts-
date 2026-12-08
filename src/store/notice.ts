"use client";

import { create } from "zustand";

/** A short message at the bottom of the screen, e.g. when something couldn't be saved. */
interface NoticeState {
  text: string | null;
  show: (text: string) => void;
  clear: () => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useNotice = create<NoticeState>()((set) => ({
  text: null,
  show: (text) => {
    clearTimeout(timer);
    set({ text });
    timer = setTimeout(() => set({ text: null }), 5000);
  },
  clear: () => set({ text: null }),
}));
