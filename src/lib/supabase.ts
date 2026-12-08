import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * The shared database (Supabase, free tier). Only switched on when both public
 * settings are present; without them the app keeps everything on the device,
 * exactly as before. Both values are safe to ship to the browser: every table is
 * protected by row-level security rules in supabase/setup.sql.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const backendEnabled = Boolean(url && key);

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient | null {
  if (!backendEnabled || typeof window === "undefined") return null;
  client ??= createClient(url!, key!, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "thoughts-auth" },
  });
  return client;
}
