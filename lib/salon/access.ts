import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import createServerClient from "@/app/supabase/server";
import { requireUser } from "@/lib/auth";
import { getBusinessDashboardContext } from "@/lib/business-dashboard";

export const ROSTER_PATH = "/account/dashboard/salon";
export const PORTAL_PATH = "/account/salon";

export type SalonAccount = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  role: "stylist" | "booth_renter";
  location_id: string | null;
  renter_id: string | null;
  status: "pending" | "active" | "archived";
  delivery: "sending" | "sent" | "failed" | null;
  setup_expires_at: string | null;
};

const fields = "id,first_name,last_name,email,phone,role,location_id,renter_id,status,delivery,setup_expires_at";

export function salonService() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Salon service is unavailable.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export function managesSalon(role: string) {
  return role === "owner" || role === "admin";
}

export async function requireSalonManager() {
  const context = await getBusinessDashboardContext(ROSTER_PATH);
  if (!managesSalon(context.membership.role)) notFound();
  return context;
}

export async function getSalonRoster() {
  const { supabase, membership, organizationId } = await requireSalonManager();
  const [accounts, locations] = await Promise.all([
    supabase.from("salon_accounts").select(fields).eq("organization_id", organizationId)
      .order("created_at", { ascending: false }).returns<SalonAccount[]>(),
    // Admins can choose a salon without access to the owner's financial reports.
    salonService().from("business_locations").select("id,name")
      .eq("organization_id", organizationId).eq("kind", "salon").order("name")
      .returns<{ id: string; name: string }[]>(),
  ]);
  if (accounts.error || locations.error) throw new Error("Unable to load the salon roster.", { cause: accounts.error ?? locations.error });
  return { accounts: accounts.data, locations: locations.data, owner: membership.role === "owner" };
}

/** Memoized for the current request, so a layout and its page share one lookup. */
export const mySalonAccount = cache(async (userId: string) => {
  const organizationId = process.env.QBG_ORGANIZATION_ID?.trim();
  if (!organizationId) return null;
  const client = await createServerClient();
  const { data, error } = await client.from("salon_accounts").select(fields)
    .eq("organization_id", organizationId).eq("user_id", userId)
    .eq("status", "active").maybeSingle<SalonAccount>();
  if (error) throw new Error("Salon access is unavailable.", { cause: error });
  return data;
});

export async function requireSalonAccount() {
  const user = await requireUser(PORTAL_PATH);
  const account = await mySalonAccount(user.id);
  if (!account) notFound();
  return { user, account };
}
