import { FileText } from "lucide-react";
import { signRentalContract } from "@/app/account/salon/actions";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection, EmptyState } from "@/components/business-dashboard/dashboard-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { formatRent, formatRentalDate, RENT_SCHEDULES } from "@/lib/booth-rentals";
import { PORTAL_PATH } from "@/lib/salon/access";
import type { PortalContract } from "@/lib/salon/contracts";

function SignContract({ contract }: { contract: PortalContract }) {
  const { id, title, starts_on, ends_on, amount_cents, cadence, pdf } = contract;
  return (
    <div className="border-t border-border pt-4">
      <ActionForm action={signRentalContract.bind(null, { id, title, starts_on, ends_on, amount_cents, cadence, pdf })} submitLabel="Sign contract">
        <label className="block space-y-1.5 text-sm font-medium">
          <span className="block">Full legal name</span>
          <Input name="signed_name" maxLength={120} autoComplete="name" required />
        </label>
        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" name="agree" required className="mt-0.5 size-4 shrink-0 accent-primary" />
          <span>I have reviewed {pdf ? "the contract PDF and the terms above" : "the terms above"} and agree to them. Typing my name is my electronic signature.</span>
        </label>
      </ActionForm>
    </div>
  );
}

const section = { id: "contract", title: "Rental contract" };
const card = "space-y-4 rounded-xl border border-border px-3.5 py-4 sm:px-5";

/** The renter's contracts to review and sign, or null when they could not be loaded. */
export function PortalContracts({ contracts }: { contracts: PortalContract[] | null }) {
  const signed = contracts?.some(({ status }) => status === "signed");
  return (
    <DashboardSection {...section}>
      {!contracts ? (
        <p role="alert">Your contract is temporarily unavailable. Refresh to try again.</p>
      ) : !contracts.length ? (
        <EmptyState Icon={FileText} title="No contract yet">
          Your contract appears here to review and sign once your salon sends it. Contact your salon if you’re expecting one.
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {contracts.map((contract) => (
            <li key={contract.id} className={card}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h3 className="min-w-0 wrap-anywhere font-semibold">{contract.title}</h3>
                {contract.status === "signed" ? <Badge variant="secondary">Signed</Badge>
                  : signed ? <Badge variant="outline">Not signed</Badge> : <Badge>Ready to sign</Badge>}
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                {[
                  { label: "Rent", value: `${formatRent(contract.amount_cents)} ${RENT_SCHEDULES[contract.cadence].label}` },
                  { label: "Starts", value: formatRentalDate(contract.starts_on) },
                  { label: "Ends", value: contract.ends_on ? formatRentalDate(contract.ends_on) : "Open-ended" },
                  { label: "Signed", value: contract.status === "signed" && contract.signed_on ? formatRentalDate(contract.signed_on) : "Not yet" },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 font-medium tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              {contract.pdf && (
                <Button asChild variant="outline">
                  <a href={`${PORTAL_PATH}/contracts/${contract.id}`} target="_blank" rel="noopener">
                    <FileText aria-hidden /> View contract PDF
                  </a>
                </Button>
              )}
              {contract.status === "sent" && (signed ? (
                <p className="text-sm text-muted-foreground">You can sign this once your salon ends your current contract.</p>
              ) : (
                <SignContract contract={contract} />
              ))}
            </li>
          ))}
        </ul>
      )}
    </DashboardSection>
  );
}

export function PortalContractsSkeleton() {
  return (
    <DashboardSection {...section}>
      <LoadingStatus>Loading your contract…</LoadingStatus>
      <div className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="font-semibold"><Skeleton className="w-44" /></p>
          <Skeleton className="h-6.5 w-16 rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          {["Rent", "Starts", "Ends", "Signed"].map((label) => (
            <div key={label}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1"><Skeleton className="w-28" /></p>
            </div>
          ))}
        </div>
        <Skeleton className="block h-10 w-44 rounded-lg" />
      </div>
    </DashboardSection>
  );
}
