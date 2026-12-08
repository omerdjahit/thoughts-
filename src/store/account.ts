"use client";

import { create } from "zustand";
import { backendEnabled } from "@/lib/supabase";

export interface Me {
  id: string;
  displayName: string;
}

/**
 * Who is signed in. Without the shared database ("local" mode) there are no
 * accounts: everything is kept on this device, as in the original prototype.
 */
interface AccountState {
  status: "local" | "loading" | "signed-out" | "signed-in";
  me: Me | null;
  /** the account sheet (sign in / create account / your account) */
  sheetOpen: boolean;
  /** why the sheet opened, e.g. "to post a thought" */
  sheetReason: string | null;
  /** came back from a "reset password" email: ask for a new password */
  recovering: boolean;
  openSheet: (reason?: string) => void;
  closeSheet: () => void;
}

export const useAccount = create<AccountState>()((set) => ({
  status: backendEnabled ? "loading" : "local",
  me: null,
  sheetOpen: false,
  sheetReason: null,
  recovering: false,
  openSheet: (reason) => set({ sheetOpen: true, sheetReason: reason ?? null }),
  closeSheet: () => set({ sheetOpen: false, sheetReason: null, recovering: false }),
}));

/**
 * Writing to the shared database needs an account. Returns true when the action
 * can go ahead; otherwise opens the sign-in sheet and returns false.
 */
export function requireAccount(reason: string): boolean {
  const { status, openSheet } = useAccount.getState();
  if (status === "local" || status === "signed-in") return true;
  openSheet(reason);
  return false;
}
