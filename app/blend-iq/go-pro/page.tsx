import { PRO_MONTHLY_PRICE } from "@/lib/plan";
import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import BillingButton from "@/components/checkout/billing-button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getBillingAccount } from "@/lib/billing";
import { isAuthConfigured } from "@/lib/auth";

const features = [
  "Client vault",
  "Appointment book",
  "Finance tracker",
  "Backbar Butler",
  "Online booking",
  "Level calculator",
  "Formula selector",
  "Unlimited storage",
  "Unlimited SMS notifications",
];

export default async function CheckoutPage() {
  const billing = await getBillingAccount();
  return (
    <main className="qbg-container qbg-section min-h-[75vh]">
      <Card className="mx-auto max-w-2xl border-primary/20 shadow-2xl shadow-primary/10">
        <CardHeader className="justify-items-center text-center">
          <Image
            src="https://srsntfksbi7e9pli.public.blob.vercel-storage.com/images/logos/logo.png"
            alt="BlendIQ"
            width={84}
            height={84}
            className="mb-3 size-20 rounded-2xl object-contain"
          />
          <Badge>Monthly subscription</Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">BlendIQ Pro</h1>
          <p className="mt-3 text-3xl font-bold">
            {PRO_MONTHLY_PRICE} <span className="text-base font-normal text-muted-foreground">/ month</span>
          </p>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3 sm:grid-cols-2">
            {features.map((feature) => (
              <li key={feature} className="flex items-center gap-3 rounded-xl bg-muted p-3 text-sm">
                <Check className="size-4 text-primary" />
                {feature}
              </li>
            ))}
          </ul>
          <div className="mt-8">
            {!isAuthConfigured() ? (
              <p role="alert">Checkout is temporarily unavailable.</p>
            ) : !billing ? (
              <Button size="lg" className="w-full" asChild>
                <Link href="/sign-in?next=%2Fblend-iq%2Fgo-pro">Sign in to subscribe</Link>
              </Button>
            ) : billing.hasSubscription ? (
              <Button size="lg" className="w-full" asChild>
                <Link href="/account">Manage existing plan</Link>
              </Button>
            ) : (
              <BillingButton checkout />
            )}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
