"use client";

import { create } from "zustand";
import { backendEnabled } from "@/lib/supabase";

export interface Me {
  id: string;
  displayName: string;
}

/**
 * Who is signed in. Without the shared database ("local" mode) a person can still
 * make a profile (display name, 18+) that is kept on this device; everything else
 * is kept on the device too. Once the database is connected, real accounts take over
 * and saves and follows move into the account on sign-in.
 */
interface AccountState {
  status: "local" | "loading" | "signed-out" | "signed-in";
  me: Me | null;
  /** the account sheet (sign in / create account / your account) */
  sheetOpen: boolean;
  /** why the sheet opened, e.g. "to post a thought" */
  sheetReason: string | null;
  /** which form the sheet opens on when signed out */
  sheetMode: "sign-up" | "sign-in";
  /** came back from a "reset password" email: ask for a new password */
  recovering: boolean;
  openSheet: (reason?: string, mode?: "sign-up" | "sign-in") => void;
  closeSheet: () => void;
}

export const useAccount = create<AccountState>()((set) => ({
  status: backendEnabled ? "loading" : "local",
  me: null,
  sheetOpen: false,
  sheetReason: null,
  recovering: false,
  sheetMode: "sign-up",
  openSheet: (reason, mode = "sign-up") => set({ sheetOpen: true, sheetReason: reason ?? null, sheetMode: mode }),
  closeSheet: () => set({ sheetOpen: false, sheetReason: null, recovering: false }),
}));

/**
 * Posting and saving need an account (or, before the shared database is connected,
 * a profile on this device). Returns true when the action can go ahead; otherwise
 * opens the sign-up sheet and returns false.
 */
export function requireAccount(reason: string): boolean {
  const { status, me, openSheet } = useAccount.getState();
  // Browsing never needs an account; posting and saving do (on this device, a profile).
  if (status === "signed-in" || (status === "local" && me)) return true;
  openSheet(reason);
  return false;
}

const LOCAL_KEY = "thoughts-local-profile";
export const LOCAL_ID = "local";

/** Restore the on-device profile (local mode only). Called once on the client by <AppShell>. */
export function loadLocalProfile() {
  if (useAccount.getState().status !== "local") return;
  try {
    const name = localStorage.getItem(LOCAL_KEY);
    if (name) useAccount.setState({ me: { id: LOCAL_ID, displayName: name } });
  } catch {}
}

/** Create the on-device profile (local mode only). */
export function setLocalProfile(displayName: string) {
  const name = displayName.trim();
  try {
    localStorage.setItem(LOCAL_KEY, name);
  } catch {}
  useAccount.setState({ me: { id: LOCAL_ID, displayName: name } });
}

export function clearLocalProfile() {
  try {
    localStorage.removeItem(LOCAL_KEY);
  } catch {}
  useAccount.setState({ me: null });
}

/** Has a profile: a real signed-in account, or an on-device one in local mode. */
export const hasProfile = (s: Pick<AccountState, "status" | "me"> = useAccount.getState()) =>
  s.status === "signed-in" || (s.status === "local" && !!s.me);
