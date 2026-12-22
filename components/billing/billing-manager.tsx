import { Download, ReceiptText } from "lucide-react";
import { changePlanCancellation } from "@/app/account/billing/actions";
import { PayInvoice } from "@/components/billing/pay-invoice";
import { PaymentMethodForm } from "@/components/billing/payment-method-form";
import { ProfileForm } from "@/components/billing/profile-form";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection, EmptyState, RecordStatus } from "@/components/business-dashboard/dashboard-ui";
import { Editor } from "@/components/business-dashboard/record-fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { formatRent as formatMoney } from "@/lib/booth-rentals";
import { formatRole } from "@/lib/utils";
import { CANCEL_REASONS, type BillingOverview, type BillingScope } from "@/lib/self-service-billing";

const day = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/Chicago" });

const invoiceStatuses: Record<string, string> = {
  paid: "Paid", open: "Unpaid", void: "Voided", uncollectible: "Written off",
};

function Plan({ scope, subscription }: { scope: BillingOverview["scope"]; subscription: NonNullable<BillingOverview["subscription"]> }) {
  const { status, cents, schedule, until, ending, canCancel, cash, owesCash } = subscription;
  const ended = status === "canceled" || status === "incomplete_expired";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {cents !== null && (
          <p><strong className="text-2xl tabular-nums">{formatMoney(cents)}</strong> {schedule}</p>
        )}
        <Badge variant={ended ? "outline" : "default"}>{cash ? "Cash payments" : formatRole(status)}</Badge>
      </div>
      {!cash && (status === "past_due" || status === "unpaid") && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {owesCash
            ? "You still have unpaid rent from when you paid in cash. Pay it below, or in cash at your salon."
            : "Your last payment didn’t go through. Check your payment method, then pay the open invoice below."}
        </p>
      )}
      {!ended && until && (
        <p className="text-sm text-muted-foreground">
          {ending ? `Ends on ${day(until)}. You won’t be charged after that.` : `${cash ? "Next rent is due" : "Renews"} on ${day(until)}.`}
        </p>
      )}
      {scope === "rent" && !ended && (
        <p className="text-sm text-muted-foreground">Rent follows your signed contract. Contact your salon to change or end it.</p>
      )}
      {canCancel && (ending ? (
        <ActionForm key="keep" action={changePlanCancellation.bind(null, false)} submitLabel="Keep my plan" />
      ) : (
        <Editor label="Cancel plan">
          <ActionForm key="cancel" action={changePlanCancellation.bind(null, true)} submitLabel="Cancel at the end of this period" variant="destructive">
            <p className="text-sm text-muted-foreground">
              {until ? `You keep BlendIQ Pro until ${day(until)}.` : "You keep BlendIQ Pro until the period you’ve paid for ends."}
            </p>
            <label className="block space-y-1.5 text-sm font-medium">
              <span className="block">Why are you canceling? (optional)</span>
              <select name="reason" defaultValue="" className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base sm:text-sm">
                <option value="">Choose a reason</option>
                {Object.entries(CANCEL_REASONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </ActionForm>
        </Editor>
      ))}
    </div>
  );
}

const planTitles: Record<BillingScope, string> = { blendiq: "BlendIQ Pro", rent: "Rent payments" };
const details = {
  id: "billing-details", title: "Billing details", description: "Shown on your invoices. Receipts go to this email address.",
};
const invoiceRow = "flex flex-wrap items-center justify-between gap-3 px-3.5 py-4 sm:px-5";

/** Everything the Stripe customer portal offered, on this site. */
export function BillingManager({ billing }: { billing: BillingOverview }) {
  const { scope, subscription, paymentMethod, profile, invoices } = billing;
  const cash = Boolean(subscription?.cash);
  const { address } = profile;
  const locality = [address.city, [address.state, address.postal_code].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const contact = [profile.name, profile.email, profile.phone, address.line1, address.line2, locality].filter(Boolean);
  return (
    <div className="space-y-6">
      <DashboardSection id="plan" title={planTitles[scope]}>
        {subscription
          ? <Plan scope={scope} subscription={subscription} />
          : <p className="text-sm text-muted-foreground">You don’t have an active subscription.</p>}
      </DashboardSection>

      <DashboardSection id="payment-method" title="Payment method">
        <div className="space-y-4">
          {cash && <p className="text-sm">You pay your rent in cash at the salon. Your salon records each payment, and it then shows as paid below.</p>}
          {paymentMethod ? (
            <p className="text-sm">
              {cash && "Saved card: "}<span className="font-medium">{paymentMethod.label}</span>
              {paymentMethod.expires && <span className="text-muted-foreground"> · Expires {paymentMethod.expires}</span>}
            </p>
          ) : !cash && <p className="text-sm text-muted-foreground">No payment method saved.</p>}
          {cash && subscription && subscription.cents !== null && (
            <p className="text-sm text-muted-foreground">
              To stop paying cash, add a card. It will be charged {formatMoney(subscription.cents)} {subscription.schedule} from
              your next rent date until your contract ends. Rent that is already due won’t be charged automatically.
            </p>
          )}
          <PaymentMethodForm scope={scope} replacing={Boolean(paymentMethod)} automatic={cash} />
        </div>
      </DashboardSection>

      <DashboardSection {...details}>
        <div className="space-y-4">
          {contact.length > 0 && (
            <address className="wrap-anywhere text-sm not-italic leading-6">
              {contact.map((line, index) => <span key={index} className="block">{line}</span>)}
            </address>
          )}
          <ProfileForm scope={scope} profile={profile} />
        </div>
      </DashboardSection>

      <DashboardSection id="invoices" title="Invoices">
        {invoices.length ? (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {invoices.map(({ id, date, cents, due, status, hasPdf }) => (
              <li key={id} className={invoiceRow}>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold tabular-nums">{formatMoney(cents)}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{day(date)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <RecordStatus status={invoiceStatuses[status] ?? formatRole(status)} />
                  {due > 0 && paymentMethod && <PayInvoice scope={scope} invoiceId={id} amount={formatMoney(due)} />}
                  {hasPdf && (
                    <Button asChild size="sm" variant="outline">
                      <a href={`/account/billing/invoices/${scope}/${id}`} download aria-label={`Download the ${day(date)} invoice`}>
                        <Download aria-hidden /> PDF
                      </a>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState Icon={ReceiptText} title="No invoices yet">
            Each invoice appears here once it’s issued, ready to pay or download.
          </EmptyState>
        )}
      </DashboardSection>
    </div>
  );
}

export function BillingManagerSkeleton({ scope }: { scope: BillingScope }) {
  return (
    <div className="space-y-6">
      <LoadingStatus>Loading your billing…</LoadingStatus>
      <DashboardSection id="plan" title={planTitles[scope]}>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <p><strong className="text-2xl"><Skeleton className="w-24" /></strong> <Skeleton className="w-24" /></p>
            <Skeleton className="h-6.5 w-16 rounded-full" />
          </div>
          <p className="text-sm"><Skeleton className="w-56" /></p>
          {scope === "rent"
            ? <p className="text-sm text-muted-foreground">Rent follows your signed contract. Contact your salon to change or end it.</p>
            : <Skeleton className="block h-12.5 w-full rounded-xl" />}
        </div>
      </DashboardSection>
      <DashboardSection id="payment-method" title="Payment method">
        <div className="space-y-4">
          <p className="text-sm"><Skeleton className="w-64" /></p>
          <Skeleton className="block h-10 w-48 rounded-lg" />
        </div>
      </DashboardSection>
      <DashboardSection {...details}>
        <div className="space-y-4">
          <div className="text-sm leading-6">
            {["w-32", "w-48", "w-40", "w-44"].map((width) => <p key={width}><Skeleton className={width} /></p>)}
          </div>
          <Skeleton className="block h-10 w-40 rounded-lg" />
        </div>
      </DashboardSection>
      <DashboardSection id="invoices" title="Invoices">
        <ul className="divide-y divide-border rounded-xl border border-border">
          {[1, 2, 3].map((row) => (
            <li key={row} className={invoiceRow}>
              <div>
                <p className="text-base"><Skeleton className="w-20" /></p>
                <p className="mt-1 text-sm"><Skeleton className="w-28" /></p>
              </div>
              <div className="flex items-center gap-3">
                <Skeleton className="h-6.5 w-12 rounded-full" />
                <Skeleton className="h-7 w-16 rounded-lg" />
              </div>
            </li>
          ))}
        </ul>
      </DashboardSection>
    </div>
  );
}
