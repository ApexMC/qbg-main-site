"use client";

import { useOptimistic } from "react";
import { FileText } from "lucide-react";
import { saveContract } from "@/app/account/dashboard/locations/actions";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { ContractPdf } from "@/components/business-dashboard/contract-pdf";
import { DashboardSection, EmptyState, RecordStatus } from "@/components/business-dashboard/dashboard-ui";
import { ContractFields, Editor } from "@/components/business-dashboard/record-fields";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRent, formatRentalDate, parseRentAmount, RENT_SCHEDULES, type RentalContract } from "@/lib/booth-rentals";
import { formatRole, formText } from "@/lib/utils";

const section = {
  id: "contracts", title: "Rental contracts",
  description: "Send a contract for the renter to sign in their salon portal. It then sets the rent and how often it is due.",
};
const card = "space-y-4 rounded-xl border border-border px-3.5 py-4 sm:px-5";
/** Stands in for the id of a contract that is still being added. */
const ADDING = "adding";

/**
 * The contract as it will look once saved, or null to wait for the server. Signing or
 * ending one changes what the renter is billed, so those are only shown once they're done.
 */
function draftFrom(form: FormData, contract: Pick<RentalContract, "id" | "signed_name">): RentalContract | null {
  const status = form.get("status");
  const amount_cents = parseRentAmount(formText(form, "amount"));
  if ((status !== "draft" && status !== "sent") || amount_cents === null) return null;
  return {
    ...contract,
    status,
    amount_cents,
    title: formText(form, "title"),
    starts_on: formText(form, "starts_on"),
    ends_on: formText(form, "ends_on") || null,
    signed_on: formText(form, "signed_on") || null,
    cadence: form.get("cadence") as RentalContract["cadence"],
    notes: formText(form, "notes"),
  };
}

function ContractSummary({ contract }: { contract: RentalContract }) {
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="wrap-anywhere text-base font-semibold">{contract.title}</h3>
          <p className="mt-1 text-sm tabular-nums text-muted-foreground">
            {formatRent(contract.amount_cents)} {RENT_SCHEDULES[contract.cadence].label}
          </p>
        </div>
        <RecordStatus status={formatRole(contract.status)} />
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        {[
          { label: "Starts", value: contract.starts_on, empty: "" },
          { label: "Ends", value: contract.ends_on, empty: "Open-ended" },
          { label: "Signed", value: contract.signed_on, empty: "Pending" },
        ].map(({ label, value, empty }) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-medium">{value ? formatRentalDate(value) : empty}</dd>
          </div>
        ))}
      </dl>
      {contract.signed_name && <p className="wrap-anywhere text-sm">Signed online by <strong>{contract.signed_name}</strong></p>}
      {contract.notes && <p className="wrap-anywhere whitespace-pre-wrap text-sm text-muted-foreground">{contract.notes}</p>}
    </>
  );
}

export function RentalContracts({
  locationId, renterId, contracts: saved, attachedPdfs, today,
}: { locationId: string; renterId: string; contracts: RentalContract[]; attachedPdfs: Set<string>; today: string }) {
  const [contracts, showContract] = useOptimistic(saved, (current, changed: RentalContract) =>
    // Keep the server's order, newest start date first, so nothing moves when it answers.
    [changed, ...current.filter(({ id }) => id !== changed.id)].sort((a, b) =>
      b.starts_on.localeCompare(a.starts_on) || a.id.localeCompare(b.id)));

  function show(form: FormData, contract: Pick<RentalContract, "id" | "signed_name">) {
    const draft = draftFrom(form, contract);
    if (draft) showContract(draft);
  }

  return (
    <DashboardSection {...section}>
      <Editor label="Add a contract">
        <ActionForm action={saveContract.bind(null, locationId, renterId, null)} submitLabel="Add contract" resetOnSuccess
          onOptimistic={(form) => show(form, { id: ADDING, signed_name: null })}>
          <ContractFields today={today} />
        </ActionForm>
      </Editor>
      {contracts.length ? (
        <ul className="mt-4 space-y-3">
          {contracts.map((contract) => contract.id === ADDING ? (
            <li key={contract.id} className={card}><ContractSummary contract={contract} /></li>
          ) : (
            <li key={contract.id} className={card}>
              <ContractSummary contract={contract} />
              <Editor label="Edit contract terms">
                <ActionForm action={saveContract.bind(null, locationId, renterId, contract.id)} submitLabel="Save contract"
                  onOptimistic={(form) => show(form, contract)}>
                  <ContractFields contract={contract} today={today} />
                </ActionForm>
              </Editor>
              <ContractPdf renterId={renterId} contractId={contract.id} attached={attachedPdfs.has(`${contract.id}.pdf`)} locked={Boolean(contract.signed_name)} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState Icon={FileText} title="No contracts yet">
          Contracts and their status appear here. Add one, then mark it Sent so the renter can sign it.
        </EmptyState>
      )}
    </DashboardSection>
  );
}

export function RentalContractsSkeleton() {
  return (
    <DashboardSection {...section}>
      <Skeleton className="block h-12.5 w-full rounded-xl" />
      <div className={`mt-4 ${card}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-base"><Skeleton className="w-44" /></p>
            <p className="mt-1 text-sm"><Skeleton className="w-36" /></p>
          </div>
          <Skeleton className="h-6.5 w-16 rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          {["Starts", "Ends", "Signed"].map((label) => (
            <div key={label}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1"><Skeleton className="w-24" /></p>
            </div>
          ))}
        </div>
        <Skeleton className="block h-12.5 w-full rounded-xl" />
      </div>
    </DashboardSection>
  );
}
