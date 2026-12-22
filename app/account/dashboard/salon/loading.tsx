import { requireSalonManager } from "@/lib/salon/access";
import { SalonRoster } from "./salon-roster";

export default async function SalonOnboardingLoading() {
  const { membership } = await requireSalonManager();
  return <SalonRoster owner={membership.role === "owner"} />;
}
