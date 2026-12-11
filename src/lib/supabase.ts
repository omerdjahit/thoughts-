import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * The shared database (Supabase, free tier). Only switched on when both public
 * settings are present; without them the app keeps everything on the device,
 * exactly as before. Both values are safe to ship to the browser: every table is
 * protected by row-level security rules in supabase/setup.sql.
 */

/** Strips spaces and stray quotes that easily sneak in when pasting a setting. */
const clean = (v: string | undefined) => v?.trim().replace(/^["']+|["']+$/g, "").trim() || undefined;

/**
 * Accepts the project URL in the shapes people tend to paste (no https://, a trailing
 * /rest/v1, the bare project ref, or the dashboard link) and returns the plain
 * https://<ref>.supabase.co address. Returns undefined if it can't be read, so a bad
 * value switches the shared database off instead of crashing the app.
 */
export function normaliseUrl(raw: string | undefined): string | undefined {
  const v = clean(raw);
  if (!v) return undefined;
  if (/^[a-z0-9]{15,40}$/i.test(v)) return `https://${v.toLowerCase()}.supabase.co`;
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    const ref = u.hostname.endsWith("supabase.com") && u.pathname.match(/\/project\/([a-z0-9]+)/i)?.[1];
    if (ref) return `https://${ref.toLowerCase()}.supabase.co`;
    if (!u.hostname.includes(".") && u.hostname !== "localhost") return undefined;
    return u.origin;
  } catch {
    return undefined;
  }
}

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const url = normaliseUrl(rawUrl);
const key = clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) || clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export const backendEnabled = Boolean(url && key);

if (rawUrl && !url && typeof window !== "undefined") {
  console.error("NEXT_PUBLIC_SUPABASE_URL isn't a valid address (expected https://<ref>.supabase.co); shared database is off.");
}

let client: SupabaseClient | null = null;
let failed = false;

export function supabase(): SupabaseClient | null {
  if (!backendEnabled || failed || typeof window === "undefined") return null;
  if (!client) {
    try {
      client = createClient(url!, key!, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: "thoughts-auth" },
      });
    } catch (e) {
      // Never take the whole app down over a bad setting: carry on with on-device data.
      failed = true;
      console.error("Supabase is misconfigured; shared database is off.", e);
      return null;
    }
  }
  return client;
}
