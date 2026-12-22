import { ReceiptText } from "lucide-react";
import { collectRentInCash, recordCashPayment } from "@/app/account/dashboard/locations/actions";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection, EmptyState, RecordStatus } from "@/components/business-dashboard/dashboard-ui";
import { CashPaymentFields, Editor } from "@/components/business-dashboard/record-fields";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRent, formatRentalDate, invoiceStatus, type RentInvoice } from "@/lib/booth-rentals";
import { formatRole } from "@/lib/utils";

const section = {
  id: "rent", title: "Rent payments",
  description: "Rent is invoiced on the signed contract’s schedule. Card payments appear here automatically. Record cash when you receive it.",
};
const list = "divide-y divide-border rounded-xl border border-border";
const row = "space-y-3 px-3.5 py-4 sm:px-5";
/** About three months of weekly rent. Older settled rent stays one click away. */
const RECENT = 12;

export function RentLedger({ locationId, renterId, invoices, collection, billable, today }: {
  locationId: string;
  renterId: string;
  invoices: RentInvoice[];
  /** Null before payments are set up. Undefined when Stripe could not be reached. */
  collection: { status: string; cash: boolean } | null | undefined;
  /** Whether a signed contract is in effect today. */
  billable: boolean;
  today: string;
}) {
  // Unpaid rent always stays in view, however old it is.
  const isRecent = (invoice: RentInvoice, index: number) => index < RECENT || invoice.status === "open";
  const recent = invoices.filter(isRecent);
  const older = invoices.filter((invoice, index) => !isRecent(invoice, index));

  function renderInvoice(invoice: RentInvoice) {
    return (
      <li key={invoice.id} className={row}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold tabular-nums">{formatRent(invoice.amount_cents)}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Due {formatRentalDate(invoice.due_on)}
              {invoice.paid_on && ` · Paid ${formatRentalDate(invoice.paid_on)}${invoice.paid_with === "cash" ? " in cash" : ""}`}
            </p>
          </div>
          <RecordStatus status={invoiceStatus(invoice, today)} />
        </div>
        {invoice.status === "open" && (
          <Editor label="Record cash payment">
            <ActionForm action={recordCashPayment.bind(null, locationId, renterId, invoice.id, invoice.amount_cents)} submitLabel="Record payment">
              <CashPaymentFields amount={formatRent(invoice.amount_cents)} today={today} />
            </ActionForm>
          </Editor>
        )}
      </li>
    );
  }

  return (
    <DashboardSection {...section}>
      <div className="space-y-4">
        <p className="text-sm">
          {collection?.cash
            ? <>Collected in: <strong>Cash</strong></>
            : <>Automatic payments: <strong>{collection ? formatRole(collection.status) : collection === null ? "Not set up" : "Status unavailable"}</strong></>}
        </p>
        {billable && collection !== undefined && !collection?.cash && (
          <Editor label="Collect rent in cash">
            <ActionForm action={collectRentInCash.bind(null, locationId, renterId)} submitLabel="Collect rent in cash">
              <p className="text-sm text-muted-foreground">
                {collection
                  ? "The renter’s card stops being charged, including for rent that is still unpaid. Billing dates stay the same."
                  : "The first rent is due today, and today sets the billing dates. The renter no longer needs to add a card."}
                {" "}Rent keeps appearing here on schedule, and you record each payment. The renter can switch to card payments in their portal.
              </p>
            </ActionForm>
          </Editor>
        )}
        {invoices.length ? (
          <>
            <ul className={list}>{recent.map(renderInvoice)}</ul>
            {older.length > 0 && (
              <Editor label={`Older payments (${older.length})`}>
                <ul className={list}>{older.map(renderInvoice)}</ul>
              </Editor>
            )}
          </>
        ) : (
          <EmptyState Icon={ReceiptText} title="No rent yet">
            {billable
              ? "Rent appears here once the renter adds a card, or once you choose to collect it in cash."
              : "Rent appears here once a signed contract starts. Add one under Rental contracts."}
          </EmptyState>
        )}
      </div>
    </DashboardSection>
  );
}

export function RentLedgerSkeleton() {
  return (
    <DashboardSection {...section}>
      <div className="space-y-4">
        <p className="text-sm">Automatic payments: <Skeleton className="w-14" /></p>
        <ul className={list}>
          {[1, 2, 3].map((placeholder) => (
            <li key={placeholder} className={row}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-base"><Skeleton className="w-20" /></p>
                  <p className="mt-1 text-sm"><Skeleton className="w-52" /></p>
                </div>
                <Skeleton className="h-6.5 w-14 rounded-full" />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </DashboardSection>
  );
}
