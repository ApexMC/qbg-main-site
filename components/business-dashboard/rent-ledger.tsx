import { randomUUID } from "node:crypto";
import { recordPayment, saveCharge, voidRentEntry } from "@/app/account/dashboard/locations/actions";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection, RecordStatus } from "@/components/business-dashboard/dashboard-ui";
import { ChargeFields, Editor, PaymentFields } from "@/components/business-dashboard/record-fields";
import { chargeStatus, formatRent, formatRentalDate, type RentCharge, type RentPayment } from "@/lib/booth-rentals";
import { formatRole } from "@/lib/organizations";

export function RentLedger({
  locationId, renterId, charges, payments, today,
}: { locationId: string; renterId: string; charges: RentCharge[]; payments: RentPayment[]; today: string }) {
  const paymentsByCharge = new Map<string, RentPayment[]>();
  for (const payment of payments) {
    const receipts = paymentsByCharge.get(payment.charge_id) ?? [];
    receipts.push(payment);
    paymentsByCharge.set(payment.charge_id, receipts);
  }

  return (
    <DashboardSection id="rent" title="Rent ledger" description="Paid Stripe invoices appear here automatically. Record other payments against their due dates.">
      <Editor label="Add a rent charge">
        <ActionForm action={saveCharge.bind(null, locationId, renterId, null)} submitLabel="Add charge" resetOnSuccess>
          <ChargeFields today={today} />
        </ActionForm>
      </Editor>
      {charges.length ? (
        <ul className="mt-4 space-y-3">
          {charges.map((charge) => {
            const status = chargeStatus(charge, today);
            const balance = charge.voided_at ? 0 : charge.amount_cents - charge.paid_cents;
            const receipts = paymentsByCharge.get(charge.id) ?? [];
            return (
              <li key={charge.id} className="space-y-4 rounded-xl border border-border px-3.5 py-4 sm:px-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold">Due {formatRentalDate(charge.due_on)}</h3>
                    {charge.memo && <p className="mt-1 wrap-anywhere text-sm text-muted-foreground">{charge.memo}</p>}
                  </div>
                  <RecordStatus status={status} />
                </div>
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  {[
                    { label: "Charged", cents: charge.amount_cents },
                    { label: "Applied", cents: charge.paid_cents },
                    { label: "Balance", cents: balance },
                  ].map(({ label, cents }) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="mt-1 wrap-anywhere font-semibold tabular-nums">{formatRent(cents)}</dd>
                    </div>
                  ))}
                </dl>
                {receipts.length > 0 && (
                  <div className="border-t border-border pt-3">
                    <h4 className="text-xs font-semibold text-muted-foreground">Payment history</h4>
                    <ul className="mt-1 divide-y divide-border">
                      {receipts.map((payment) => (
                        <li key={payment.id} className="py-2.5">
                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <span className="font-semibold tabular-nums">{formatRent(payment.amount_cents)}</span>
                            <span className="text-muted-foreground">{formatRentalDate(payment.paid_on)} · {formatRole(payment.method)}</span>
                            {payment.reference && <span className="wrap-anywhere text-muted-foreground">{payment.reference}</span>}
                            {payment.voided_at && <RecordStatus status="Voided" />}
                          </div>
                          {!payment.voided_at && !payment.stripe_invoice_id && (
                            <details className="mt-1.5 text-sm">
                              <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">Void payment</summary>
                              <div className="mt-2">
                                <ActionForm action={voidRentEntry.bind(null, locationId, renterId, "payment", payment.id)}
                                  submitLabel="Confirm void payment" variant="destructive">
                                  <p className="text-muted-foreground">The payment stays in the history and the rent balance increases by {formatRent(payment.amount_cents)}.</p>
                                </ActionForm>
                              </div>
                            </details>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {!charge.voided_at && (
                  <div className="space-y-2">
                    {balance > 0 && (
                      <Editor label="Record a payment">
                        <ActionForm action={recordPayment.bind(null, locationId, renterId, charge.id)} submitLabel="Record payment" resetOnSuccess>
                          <PaymentFields charge={charge} today={today} receiptId={randomUUID()} />
                        </ActionForm>
                      </Editor>
                    )}
                    <Editor label="Edit rent charge">
                      <ActionForm action={saveCharge.bind(null, locationId, renterId, charge.id)} submitLabel="Save charge">
                        <ChargeFields charge={charge} today={today} />
                      </ActionForm>
                    </Editor>
                    {charge.paid_cents === 0 && (
                      <details className="px-1 pt-1">
                        <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">Void charge</summary>
                        <div className="mt-2">
                          <ActionForm action={voidRentEntry.bind(null, locationId, renterId, "charge", charge.id)}
                            submitLabel="Confirm void charge" variant="destructive">
                            <p className="text-muted-foreground">The charge stays in the history and its balance is removed.</p>
                          </ActionForm>
                        </div>
                      </details>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-4 text-sm text-muted-foreground">No charges have been added for this renter.</p>}
    </DashboardSection>
  );
}
