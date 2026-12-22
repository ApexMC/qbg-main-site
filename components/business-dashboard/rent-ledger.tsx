import { DashboardSection, RecordStatus } from "@/components/business-dashboard/dashboard-ui";
import { formatRent, formatRentalDate, invoiceStatus, type RentInvoice } from "@/lib/booth-rentals";

export function RentLedger({ invoices, subscription, today }: { invoices: RentInvoice[]; subscription: string; today: string }) {
  return (
    <DashboardSection id="rent" title="Rent payments" description="Stripe charges the renter on their signed contract’s schedule. Payments appear here automatically.">
      <p className="text-sm">Automatic payments: <strong>{subscription}</strong></p>
      {invoices.length ? (
        <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
          {invoices.map((invoice) => (
            <li key={invoice.id} className="flex flex-wrap items-start justify-between gap-3 px-3.5 py-4 sm:px-5">
              <div className="min-w-0">
                <h3 className="text-base font-semibold tabular-nums">{formatRent(invoice.amount_cents)}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Due {formatRentalDate(invoice.due_on)}{invoice.paid_on && ` · Paid ${formatRentalDate(invoice.paid_on)}`}
                </p>
              </div>
              <RecordStatus status={invoiceStatus(invoice, today)} />
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 text-sm text-muted-foreground">No rent has been charged yet.</p>}
    </DashboardSection>
  );
}
