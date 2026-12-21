"use server";

import { notFound, redirect } from "next/navigation";
import { requireSalonAccount } from "@/lib/salon/access";
import { rentBillingUrl } from "@/lib/salon/rent";
import type { FormResult } from "../dashboard/locations/actions";

export async function openRentBilling(action: "checkout" | "manage"): Promise<FormResult> {
  const { account, user } = await requireSalonAccount();
  if (account.role !== "booth_renter" || (action !== "checkout" && action !== "manage")) notFound();
  let url: string;
  try {
    url = await rentBillingUrl(user.id, action);
  } catch {
    return { error: "Couldn’t open Stripe. Refresh this page to check your subscription and try again." };
  }
  redirect(url);
}
