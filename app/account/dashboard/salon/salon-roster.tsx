"use client";

import { startTransition, useActionState, useOptimistic, useRef, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, UserRoundPlus } from "lucide-react";
import type { FormResult } from "@/app/account/dashboard/locations/actions";
import { connectionError } from "@/components/business-dashboard/action-form";
import { DashboardSection, EmptyState } from "@/components/business-dashboard/dashboard-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import type { SalonAccount } from "@/lib/salon/access";
import { cn, formatRole, formText } from "@/lib/utils";
import { manageSalonAccount } from "./actions";
import { OnboardingForm } from "./onboarding-form";

type RosterAccount = SalonAccount & {
  /** What a pending person's invitation is waiting on. */
  invitation: string | null;
  /** The renter's contract and rent page, for owners. */
  recordHref: string | null;
};
type RosterAction = Parameters<typeof manageSalonAccount>[1];
type Person = Pick<SalonAccount, "first_name" | "last_name" | "email" | "phone" | "role">;

const statusColors = {
  active: "bg-success",
  pending: "bg-amber-500",
  archived: "bg-muted-foreground",
};

function PersonRow({ person, badge, link, children }: {
  person: Person; badge: ReactNode; link?: ReactNode; children?: ReactNode;
}) {
  const { first_name: first, last_name: last, email, phone, role } = person;
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold uppercase text-secondary-foreground">
            {first[0]}{last[0]}
          </span>
          <div className="min-w-0 space-y-1 wrap-anywhere">
            <h3 className="font-semibold">{first} {last}</h3>
            <p className="text-sm">{formatRole(role)}</p>
            <p className="text-sm text-muted-foreground">{email}{phone && ` · ${phone}`}</p>
            {link}
          </div>
        </div>
        {badge}
      </div>
      {children}
    </>
  );
}

const rowClass = "space-y-3 py-5 first:pt-0 last:pb-0";

function StatusBadge({ status, label = formatRole(status) }: { status: SalonAccount["status"]; label?: string }) {
  return (
    <Badge variant="outline" className="gap-1.5">
      <span className={cn("size-2 rounded-full transition-colors", statusColors[status])} />{label}
    </Badge>
  );
}

/** Each change shows as soon as it is chosen, and is undone with a reason if it fails. */
function RosterRow({ account }: { account: RosterAccount }) {
  const { id, role, invitation, recordHref } = account;
  const row = useRef<HTMLLIElement>(null);
  const [result, manage, pending] = useActionState(
    (_: FormResult, action: RosterAction) => manageSalonAccount(id, action).catch(connectionError), {},
  );
  const [change, showChange] = useOptimistic<RosterAction | null>(null);
  const status = change === "archive" ? "archived" : account.status;

  function run(action: RosterAction) {
    // The button that was pressed may be about to go away, so keep the keyboard on this row.
    row.current?.focus({ preventScroll: true });
    startTransition(() => {
      showChange(action);
      manage(action);
    });
  }

  return (
    <li ref={row} tabIndex={-1} className={cn(rowClass, "outline-none")}>
      <PersonRow
        person={account}
        // Whether they come back as active or pending is up to the server.
        badge={<StatusBadge status={status} label={change === "restore" ? "Restoring…" : undefined} />}
        link={recordHref && (
          <Link href={recordHref} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            Contract &amp; rent <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        )}
      >
        {status === "pending" && (
          <p className={cn("text-sm", account.delivery === "failed" && !change ? "font-semibold text-destructive" : "text-muted-foreground")}>
            {change === "resend" ? "Sending a new link…" : invitation}
          </p>
        )}
        <div className="flex flex-wrap items-start gap-3">
          {status === "pending" && (
            <Button variant="outline" disabled={pending} onClick={() => run("resend")}>Resend link</Button>
          )}
          {status === "archived" ? (
            <Button variant="outline" disabled={pending} onClick={() => run("restore")}>Restore access</Button>
          ) : (
            <details className="min-w-0 open:w-full">
              <summary className="cursor-pointer py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground">Archive</summary>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  This blocks salon access and expires setup links. History stays available.
                  {role === "booth_renter" && " Rent payments continue until their contract is ended."}
                </p>
                <Button variant="destructive" disabled={pending} onClick={() => run("archive")}>Confirm archive</Button>
              </div>
            </details>
          )}
        </div>
        {!pending && result.error && <p role="alert" className="text-sm font-medium text-destructive">{result.error}</p>}
        {!pending && result.success && <p role="status" className="text-sm font-medium">{result.success}</p>}
      </PersonRow>
    </li>
  );
}

function RosterPlaceholder() {
  return (
    <li className={rowClass}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="space-y-1">
            <p><Skeleton className="w-32" /></p>
            <p className="text-sm"><Skeleton className="w-20" /></p>
            <p className="text-sm"><Skeleton className="w-52" /></p>
          </div>
        </div>
        <Skeleton className="h-6.5 w-20 rounded-full" />
      </div>
      <p className="py-2.5 text-sm"><Skeleton className="w-14" /></p>
    </li>
  );
}

/** Adding someone and the roster they join. Holds the page's shape until `accounts` load. */
export function SalonRoster({ accounts, locations = [], locationId, owner }: {
  accounts?: RosterAccount[];
  locations?: { id: string; name: string }[];
  locationId?: string;
  owner: boolean;
}) {
  const [adding, showAdding] = useOptimistic<(Person & { invited: boolean }) | null>(null);

  function showPerson(form: FormData) {
    const person = {
      first_name: formText(form, "first_name"),
      last_name: formText(form, "last_name"),
      email: formText(form, "email").toLowerCase(),
      phone: formText(form, "phone") || null,
      role: form.get("role") as SalonAccount["role"],
      invited: form.get("method") === "email",
    };
    // The server turns down blank names and people already on the roster.
    if (person.first_name && person.last_name && !accounts?.some(({ email }) => email === person.email)) showAdding(person);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(360px,2fr)_minmax(0,3fr)]">
      {!accounts && <LoadingStatus>Loading the salon roster…</LoadingStatus>}
      <DashboardSection id="onboarding" title="Add a team member">
        <div inert={!accounts} className={accounts ? undefined : "opacity-60"}>
          <OnboardingForm locations={locations} locationId={locationId} owner={owner} onOptimistic={showPerson} />
        </div>
      </DashboardSection>
      <DashboardSection id="roster" title="Salon roster">
        {accounts?.length === 0 && !adding ? (
          <EmptyState Icon={UserRoundPlus} title="No salon accounts yet">
            Add a stylist or booth renter to give them portal access.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-border">
            {adding && (
              <li className={cn(rowClass, "animate-in fade-in slide-in-from-top-2 duration-200 ease-out")}>
                <PersonRow person={adding} badge={<StatusBadge status="pending" label="Adding…" />}>
                  <p className="text-sm text-muted-foreground">
                    {adding.invited ? "Sending the invitation…" : "Creating the account…"}
                  </p>
                </PersonRow>
              </li>
            )}
            {accounts
              ? accounts.map((account) => <RosterRow key={account.id} account={account} />)
              : [1, 2, 3].map((placeholder) => <RosterPlaceholder key={placeholder} />)}
          </ul>
        )}
      </DashboardSection>
    </div>
  );
}
