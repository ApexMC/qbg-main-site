"use client";

import { useOptimistic, type ReactNode } from "react";
import { editRenter } from "@/app/account/dashboard/locations/actions";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { RecordHeader, RecordStatus } from "@/components/business-dashboard/dashboard-ui";
import { Editor, RenterFields } from "@/components/business-dashboard/record-fields";
import { RollingNumber } from "@/components/ui/rolling-number";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { formatRent, type BoothRenter } from "@/lib/booth-rentals";
import { cn, formatRole, formText } from "@/lib/utils";

/** The renter's header, balance and editor. An edit shows right away and is undone if it can't be saved. */
export function RenterProfile({
  locationId, renter: saved, children,
}: { locationId?: string; renter?: BoothRenter; children: ReactNode }) {
  const [renter, setRenter] = useOptimistic(saved);

  function showEdits(form: FormData) {
    if (!saved) return;
    setRenter({
      ...saved,
      name: formText(form, "name") || saved.name,
      booth: formText(form, "booth"),
      email: formText(form, "email"),
      phone: formText(form, "phone"),
      status: form.get("status") as BoothRenter["status"],
      notes: formText(form, "notes"),
    });
  }

  return (
    <>
      {!renter && <LoadingStatus>Loading this renter…</LoadingStatus>}
      <RecordHeader
        eyebrow="Booth renter"
        title={renter?.name ?? <Skeleton className="w-56" />}
        badge={renter ? <RecordStatus status={formatRole(renter.status)} /> : <Skeleton className="h-6.5 w-16 rounded-full" />}
      >
        <p className="mt-2 wrap-anywhere text-muted-foreground">
          {renter ? renter.booth || "Booth unassigned" : <Skeleton className="w-24" />}
        </p>
      </RecordHeader>
      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(260px,1fr)] xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="space-y-5 lg:col-span-2">
          <dl className="flex max-w-xl flex-wrap items-end justify-between gap-x-6 gap-y-3 rounded-xl border border-border bg-card p-5">
            <div>
              <dt className="text-sm font-semibold">Outstanding rent</dt>
              <dd className="mt-1 text-4xl font-bold tracking-tight">
                {renter ? <RollingNumber value={formatRent(renter.outstanding_cents)} /> : <Skeleton className="w-32" />}
              </dd>
            </div>
            <div className="flex items-baseline gap-2 text-sm text-muted-foreground">
              <dt>Overdue</dt>
              <dd className={cn("font-medium", renter?.overdue_cents && "text-destructive")}>
                {renter ? <RollingNumber value={formatRent(renter.overdue_cents)} /> : <Skeleton className="w-14" />}
              </dd>
            </div>
          </dl>
          <div className="max-w-3xl">
            {!renter ? (
              <div className="mb-3 space-y-1.5 text-sm">
                <p><Skeleton className="w-48" /></p>
                <p><Skeleton className="w-28" /></p>
              </div>
            ) : (renter.email || renter.phone || renter.notes) && (
              <div className="mb-3 space-y-1.5 text-sm text-muted-foreground">
                {renter.email && <p className="wrap-anywhere">{renter.email}</p>}
                {renter.phone && <p className="wrap-anywhere">{renter.phone}</p>}
                {renter.notes && <p className="wrap-anywhere whitespace-pre-wrap">{renter.notes}</p>}
              </div>
            )}
            <Editor label="Edit renter details">
              {locationId && saved && (
                <ActionForm action={editRenter.bind(null, locationId, saved.id)} submitLabel="Save renter" onOptimistic={showEdits}>
                  <RenterFields renter={saved} />
                </ActionForm>
              )}
            </Editor>
          </div>
        </div>
        {children}
      </div>
    </>
  );
}
