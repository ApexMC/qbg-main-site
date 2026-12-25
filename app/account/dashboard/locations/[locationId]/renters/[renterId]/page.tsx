import type { Metadata } from "next";
import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { RentLedger } from "@/components/business-dashboard/rent-ledger";
import { RentalContracts } from "@/components/business-dashboard/rental-contracts";
import { RenterProfile } from "@/components/business-dashboard/renter-profile";
import { getRenterRecords, locationPath, requireBoothRenter } from "@/lib/business-locations";
import { salonToday } from "@/lib/booth-rentals";
import { rentCollection } from "@/lib/salon/rent";

export const metadata: Metadata = { title: "Booth Renter" };

export default async function BoothRenterPage({
  params,
}: { params: Promise<{ locationId: string; renterId: string }> }) {
  const { locationId, renterId } = await params;
  const context = await requireBoothRenter(locationId, renterId);
  const { location, renter } = context;
  const [{ invoices, contracts, attachedPdfs }, collection] = await Promise.all([
    getRenterRecords(context),
    rentCollection(renter.id).catch((error) => {
      console.error("Unable to load the renter’s billing.", error);
      return undefined;
    }),
  ]);
  const today = salonToday();
  const billable = contracts.some(({ status, starts_on, ends_on }) =>
    status === "signed" && starts_on <= today && (!ends_on || ends_on >= today));

  return (
    <>
      <DashboardBackLink href={locationPath(location.id)}>{location.name}</DashboardBackLink>
      <RenterProfile locationId={location.id} renter={renter}>
        <RentLedger locationId={location.id} renterId={renter.id} invoices={invoices} collection={collection} billable={billable} today={today} />
        <RentalContracts locationId={location.id} renterId={renter.id} contracts={contracts} attachedPdfs={attachedPdfs} today={today} />
      </RenterProfile>
    </>
  );
}
