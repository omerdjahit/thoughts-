import { supabase } from "./supabase";

/** Display names: 2–24 characters; letters, numbers, spaces, dots, dashes and underscores. */
export function checkDisplayName(raw: string): string | null {
  const name = raw.trim();
  if (name.length < 2) return "Display names need at least 2 characters.";
  if (name.length > 24) return "Display names can be up to 24 characters.";
  if (!/^[A-Za-z0-9][A-Za-z0-9 _.-]*$/.test(name))
    return "Use letters, numbers, spaces, dots, dashes or underscores, starting with a letter or number.";
  return null;
}

export async function signUp(input: { email: string; password: string; displayName: string }) {
  const db = supabase();
  if (!db) throw new Error("Accounts aren't switched on yet.");
  const displayName = input.displayName.trim();
  const { data: free, error: checkError } = await db.rpc("display_name_available", { name: displayName });
  if (checkError) throw checkError;
  if (!free) throw new Error("That display name is taken. Please pick another.");
  const { data, error } = await db.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: { display_name: displayName, confirmed_adult: true },
      emailRedirectTo: `${window.location.origin}/explore`,
    },
  });
  if (error) throw error;
  // With email confirmation on, there is no session until the link is clicked.
  return { needsConfirmation: !data.session };
}

export async function signIn(email: string, password: string) {
  const db = supabase();
  if (!db) throw new Error("Accounts aren't switched on yet.");
  const { error } = await db.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

export async function signOut() {
  await supabase()?.auth.signOut();
}

export async function sendPasswordReset(email: string) {
  const db = supabase();
  if (!db) throw new Error("Accounts aren't switched on yet.");
  const { error } = await db.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/explore`,
  });
  if (error) throw error;
}

export async function setNewPassword(password: string) {
  const db = supabase();
  if (!db) throw new Error("Accounts aren't switched on yet.");
  const { error } = await db.auth.updateUser({ password });
  if (error) throw error;
}

export async function loadDisplayName(userId: string): Promise<string | null> {
  const db = supabase();
  if (!db) return null;
  const { data, error } = await db.from("profiles").select("display_name").eq("id", userId).maybeSingle();
  if (error) throw error;
  return (data?.display_name as string | undefined) ?? null;
}
