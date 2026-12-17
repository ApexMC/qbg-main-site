import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import createClient from "@/app/supabase/server";

export function isAuthConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * The signed-in user, verified with Supabase Auth (not just read from the cookie).
 * Memoized for the current request so pages and helpers can call it freely.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  if (!isAuthConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user;
});

/** Redirects to sign-in (returning to `returnTo` afterwards) when nobody is signed in. */
export async function requireUser(returnTo: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  return user;
}

export function getDisplayName(user: User) {
  return String(user.user_metadata?.full_name ?? "").trim() || user.email?.split("@")[0] || "Account";
}
