import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { requireUser } from "@/lib/auth";

export default async function BillingLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/account/billing");
  return (
    <main className="qbg-section min-h-[70vh]">
      <div className="mx-auto max-w-3xl space-y-6 px-5 sm:px-8">
        <DashboardBackLink href="/account">Account</DashboardBackLink>
        <header>
          <p className="qbg-eyebrow">BlendIQ</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight">Subscription and billing</h1>
        </header>
        {children}
      </div>
    </main>
  );
}
