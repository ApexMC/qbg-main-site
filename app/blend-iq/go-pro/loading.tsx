import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { ProPlan } from "./pro-plan";

export default function CheckoutLoading() {
  return (
    <ProPlan>
      <LoadingStatus>Checking your plan…</LoadingStatus>
      <Skeleton className="block h-12 w-full rounded-lg" />
    </ProPlan>
  );
}
