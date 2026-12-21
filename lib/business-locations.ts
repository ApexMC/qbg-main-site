import "server-only";
import { notFound } from "next/navigation";
import { BUSINESS_DASHBOARD_PATH, getBusinessDashboardContext } from "@/lib/business-dashboard";
import {
  CONTRACT_BUCKET,
  isDashboardId,
  type BoothRenter,
  type BusinessLocation,
  type RentalContract,
  type RentCharge,
  type RentPayment,
} from "@/lib/booth-rentals";

const LOCATION_FIELDS =
  "id, name, kind, address, active_renters, outstanding_cents, overdue_cents, received_cents, contracts_ending";
const RENTER_FIELDS =
  "id, name, booth, email, phone, status, notes, outstanding_cents, overdue_cents";

export const locationPath = (id: string) => `${BUSINESS_DASHBOARD_PATH}/locations/${id}`;
export const renterPath = (locationId: string, renterId: string) =>
  `${locationPath(locationId)}/renters/${renterId}`;

export async function requireLocationOwner(returnTo?: string) {
  const context = await getBusinessDashboardContext(returnTo);
  if (context.membership.role !== "owner") notFound();
  return context;
}

type DashboardContext = Awaited<ReturnType<typeof requireLocationOwner>>;

export async function requireBusinessLocation(locationId: string, returnTo = locationPath(locationId)) {
  const context = await requireLocationOwner(returnTo);
  if (!isDashboardId(locationId)) notFound();

  const { data: location, error } = await context.supabase
    .from("business_location_overview")
    .select(LOCATION_FIELDS)
    .eq("organization_id", context.organizationId)
    .eq("id", locationId)
    .maybeSingle<BusinessLocation>();
  if (error) throw new Error("Unable to load this location.", { cause: error });
  if (!location) notFound();
  return { ...context, location };
}

export async function requireSalonLocation(locationId: string, returnTo?: string) {
  const context = await requireBusinessLocation(locationId, returnTo);
  if (context.location.kind !== "salon") notFound();
  return context;
}

export async function requireBoothRenter(locationId: string, renterId: string) {
  const context = await requireSalonLocation(locationId, renterPath(locationId, renterId));
  if (!isDashboardId(renterId)) notFound();

  const { data: renter, error } = await context.supabase
    .from("booth_renter_balances")
    .select(RENTER_FIELDS)
    .eq("organization_id", context.organizationId)
    .eq("location_id", context.location.id)
    .eq("id", renterId)
    .maybeSingle<BoothRenter>();
  if (error) throw new Error("Unable to load this booth renter.", { cause: error });
  if (!renter) notFound();
  return { ...context, renter };
}

const READ_BATCH_SIZE = 200;

async function readRows<T>(
  load: (offset: number, limit: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  message: string,
): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += READ_BATCH_SIZE) {
    const { data, error } = await load(offset, READ_BATCH_SIZE);
    if (error || !data) throw new Error(message, { cause: error });
    rows.push(...data);
    if (data.length < READ_BATCH_SIZE) return rows;
  }
}

export function getBusinessLocations({ supabase, organizationId }: DashboardContext) {
  return readRows(
    (offset, limit) =>
      supabase
        .from("business_location_overview")
        .select(LOCATION_FIELDS)
        .eq("organization_id", organizationId)
        .order("name")
        .order("id")
        .range(offset, offset + limit - 1)
        .returns<BusinessLocation[]>(),
    "Unable to load business locations.",
  );
}

export function getBoothRenters({ supabase, organizationId, location }: Awaited<ReturnType<typeof requireBusinessLocation>>) {
  return readRows(
    (offset, limit) =>
      supabase
        .from("booth_renter_balances")
        .select(RENTER_FIELDS)
        .eq("organization_id", organizationId)
        .eq("location_id", location.id)
        .order("status")
        .order("name")
        .order("id")
        .range(offset, offset + limit - 1)
        .returns<BoothRenter[]>(),
    "Unable to load booth renters.",
  );
}

export async function getRenterRecords({ supabase, organizationId, location, renter }: Awaited<ReturnType<typeof requireBoothRenter>>) {
  const renterRecords = (table: string, columns: string, dateField: string) =>
    supabase.from(table).select(columns)
      .eq("organization_id", organizationId)
      .eq("location_id", location.id)
      .eq("renter_id", renter.id)
      .order(dateField, { ascending: false })
      .order("id");

  const [charges, payments, contracts] = await Promise.all([
    readRows(
      (offset, limit) =>
        renterRecords("booth_rent_charges", "id, due_on, amount_cents, paid_cents, memo, voided_at", "due_on")
          .range(offset, offset + limit - 1)
          .returns<RentCharge[]>(),
      "Unable to load rent charges.",
    ),
    readRows(
      (offset, limit) =>
        renterRecords("booth_rent_payments", "id, charge_id, paid_on, amount_cents, method, reference, stripe_invoice_id, voided_at", "paid_on")
          .range(offset, offset + limit - 1)
          .returns<RentPayment[]>(),
      "Unable to load rent payments.",
    ),
    readRows(
      (offset, limit) =>
        renterRecords("booth_rental_contracts", "id, title, status, starts_on, ends_on, signed_on, amount_cents, cadence, notes", "starts_on")
          .range(offset, offset + limit - 1)
          .returns<RentalContract[]>(),
      "Unable to load rental contracts.",
    ),
  ]);

  const pdfs = contracts.length
    ? await readRows(
        (offset, limit) =>
          supabase.storage.from(CONTRACT_BUCKET).list(renter.id, { offset, limit, sortBy: { column: "name", order: "asc" } }),
        "Unable to load contract attachments.",
      )
    : [];

  return { charges, payments, contracts, attachedPdfs: new Set(pdfs.map(({ name }) => name)) };
}
