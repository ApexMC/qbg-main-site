import type { Metadata } from "next";
import { renterPath } from "@/lib/business-locations";
import { getSalonRoster, type SalonAccount } from "@/lib/salon/access";
import { SalonRoster } from "./salon-roster";

export const metadata: Metadata = { title: "Salon onboarding" };

function invitationStatus({ status, delivery, setup_expires_at }: SalonAccount) {
  if (status !== "pending") return null;
  if (delivery === "failed") return "Email delivery failed";
  if (!setup_expires_at) return "Send a new setup link.";
  if (new Date(setup_expires_at) <= new Date()) return "Setup link expired";
  return delivery === "sent" ? "Invitation sent" : "Delivery unconfirmed";
}

export default async function SalonOnboardingPage({ searchParams }: {
  searchParams: Promise<{ location?: string }>;
}) {
  const { accounts, locations, owner } = await getSalonRoster();
  const { location } = await searchParams;
  return (
    <SalonRoster
      accounts={accounts.map((account) => ({
        ...account,
        invitation: invitationStatus(account),
        recordHref: owner && account.location_id && account.renter_id
          ? renterPath(account.location_id, account.renter_id) : null,
      }))}
      locations={locations}
      locationId={locations.find(({ id }) => id === location)?.id}
      owner={owner}
    />
  );
}
