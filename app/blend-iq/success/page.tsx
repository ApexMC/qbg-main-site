import Stripe from "stripe";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Payment Confirmation",
  description: "BlendIQ payment confirmation.",
  path: "/blend-iq/success",
  noIndex: true,
});

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await searchParams;

  if (!session_id) {
    return (
      <main className="qbg-section flex min-h-[70vh] items-center justify-center px-5">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Missing session</h1>
          <p className="mt-2 text-muted-foreground">No Checkout Session ID was provided.</p>
        </div>
      </main>
    );
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    return <main className="qbg-section"><div className="qbg-container text-center"><h1 className="text-3xl font-bold">Checkout confirmation is unavailable</h1><p className="mt-3 text-muted-foreground">Please contact support if your payment completed.</p></div></main>;
  }
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const session = await stripe.checkout.sessions.retrieve(session_id, {
    expand: ["subscription", "customer"],
  });

  return (
    <main className="qbg-section flex min-h-[70vh] items-center justify-center px-5">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-8 shadow-xl shadow-primary/5">
        <h1 className="mb-4 text-3xl font-bold">Payment successful</h1>
        <p className="mb-4">
          Thanks! Your checkout was completed successfully.
        </p>

        <div className="space-y-2 rounded-xl bg-muted p-4 text-sm text-muted-foreground">
          <p><strong>Session:</strong> {session.id}</p>
          <p><strong>Customer email:</strong> {session.customer_details?.email ?? "—"}</p>
          <p><strong>Status:</strong> {session.status}</p>
        </div>

        <p className="mt-6 text-sm text-muted-foreground">
          Your account access will update automatically.
        </p>
      </div>
    </main>
  );
}
