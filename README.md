# Quantum Beauty Group website

The public QBG marketing, education-booking, BlendIQ, and account site. Built with Next.js App Router, TypeScript, Tailwind CSS, and shadcn-style UI primitives.

## Local development

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and add the service credentials needed for the features you are testing.
3. Start the app with `npm run dev`.

The marketing pages render without service credentials. Supabase is required for authentication and account features; Stripe is required for subscription checkout and billing; SMTP settings are required for contact, booking, and beta-request delivery.

## Account and billing setup

Allow `/account/password-reset` on each site's origin in the Supabase Auth
redirect URL list. Email recovery links should open in the browser that requested
the reset. The proxy exchanges the authorization code and persists the session.
Older BlendIQ links with a recovery token pair are still supported.

Stripe Checkout uses the active USD monthly price with lookup key `pro_monthly`.
Keep the price in `lib/plan.ts` aligned with Stripe. Configure the customer portal
and subscribe `/api/stripe/webhook` to `checkout.session.completed`,
`customer.subscription.updated`, `customer.subscription.deleted`, and `invoice.paid`.
Keep the Supabase service key on the server for verified webhook writes and
salon account administration and billing. The shared `Subscriptions` table
has a unique constraint on `user_id`.

## Consulting: Stripe Connect OAuth

The consulting connection flow starts at `GET /api/stripe/connect` and returns to
`GET /api/stripe/connect/callback`. Configure these server environment variables:

```dotenv
CONSULTING_STRIPE_SECRET_KEY=sk_test_replace_with_your_consulting_platform_secret_key
STRIPE_CONNECT_CLIENT_ID=ca_replace_with_your_platform_client_id
STRIPE_CONNECT_REDIRECT_URI=https://quantumbeautygroup.com/api/stripe/connect/callback
```

Use the consulting platform account's secret key and Connect client ID from the
same Stripe account and mode (test or live). The Connect routes require
`CONSULTING_STRIPE_SECRET_KEY` and do not fall back to `STRIPE_SECRET_KEY`, which
is used by the site's subscription and billing features. Register the exact callback URL in your
[Stripe Connect OAuth settings](https://dashboard.stripe.com/settings/connect/onboarding-options/oauth).
For local testing, register and set
`http://localhost:3000/api/stripe/connect/callback` instead. Production uses HTTPS.

After setting or changing these variables, restart the local server or redeploy
the site, then begin a fresh flow at `/api/stripe/connect` to obtain a new code.

Send clients to `/api/stripe/connect` in their browser to begin authorization.
This route creates a random state token in an HttpOnly, SameSite=Lax cookie that
expires after ten minutes and redirects to Stripe. In production the cookie is
Secure and uses the `__Host-` prefix to prevent subdomain cookie injection. The
callback compares the returned state with the browser cookie before exchanging
the code, clears the cookie, logs only the connected account ID, and returns a
JSON success message. A direct Stripe authorization link bypassing the start
route will fail state validation. Start and callback must use the same host.

The token exchange uses the existing Stripe SDK and
[Stripe's OAuth token endpoint](https://docs.stripe.com/connect/oauth-reference#post-token)
with automatic retries disabled because authorization codes are single-use.
The callback contains a TODO for storing `stripe_user_id`; database persistence
and associating the connection with a verified consulting client remain to be
implemented when the consulting account model is defined.

## Organizations and the business dashboard

Users belong to organizations through the Supabase tables `Organizations` and
`OrganizationMembers`, and each membership has a role (`owner`, `admin`, or
`member`). The account page lists a user's organizations and roles.

The business dashboard at `/account/dashboard` is open only to owners, admins,
and members of the Quantum Beauty Group organization. Everyone else gets a 404,
and signed-out visitors are sent to sign in first. Setup:

1. The shared Blend IQ project already has migration
   `supabase/migrations/20261214045111_organization_access.sql`. On a matching
   database, apply it once to allow signed-in users to read their own memberships
   and associated organizations. The existing primary key on Organizations is
   spelled `oganization_id`. The app joins through the membership foreign key.
2. Set `QBG_ORGANIZATION_ID` to the Quantum Beauty Group organization's id,
   both locally and in Vercel:

   ```sql
   select oganization_id from "Organizations" where organization_name = 'Quantum Beauty Group';
   ```

   The organization is pinned by id, not by name. If the variable is unset,
   nobody can open the dashboard.

Access is enforced twice. In the app, every dashboard page, Server Action, and
Route Handler calls `requireBusinessDashboardAccess()`, and data reads go
through `getBusinessDashboardContext()` in `lib/business-dashboard.ts`. In the
database, membership and organization reads are subject to RLS. For future
dashboard tables, enable RLS and scope SELECT policies to authenticated users
with `public.can_view_business_dashboard(organization_id)`. This helper checks
the caller's role in the supplied organization.

### Locations and booth rentals

Apply `supabase/migrations/20261217040812_business_locations_and_booth_rentals.sql`
to the shared Supabase project after the organization access migration. It creates
the location, renter, rent, and contract records and the private contract PDF
bucket. Location records and booth rentals are limited to organization owners
through application checks and database policies.

In the **Locations** card, choose **Set up QBG Salon** to create the Evansville
location, or choose **Add a location**. The salon dashboard links to each renter's
contracts and rent payments. Rent is in USD, and uploaded PDFs can be up to
5 MB. Rent totals use Central Time and roll up to the business dashboard.

### Salon onboarding

Apply `supabase/migrations/20261221002913_salon_portal.sql` after the locations
migration when rolling out this version. It moves new renter creation to
**Business dashboard → Salon onboarding** (`/account/dashboard/salon`).
QBG owners and admins can invite stylists and booth renters. Set up a salon
location before inviting renters. Use the email on an existing rental record
at that location to retain its ledger and agreements.

Configure `NEXT_PUBLIC_SITE_URL` with the site's HTTPS origin and set the
SMTP variables and `CONTACT_FROM_EMAIL` for invitations. Setup links expire
after 24 hours. Resending replaces the old link. Existing QBG users accept
with their current password. Admin-set passwords are for new logins.
Archiving blocks salon access, including for signed-in users, and preserves
their shared QBG login and rental history. Restore a pending account and
choose **Resend link** to restart setup.

### Booth rent

Rent is collected only through Stripe subscriptions. Apply
`supabase/migrations/20261222022832_contract_rent_billing.sql` when deploying
this version. It replaces the manual rent ledger, and stops without changing
anything if that ledger has records.

1. An owner adds a contract on the renter's page and marks it signed. Its
   amount and schedule (weekly, biweekly or monthly) set the rent. Signing locks
   the dates, amount and schedule, and a renter can have one signed contract.
2. From the contract's start date, the renter opens **Account → Salon portal**
   (`/account/salon`) and sets up payments. The first charge is due at checkout,
   and that day sets the billing cycle.
3. Billing stops on the contract's end date, with a partial last period
   prorated by Stripe. Marking a contract **Ended** cancels its subscription
   immediately without a refund. To change the rent, end the contract and
   sign a new one. The renter then sets up payments again.

Archiving portal access does not end the contract or its payments.

Use QBG's `STRIPE_SECRET_KEY`. In the Stripe customer portal, enable
payment-method updates and invoice history, and disable plan switching. If
cancellation is enabled there, renters can stop paying before their contract
ends. Each renter gets a dedicated Stripe customer.

The signed `/api/stripe/webhook` endpoint in the same Stripe account needs:

- `checkout.session.completed` and `customer.subscription.updated`, to apply
  the contract's end date to the subscription.
- `invoice.paid`, `invoice.payment_failed`, `invoice.voided` and
  `invoice.marked_uncollectible`, to list rent on the renter's page. A failed
  renewal shows as unpaid, then overdue. Void or write off invoices in Stripe.

## Quality checks

- `npm run lint` checks Next.js, React, accessibility, and TypeScript rules.
- `npx tsc --noEmit` checks types.
- `npm run build` creates the production build.
- `npm test` runs all regression tests locally with mocked services.
- `npm run test:stripe-connect` checks OAuth state validation and the callback
  outcomes with a mocked Stripe SDK; it makes no live Stripe requests.

## Design system

Shared color, typography, radius, surface, and dark-mode values live in `app/globals.css`. Reusable interface primitives live in `components/ui`; compose those primitives instead of introducing one-off control styles.
