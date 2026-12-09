import { backendEnabled, supabase } from "./supabase";

/**
 * The landing-page waitlist with referrals. Stored in Supabase (free tier) by the two
 * functions in supabase/waitlist.sql; the browser can only join and look up its own place.
 * Until Supabase is switched on, a sign-up is kept on this device only so the page still works.
 */
export interface WaitlistSpot {
  code: string;
  position: number | null;
  referrals: number;
  total: number | null;
  /** false while Supabase is not switched on: the spot only lives on this device */
  shared: boolean;
}

/** Each friend who joins with your link moves you up this many places (matches waitlist_boost()). */
export const REFERRAL_BOOST = 5;

const SPOT_KEY = "thoughts-waitlist";
const REF_KEY = "thoughts-waitlist-ref";

export function savedSpot(): WaitlistSpot | null {
  try {
    const raw = localStorage.getItem(SPOT_KEY);
    return raw ? (JSON.parse(raw) as WaitlistSpot) : null;
  } catch {
    return null;
  }
}

function keep(spot: WaitlistSpot) {
  try {
    localStorage.setItem(SPOT_KEY, JSON.stringify(spot));
  } catch {
    /* private mode: fine, just not remembered */
  }
}

/** Remembers a ?ref=CODE from the address so it still counts if they join later. */
export function captureReferral(): string | null {
  try {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref && /^[A-Za-z0-9]{4,12}$/.test(ref)) localStorage.setItem(REF_KEY, ref.toUpperCase());
    return localStorage.getItem(REF_KEY);
  } catch {
    return null;
  }
}

export function referralLink(code: string): string {
  return `${window.location.origin}/?ref=${code}`;
}

type Row = { code: string; position: number; referrals: number; total: number };

function fromRow(row: Row): WaitlistSpot {
  return { code: row.code, position: row.position, referrals: row.referrals, total: row.total, shared: true };
}

function localCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
}

export const waitlistLive = backendEnabled;

export async function joinWaitlist(input: {
  email: string;
  community?: string;
  wantsBubble?: boolean;
}): Promise<WaitlistSpot> {
  const db = supabase();
  const ref = captureReferral();
  if (!db) {
    const spot: WaitlistSpot = { code: localCode(), position: null, referrals: 0, total: null, shared: false };
    keep(spot);
    return spot;
  }
  const { data, error } = await db.rpc("join_waitlist", {
    p_email: input.email.trim(),
    p_ref: ref,
    p_community: input.community?.trim() || null,
    p_wants_bubble: Boolean(input.wantsBubble),
    p_source: sourceTag(),
  });
  if (error) throw new Error(/check constraint/i.test(error.message) ? "That email doesn't look right." : "Couldn't join just now. Try again in a moment.");
  const row = (Array.isArray(data) ? data[0] : data) as Row | undefined;
  if (!row) throw new Error("Couldn't join just now. Try again in a moment.");
  const spot = fromRow(row);
  keep(spot);
  return spot;
}

/** Refreshes a saved spot (referrals may have moved it up since the last visit). */
export async function refreshSpot(spot: WaitlistSpot): Promise<WaitlistSpot> {
  const db = supabase();
  if (!db || !spot.shared) return spot;
  const { data, error } = await db.rpc("waitlist_status", { p_code: spot.code });
  const row = (Array.isArray(data) ? data[0] : data) as Row | undefined;
  if (error || !row) return spot;
  const next = fromRow(row);
  keep(next);
  return next;
}

/** Where the visitor came from (?utm_source=tiktok or ?src=...), so Omer can see which posts work. */
function sourceTag(): string | null {
  try {
    const q = new URLSearchParams(window.location.search);
    const src = q.get("utm_source") || q.get("src");
    if (src) return src.slice(0, 60);
    const ref = document.referrer ? new URL(document.referrer).hostname : "";
    return ref && ref !== window.location.hostname ? ref.slice(0, 60) : null;
  } catch {
    return null;
  }
}
