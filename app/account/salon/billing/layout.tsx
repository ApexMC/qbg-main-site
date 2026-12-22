import { notFound } from "next/navigation";
import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { PORTAL_PATH, requireSalonAccount } from "@/lib/salon/access";

export default async function RentBillingLayout({ children }: { children: React.ReactNode }) {
  const { account } = await requireSalonAccount();
  if (account.role !== "booth_renter") notFound();
  return (
    <main className="qbg-section qbg-glow min-h-[70vh]">
      <div className="mx-auto max-w-3xl space-y-6 px-5 sm:px-8">
        <DashboardBackLink href={PORTAL_PATH}>Salon portal</DashboardBackLink>
        <header>
          <p className="qbg-eyebrow">Salon portal</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight">Booth rent billing</h1>
        </header>
        {children}
      </div>
    </main>
  );
}
