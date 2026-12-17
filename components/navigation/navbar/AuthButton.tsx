"use client";
import { useEffect, useMemo, useState } from "react";
import LogonButton from "./logon_button";
import ProfileButton from "./profile_button";
import createClient, { authConfigured } from "@/app/supabase/client";
import type { User } from "@supabase/supabase-js";

export default function AuthButton() {
  const [user, setUser] = useState<User | null>(null);
  const supabase = useMemo(() => (authConfigured ? createClient() : null), []);

  useEffect(() => {
    if (!supabase) return;
    // INITIAL_SESSION covers the initial render. Server-side guards verify identity.
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
    });
    return () => sub?.subscription?.unsubscribe?.();
  }, [supabase]);

  return user && supabase ? <ProfileButton user={user} /> : <LogonButton />;
}
