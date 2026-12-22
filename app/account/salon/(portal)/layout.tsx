import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { requireSalonAccount } from "@/lib/salon/access";

export default async function SalonPortalLayout({ children }: { children: React.ReactNode }) {
  const { account } = await requireSalonAccount();
  return (
    <main className="qbg-section qbg-glow min-h-[70vh]">
      <div className="mx-auto max-w-3xl space-y-6 px-5 sm:px-8">
        <DashboardBackLink href="/account">Account</DashboardBackLink>
        <header className="wrap-anywhere">
          <p className="qbg-eyebrow">Salon portal</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight">Welcome, {account.first_name}</h1>
        </header>
        {children}
      </div>
    </main>
  );
}
