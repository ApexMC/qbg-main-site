import { saveContract } from "@/app/account/dashboard/locations/actions";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { ContractPdf } from "@/components/business-dashboard/contract-pdf";
import { DashboardSection, RecordStatus } from "@/components/business-dashboard/dashboard-ui";
import { ContractFields, Editor } from "@/components/business-dashboard/record-fields";
import { formatRent, formatRentalDate, RENT_SCHEDULES, type RentalContract } from "@/lib/booth-rentals";
import { formatRole } from "@/lib/organizations";

export function RentalContracts({
  locationId, renterId, contracts, attachedPdfs, today,
}: { locationId: string; renterId: string; contracts: RentalContract[]; attachedPdfs: Set<string>; today: string }) {
  return (
    <DashboardSection id="contracts" title="Rental contracts" description="The signed contract sets the rent and how often Stripe charges it.">
      <Editor label="Add a contract">
        <ActionForm action={saveContract.bind(null, locationId, renterId, null)} submitLabel="Add contract" resetOnSuccess>
          <ContractFields today={today} />
        </ActionForm>
      </Editor>
      {contracts.length ? (
        <ul className="mt-4 space-y-3">
          {contracts.map((contract) => (
            <li key={contract.id} className="space-y-4 rounded-xl border border-border px-3.5 py-4 sm:px-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="wrap-anywhere text-base font-semibold">{contract.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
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
              {contract.notes && <p className="wrap-anywhere whitespace-pre-wrap text-sm text-muted-foreground">{contract.notes}</p>}
              <Editor label="Edit contract terms">
                <ActionForm action={saveContract.bind(null, locationId, renterId, contract.id)} submitLabel="Save contract">
                  <ContractFields contract={contract} today={today} />
                </ActionForm>
              </Editor>
              <ContractPdf renterId={renterId} contractId={contract.id} attached={attachedPdfs.has(`${contract.id}.pdf`)} />
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 text-sm text-muted-foreground">No rental contracts have been added for this renter.</p>}
    </DashboardSection>
  );
}
