import type { Metadata } from "next";
import { BoothRenters } from "@/components/business-dashboard/booth-renters";
import { LocationProfile } from "@/components/business-dashboard/location-profile";
import { getBoothRenters, requireBusinessLocation } from "@/lib/business-locations";

export const metadata: Metadata = { title: "Location Dashboard" };

export default async function LocationDashboardPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const context = await requireBusinessLocation(locationId);
  const { location } = context;
  return (
    <LocationProfile location={location}>
      {location.kind === "salon" && <BoothRenters location={location} renters={await getBoothRenters(context)} />}
    </LocationProfile>
  );
}
