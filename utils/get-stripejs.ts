import { loadStripe, type Stripe } from "@stripe/stripe-js";

let stripePromise: Promise<Stripe | null> | undefined;

/** Stripe.js for this page, or null when the publishable key is not configured. */
export default function getStripe() {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!key) return Promise.resolve(null);
  stripePromise ??= loadStripe(key).catch((error) => {
    // Let the next attempt load it again after a blocked or dropped request.
    stripePromise = undefined;
    throw error;
  });
  return stripePromise;
}
