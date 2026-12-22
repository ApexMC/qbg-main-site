import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft, CalendarClock, CircleDollarSign, ReceiptText, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRent, type RentTotals } from "@/lib/booth-rentals";
import { cn } from "@/lib/utils";

export function DashboardBackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" aria-hidden="true" /> {children}
    </Link>
  );
}

/** The top of a location or renter page. */
export function RecordHeader({
  eyebrow, title, badge, children,
}: { eyebrow: string; title: ReactNode; badge: ReactNode; children?: ReactNode }) {
  return (
    <header className="mt-6 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-7">
      <div className="min-w-0">
        <p className="qbg-eyebrow">{eyebrow}</p>
        <h1 className="mt-3 wrap-anywhere text-4xl font-bold tracking-tight">{title}</h1>
        {children}
      </div>
      {badge}
    </header>
  );
}

/** Rent at a glance, led by what is still owed. The figures are placeholders until `totals` load. */
export function RentMetrics({ totals }: { totals?: RentTotals }) {
  const items = [
    {
      label: "Overdue rent", value: totals && formatRent(totals.overdue_cents), Icon: CalendarClock,
      attention: Boolean(totals?.overdue_cents),
    },
    {
      label: "Received this month", value: totals && formatRent(totals.received_cents), Icon: CircleDollarSign,
      detail: totals
        ? totals.received_cash_cents > 0 && `${formatRent(totals.received_cash_cents)} in cash`
        : <Skeleton className="w-20" />,
    },
    { label: "Active renters", value: totals?.active_renters, Icon: Users },
    { label: "Contracts ending in 30 days", value: totals?.contracts_ending, Icon: ReceiptText },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-6">
      <div className="col-span-full min-w-0 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:p-5 xl:col-span-2">
        <dt className="flex items-center gap-2 text-sm font-semibold">
          <Wallet className="size-4 shrink-0 text-primary" aria-hidden="true" /> Outstanding rent
        </dt>
        <dd className="mt-2 wrap-anywhere text-4xl font-bold tracking-tight tabular-nums">
          {totals ? formatRent(totals.outstanding_cents) : <Skeleton className="w-44" />}
        </dd>
      </div>
      {items.map(({ label, value, Icon, detail, attention }) => (
        <div key={label} className="min-w-0 rounded-xl border border-border bg-card p-3.5 sm:p-4">
          <dt className="flex items-start gap-2 text-xs font-medium leading-snug text-muted-foreground">
            <Icon className="size-4 shrink-0" aria-hidden="true" /> {label}
          </dt>
          <dd className={cn("mt-2 wrap-anywhere text-lg font-semibold tabular-nums", attention && "text-destructive")}>
            {value ?? <Skeleton className="w-16" />}
          </dd>
          {detail && <dd className="mt-0.5 wrap-anywhere text-xs text-muted-foreground tabular-nums">{detail}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function RecordStatus({ status }: { status: string }) {
  const attention = status === "Overdue";
  const neutral = status === "Inactive" || status === "Voided" || status === "Written off" || status === "Ended" || status === "Draft";
  return (
    <Badge
      variant={neutral || attention ? "outline" : "secondary"}
      className={attention ? "border-destructive/35 bg-destructive/10 text-destructive" : undefined}
    >
      {status}
    </Badge>
  );
}

export function DashboardSection({
  id, title, description, children,
}: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24">
      <Card className="gap-0 border border-border py-0 ring-0">
        <div className="border-b border-border px-4 py-5 sm:px-6">
          <h2 id={`${id}-heading`} className="text-xl font-bold tracking-tight">{title}</h2>
          {description && <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        <CardContent className="px-4 py-5 sm:px-6">{children}</CardContent>
      </Card>
    </section>
  );
}

/** Say what will appear here, then offer the one next step. */
export function EmptyState({
  Icon, title, children, action,
}: { Icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="px-4 py-8 text-center">
      <Icon className="mx-auto mb-3 size-7 text-primary" aria-hidden />
      <p className="font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
