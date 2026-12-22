import { renterPath, requireLocationOwner } from "@/lib/business-locations";

export default async function BoothRenterLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ locationId: string; renterId: string }> }) {
  const { locationId, renterId } = await params;
  await requireLocationOwner(renterPath(locationId, renterId));
  return (
    <main className="qbg-section min-h-[70vh]">
      <div className="qbg-container">{children}</div>
    </main>
  );
}
