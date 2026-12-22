import { requireSalonAccount } from "@/lib/salon/access";
import { PortalSections } from "./portal-sections";

export default async function SalonPortalLoading() {
  const { account } = await requireSalonAccount();
  return <PortalSections account={account} />;
}
