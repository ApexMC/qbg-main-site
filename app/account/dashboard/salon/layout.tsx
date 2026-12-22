import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { BUSINESS_DASHBOARD_PATH } from "@/lib/business-dashboard";
import { requireSalonManager } from "@/lib/salon/access";

export default async function SalonOnboardingLayout({ children }: { children: React.ReactNode }) {
  await requireSalonManager();
  return (
    <main className="qbg-section min-h-[70vh]">
      <div className="qbg-container">
        <DashboardBackLink href={BUSINESS_DASHBOARD_PATH}>Business dashboard</DashboardBackLink>
        <header className="my-7">
          <p className="qbg-eyebrow">Salon onboarding</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight">Stylists &amp; booth renters</h1>
        </header>
        {children}
      </div>
    </main>
  );
}
