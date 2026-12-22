export const RENTER_STATUSES = ["active", "inactive"] as const;
export const CONTRACT_STATUSES = ["draft", "sent", "signed", "ended"] as const;
export const RENT_CADENCES = ["weekly", "biweekly", "monthly"] as const;
/** The Stripe billing interval for each contract schedule. */
export const RENT_SCHEDULES = {
  weekly: { interval: "week", interval_count: 1, label: "every week" },
  biweekly: { interval: "week", interval_count: 2, label: "every 2 weeks" },
  monthly: { interval: "month", interval_count: 1, label: "every month" },
} as const satisfies Record<(typeof RENT_CADENCES)[number], object>;
export const LOCATION_KINDS = ["salon", "other"] as const;
export const CONTRACT_BUCKET = "booth-contracts";
export const CONTRACT_PDF_LIMIT = 5 * 1024 * 1024;

export const QBG_SALON = {
  name: "QBG Salon",
  kind: "salon",
  address: "1730 N Burkhardt Rd. Suite A, Evansville, IN 47715",
} as const;

export type RentTotals = {
  active_renters: number;
  outstanding_cents: number;
  overdue_cents: number;
  received_cents: number;
  /** The part of `received_cents` that was paid in cash. */
  received_cash_cents: number;
  contracts_ending: number;
};

export type BusinessLocation = RentTotals & {
  id: string;
  name: string;
  kind: (typeof LOCATION_KINDS)[number];
  address: string | null;
};

export type BoothRenter = {
  id: string;
  name: string;
  booth: string | null;
  email: string | null;
  phone: string | null;
  status: (typeof RENTER_STATUSES)[number];
  notes: string | null;
  outstanding_cents: number;
  overdue_cents: number;
};

/** A rent invoice copied from Stripe by the webhook. */
export type RentInvoice = {
  id: string;
  due_on: string;
  amount_cents: number;
  status: "open" | "paid" | "uncollectible" | "void";
  paid_on: string | null;
  paid_with: "card" | "cash" | null;
};

export type RentalContract = {
  id: string;
  title: string;
  status: (typeof CONTRACT_STATUSES)[number];
  starts_on: string;
  ends_on: string | null;
  signed_on: string | null;
  /** The name the renter typed in the salon portal. Null for a contract signed on paper. */
  signed_name: string | null;
  amount_cents: number;
  cadence: (typeof RENT_CADENCES)[number];
  notes: string | null;
};

export function summarizeLocationRent(locations: readonly RentTotals[]): RentTotals {
  return locations.reduce(
    (total, location) => ({
      active_renters: total.active_renters + location.active_renters,
      outstanding_cents: total.outstanding_cents + location.outstanding_cents,
      overdue_cents: total.overdue_cents + location.overdue_cents,
      received_cents: total.received_cents + location.received_cents,
      received_cash_cents: total.received_cash_cents + location.received_cash_cents,
      contracts_ending: total.contracts_ending + location.contracts_ending,
    }),
    { active_renters: 0, outstanding_cents: 0, overdue_cents: 0, received_cents: 0, received_cash_cents: 0, contracts_ending: 0 },
  );
}

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const displayDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const centralDate = new Intl.DateTimeFormat("en-CA", { dateStyle: "short", timeZone: "America/Chicago" });

export function formatRent(cents: number) {
  return money.format(cents / 100);
}

export function formatRentalDate(date: string) {
  return displayDate.format(new Date(date + "T00:00:00Z"));
}

export function salonToday() {
  return centralDate.format(new Date());
}

export function invoiceStatus({ status, due_on }: RentInvoice, today: string) {
  if (status === "paid") return "Paid";
  if (status === "void") return "Voided";
  if (status === "uncollectible") return "Written off";
  return due_on < today ? "Overdue" : "Unpaid";
}

export function parseRentAmount(value: string) {
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(value)) return null;
  const [dollars, fraction = ""] = value.split(".");
  const cents = Number(dollars) * 100 + Number(fraction.padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

export function isRentalDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function isDashboardId(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
