"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BUSINESS_DASHBOARD_PATH } from "@/lib/business-dashboard";
import {
  locationPath,
  renterPath,
  requireBoothRenter,
  requireBusinessLocation,
  requireLocationOwner,
  requireSalonLocation,
} from "@/lib/business-locations";
import {
  CONTRACT_STATUSES,
  isDashboardId,
  isRentalDate,
  LOCATION_KINDS,
  parseRentAmount,
  PAYMENT_METHODS,
  QBG_SALON,
  RENT_CADENCES,
  RENTER_STATUSES,
  salonToday,
} from "@/lib/booth-rentals";

export type FormResult = { error?: string; success?: string };

class ValidationError extends Error {}

function field(form: FormData, name: string, limit: number, label: string, required = false) {
  const value = form.get(name);
  const text = typeof value === "string" ? value.trim() : "";
  if (required && !text) throw new ValidationError(`Enter ${label}.`);
  if (text.length > limit) throw new ValidationError(`Use ${limit} characters or fewer for ${label}.`);
  return text;
}

function choice<T extends string>(form: FormData, name: string, options: readonly T[], label: string) {
  const value = options.find((option) => option === form.get(name));
  if (!value) throw new ValidationError(`Choose ${label}.`);
  return value;
}

function date(form: FormData, name: string, label: string, required: true): string;
function date(form: FormData, name: string, label: string, required?: false): string | null;
function date(form: FormData, name: string, label: string, required = false) {
  const value = field(form, name, 10, label, required);
  if (value && !isRentalDate(value)) throw new ValidationError(`Enter a valid ${label}.`);
  return value || null;
}

function amount(form: FormData) {
  const value = parseRentAmount(field(form, "amount", 9, "an amount in USD", true));
  if (value === null) throw new ValidationError("Enter a positive USD amount with up to two decimal places.");
  return value;
}

function renterFields(form: FormData) {
  const email = field(form, "email", 254, "the email address");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError("Enter a valid email address.");
  }

  return {
    name: field(form, "name", 120, "the renter’s name", true),
    booth: field(form, "booth", 60, "the booth or station"),
    email: email || null,
    phone: field(form, "phone", 40, "the phone number"),
    status: choice(form, "status", RENTER_STATUSES, "a renter status"),
    notes: field(form, "notes", 2000, "the notes"),
  };
}

function chargeFields(form: FormData) {
  return {
    due_on: date(form, "due_on", "due date", true),
    amount_cents: amount(form),
    memo: field(form, "memo", 500, "the description"),
  };
}

function contractFields(form: FormData) {
  const starts_on = date(form, "starts_on", "start date", true);
  const ends_on = date(form, "ends_on", "end date");
  const signed_on = date(form, "signed_on", "signature date");
  const status = choice(form, "status", CONTRACT_STATUSES, "a contract status");

  if (ends_on && ends_on < starts_on) throw new ValidationError("The end date must be on or after the start date.");
  if (status === "signed" && !signed_on) throw new ValidationError("Enter the date the contract was signed.");
  if (signed_on && signed_on > salonToday()) throw new ValidationError("The signature date must be today or earlier.");

  return {
    title: field(form, "title", 120, "the contract title", true),
    status,
    starts_on,
    ends_on,
    signed_on,
    amount_cents: amount(form),
    cadence: choice(form, "cadence", RENT_CADENCES, "a rent schedule"),
    notes: field(form, "notes", 2000, "the notes"),
  };
}

function refreshDashboards(locationId: string, renterId?: string) {
  revalidatePath(BUSINESS_DASHBOARD_PATH);
  revalidatePath(locationPath(locationId));
  if (renterId) revalidatePath(renterPath(locationId, renterId));
}

function saveError(error: unknown, message: string) {
  if (error instanceof ValidationError) return { error: error.message };
  console.error(message, error);
  return { error: message };
}

function requireChanged(data: { id: string } | null) {
  if (!data) throw new ValidationError("This record has changed. Reload the page and try again.");
}

export async function addLocation(preset: boolean, _: FormResult, form: FormData): Promise<FormResult> {
  const { supabase, organizationId } = await requireLocationOwner();
  let locationId: string;
  try {
    const fields = preset ? QBG_SALON : {
      name: field(form, "name", 120, "the location name", true),
      kind: choice(form, "kind", LOCATION_KINDS, "a location type"),
      address: field(form, "address", 240, "the address"),
    };
    const { data, error } = await supabase.from("business_locations")
      .insert({ organization_id: organizationId, ...fields })
      .select("id").single();
    if (error?.code === "23505") return { error: "That location already exists. Reload to see your Locations list." };
    if (error) throw error;
    locationId = data.id;
  } catch (error) {
    return saveError(error, "Couldn’t add the location. Try again.");
  }
  refreshDashboards(locationId);
  redirect(locationPath(locationId));
}

export async function editLocation(locationId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const { supabase, organizationId, location } = await requireBusinessLocation(locationId);
  try {
    const { data, error } = await supabase.from("business_locations")
      .update({ name: field(form, "name", 120, "the location name", true), address: field(form, "address", 240, "the address") })
      .eq("organization_id", organizationId).eq("id", location.id).select("id").maybeSingle();
    if (error?.code === "23505") return { error: "A location with that name already exists." };
    if (error) throw error;
    requireChanged(data);
  } catch (error) {
    return saveError(error, "Couldn’t save the location. Try again.");
  }
  refreshDashboards(location.id);
  return { success: "Location updated." };
}

export async function addRenter(locationId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const { supabase, organizationId, location } = await requireSalonLocation(locationId);
  let renterId: string;
  try {
    const { data, error } = await supabase.from("booth_renters")
      .insert({ organization_id: organizationId, location_id: location.id, ...renterFields(form) })
      .select("id").single();
    if (error) throw error;
    renterId = data.id;
  } catch (error) {
    return saveError(error, "Couldn’t add the renter. Try again.");
  }
  refreshDashboards(location.id, renterId);
  redirect(renterPath(location.id, renterId));
}

export async function editRenter(locationId: string, renterId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const { supabase, organizationId, location, renter } = await requireBoothRenter(locationId, renterId);
  try {
    const { data, error } = await supabase.from("booth_renters").update(renterFields(form))
      .eq("organization_id", organizationId).eq("location_id", location.id).eq("id", renter.id)
      .select("id").maybeSingle();
    if (error) throw error;
    requireChanged(data);
  } catch (error) {
    return saveError(error, "Couldn’t save the renter. Try again.");
  }
  refreshDashboards(location.id, renter.id);
  return { success: "Renter updated." };
}

export async function saveCharge(
  locationId: string, renterId: string, chargeId: string | null, _: FormResult, form: FormData,
): Promise<FormResult> {
  const { supabase, organizationId, location, renter } = await requireBoothRenter(locationId, renterId);
  try {
    if (chargeId && !isDashboardId(chargeId)) throw new ValidationError("Choose a valid rent charge.");
    const fields = chargeFields(form);
    const table = supabase.from("booth_rent_charges");
    const scope = { organization_id: organizationId, location_id: location.id, renter_id: renter.id };
    const query = chargeId
      ? table.update(fields).match({ ...scope, id: chargeId }).is("voided_at", null)
      : table.insert({ ...scope, ...fields });
    const { data, error } = await query.select("id").maybeSingle();

    if (error?.code === "23505") return { error: "This renter already has a charge with that due date." };
    if (error?.code === "23514") return { error: "The charge amount must cover the payments already recorded." };
    if (error) throw error;
    requireChanged(data);
  } catch (error) {
    return saveError(error, "Couldn’t save the rent charge. Try again.");
  }
  refreshDashboards(location.id, renter.id);
  return { success: chargeId ? "Rent charge updated." : "Rent charge added." };
}

export async function recordPayment(
  locationId: string, renterId: string, chargeId: string, _: FormResult, form: FormData,
): Promise<FormResult> {
  const { supabase, organizationId, location, renter } = await requireBoothRenter(locationId, renterId);
  try {
    const receiptId = form.get("receipt_id");
    if (!isDashboardId(chargeId) || typeof receiptId !== "string" || !isDashboardId(receiptId)) {
      throw new ValidationError("Reload the page before recording this payment.");
    }
    const paid_on = date(form, "paid_on", "payment date", true);
    if (paid_on > salonToday()) throw new ValidationError("The payment date must be today or earlier.");

    const payment = {
      id: receiptId,
      organization_id: organizationId,
      location_id: location.id,
      renter_id: renter.id,
      charge_id: chargeId,
      paid_on,
      amount_cents: amount(form),
      method: choice(form, "method", PAYMENT_METHODS, "a payment method"),
      reference: field(form, "reference", 160, "the payment reference"),
    };
    const { error } = await supabase.from("booth_rent_payments").insert(payment);
    if (error?.code === "23505") {
      const { data: existing, error: lookupError } = await supabase.from("booth_rent_payments").select("id")
        .match(payment).is("voided_at", null).maybeSingle();
      if (lookupError) throw lookupError;
      if (!existing) return { error: "This receipt ID has already been used. Reload the page to check the payment history." };
    } else if (error?.code === "23514" || error?.code === "23503") {
      return { error: "The payment exceeds the remaining balance or the charge is unavailable." };
    } else if (error) {
      throw error;
    }
  } catch (error) {
    return saveError(error, "Couldn’t record the payment. Try again.");
  }
  refreshDashboards(location.id, renter.id);
  return { success: "Payment recorded." };
}

export async function voidRentEntry(
  locationId: string, renterId: string, entry: "charge" | "payment", entryId: string,
): Promise<FormResult> {
  const { supabase, organizationId, location, renter } = await requireBoothRenter(locationId, renterId);
  const table = entry === "charge" ? "booth_rent_charges" : "booth_rent_payments";
  if (!isDashboardId(entryId)) return { error: "Choose a valid rent entry." };
  const { data, error } = await supabase.from(table).update({ voided_at: new Date().toISOString() })
    .match({ organization_id: organizationId, location_id: location.id, renter_id: renter.id, id: entryId })
    .is("voided_at", null).select("id").maybeSingle();
  if (error?.code === "23514") return { error: "Void the payments on this charge first." };
  if (error) return saveError(error, "Couldn’t void the rent entry. Try again.");
  if (!data) return { error: "This entry has changed. Reload the page to check its status." };

  refreshDashboards(location.id, renter.id);
  return { success: entry === "charge" ? "Rent charge voided." : "Payment voided." };
}

export async function saveContract(
  locationId: string, renterId: string, contractId: string | null, _: FormResult, form: FormData,
): Promise<FormResult> {
  const { supabase, organizationId, location, renter } = await requireBoothRenter(locationId, renterId);
  try {
    if (contractId && !isDashboardId(contractId)) throw new ValidationError("Choose a valid contract.");
    const fields = contractFields(form);
    const table = supabase.from("booth_rental_contracts");
    const scope = { organization_id: organizationId, location_id: location.id, renter_id: renter.id };
    const query = contractId
      ? table.update(fields).match({ ...scope, id: contractId })
      : table.insert({ ...scope, ...fields });
    const { data, error } = await query.select("id").maybeSingle();
    if (error) throw error;
    requireChanged(data);
  } catch (error) {
    return saveError(error, "Couldn’t save the contract. Try again.");
  }
  refreshDashboards(location.id, renter.id);
  return { success: contractId ? "Contract updated." : "Contract added. You can attach a PDF below." };
}
