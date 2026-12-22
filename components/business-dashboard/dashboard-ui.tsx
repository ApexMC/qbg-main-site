import Link from "next/link";
import { ArrowLeft, CalendarClock, CircleDollarSign, ReceiptText, Users, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatRent, type RentTotals } from "@/lib/booth-rentals";

export function DashboardBackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" aria-hidden="true" /> {children}
    </Link>
  );
}

export function RentMetrics({ totals }: { totals: RentTotals }) {
  const items = [
    { label: "Active renters", value: totals.active_renters, Icon: Users },
    { label: "Outstanding rent", value: formatRent(totals.outstanding_cents), Icon: Wallet },
    { label: "Overdue rent", value: formatRent(totals.overdue_cents), Icon: CalendarClock },
    { label: "Received this month", value: formatRent(totals.received_cents), Icon: CircleDollarSign },
    { label: "Contracts ending in 30 days", value: totals.contracts_ending, Icon: ReceiptText },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
      {items.map(({ label, value, Icon }) => (
        <div key={label} className="min-w-0 rounded-xl border border-border bg-card p-3.5 sm:p-4">
          <dt className="flex items-center gap-2 text-xs font-medium leading-snug text-muted-foreground sm:text-sm">
            <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" /> {label}
          </dt>
          <dd className="mt-2 wrap-anywhere text-xl font-bold tracking-tight tabular-nums sm:text-2xl">{value}</dd>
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
}: { id: string; title: string; description?: string; children: React.ReactNode }) {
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
