import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatRole } from "@/lib/utils";
import {
  CONTRACT_STATUSES, LOCATION_KINDS, RENT_CADENCES, RENTER_STATUSES,
  type BoothRenter, type BusinessLocation, type RentalContract,
} from "@/lib/booth-rentals";

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-base shadow-xs focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20 sm:text-sm";

export function Editor({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="rounded-xl border border-border bg-background/70 p-3.5 sm:px-4">
      <summary className="cursor-pointer text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring">{label}</summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block min-w-0 space-y-1.5 text-sm font-medium"><span className="block">{label}</span>{children}</label>;
}

/** An owner's confirmation that they hold the cash. The date decides which month it counts toward. */
export function CashPaymentFields({ amount, today }: { amount: string; today: string }) {
  return (
    <div className="space-y-4">
      <Field label="Date received"><Input name="received_on" type="date" defaultValue={today} max={today} className="sm:max-w-52" required /></Field>
      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="received" required className="mt-0.5 size-4 shrink-0 accent-primary" />
        <span>I received the full {amount} in cash. This can’t be undone here.</span>
      </label>
    </div>
  );
}

function Choices({ name, options, value }: { name: string; options: readonly string[]; value: string }) {
  return (
    <select name={name} defaultValue={value} className={selectClass} required>
      {options.map((option) => <option key={option} value={option}>{formatRole(option)}</option>)}
    </select>
  );
}

export function LocationFields({ location }: { location?: BusinessLocation }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Location name"><Input name="name" maxLength={120} defaultValue={location?.name} required /></Field>
      {!location && <Field label="Location type"><Choices name="kind" options={LOCATION_KINDS} value="salon" /></Field>}
      <Field label="Street address"><Input name="address" maxLength={240} defaultValue={location?.address ?? ""} /></Field>
    </div>
  );
}

export function RenterFields({ renter }: { renter?: BoothRenter }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name"><Input name="name" maxLength={120} defaultValue={renter?.name} required /></Field>
      <Field label="Booth or station"><Input name="booth" maxLength={60} defaultValue={renter?.booth ?? ""} /></Field>
      <Field label="Email"><Input type="email" name="email" maxLength={254} defaultValue={renter?.email ?? ""} /></Field>
      <Field label="Phone"><Input type="tel" name="phone" maxLength={40} defaultValue={renter?.phone ?? ""} /></Field>
      <Field label="Renter status"><Choices name="status" options={RENTER_STATUSES} value={renter?.status ?? "active"} /></Field>
      <div className="sm:col-span-2">
        <Field label="Notes"><Textarea name="notes" rows={3} maxLength={2000} defaultValue={renter?.notes ?? ""} /></Field>
      </div>
    </div>
  );
}

export function ContractFields({ contract, today }: { contract?: RentalContract; today: string }) {
  // Stripe bills the signed terms, so from then on the contract can only be ended.
  const locked = contract?.status === "signed" || contract?.status === "ended";
  const signedOnline = Boolean(contract?.signed_name);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Contract title"><Input name="title" maxLength={120} defaultValue={contract?.title ?? "Booth rental agreement"} readOnly={signedOnline} className="read-only:bg-muted read-only:text-muted-foreground" required /></Field>
      <Field label="Contract status">
        <Choices name="status" options={locked ? CONTRACT_STATUSES.slice(CONTRACT_STATUSES.indexOf(contract.status)) : CONTRACT_STATUSES}
          value={contract?.status ?? "draft"} />
      </Field>
      <Field label="Start date"><Input name="starts_on" type="date" defaultValue={contract?.starts_on ?? today} readOnly={locked} className="read-only:bg-muted read-only:text-muted-foreground" required /></Field>
      <Field label="End date"><Input name="ends_on" type="date" defaultValue={contract?.ends_on ?? ""} readOnly={locked} className="read-only:bg-muted read-only:text-muted-foreground" /></Field>
      <Field label="Signed on"><Input name="signed_on" type="date" defaultValue={contract?.signed_on ?? ""} max={today} readOnly={signedOnline} className="read-only:bg-muted read-only:text-muted-foreground" /></Field>
      <Field label="Rent schedule">
        <Choices name="cadence" options={locked ? [contract.cadence] : RENT_CADENCES} value={contract?.cadence ?? "weekly"} />
      </Field>
      <Field label="Rent per payment (USD)">
        <Input name="amount" type="number" inputMode="decimal" min="0.50" max="999999.99" step="0.01"
          defaultValue={contract && (contract.amount_cents / 100).toFixed(2)} readOnly={locked} className="read-only:bg-muted read-only:text-muted-foreground" required />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Notes (not shown to the renter)"><Textarea name="notes" rows={3} maxLength={2000} defaultValue={contract?.notes ?? ""} /></Field>
      </div>
      <p className="text-sm text-muted-foreground sm:col-span-2">
        {locked
          ? "Signed dates, rent and schedule are locked. To change them, end this contract and add a new one. Ending it stops new rent right away."
          : "Keep a draft while you attach the PDF, then choose Sent so the renter can sign it in their salon portal. Choose Signed only for a contract signed on paper. Signing locks the dates, rent and schedule."}
      </p>
    </div>
  );
}
