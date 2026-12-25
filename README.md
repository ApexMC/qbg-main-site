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

BlendIQ checkout uses the active USD monthly price with lookup key `pro_monthly`.
Keep the price in `lib/plan.ts` aligned with Stripe. Subscribe
`/api/stripe/webhook` to `checkout.session.completed`,
`customer.subscription.updated`, `customer.subscription.deleted`, and `invoice.paid`.
Keep the Supabase service key on the server for verified webhook writes and
salon account administration and billing. The shared `Subscriptions` table
has a unique constraint on `user_id`.

### Payments stay on this site

Customers pay and manage billing without leaving the site. Do not redirect to
Stripe-hosted Checkout, the customer portal or hosted invoice pages.

- `components/checkout/CheckoutForm.tsx` renders a Checkout Session
  (`ui_mode: "custom"`) in place for BlendIQ Pro and booth rent.
- `/account/billing` and `/account/salon/billing` replace the customer portal.
  Both use `lib/self-service-billing.ts` for payment methods, invoices, billing
  details and canceling a BlendIQ plan.

Set `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to the publishable key from the same
Stripe account and mode as `STRIPE_SECRET_KEY`. It is built into the browser
code, so rebuild after changing it. Without it, checkout does not open. Register
the site's domain under
[payment method domains](https://dashboard.stripe.com/settings/payment_method_domains)
to offer Apple Pay, Google Pay and Link in the form.

Amazon Pay, Cash App, crypto and Klarna finish on another site, so
`app/api/checkout/route.ts` leaves them out. Add any other redirect-based method
to that list before enabling it in Stripe.

`stripe`, `@stripe/stripe-js` and `@stripe/react-stripe-js` must target the same
Stripe API release. Upgrade them together.

## Consulting: Stripe Connect OAuth

This is the one flow that leaves the site. Clients must sign in and approve
access on Stripe's own domain, which cannot be embedded.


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
`OrganizationMembers`, which are also BlendIQ's teams. Each membership has a role:
`owner`, `admin` (shown as Manager), `front_desk`, `stylist` or `booth_renter`.
`member` is from before teams and can't be given to anyone new. The account page
lists a user's organizations, their roles, and invitations waiting for them.

### Members and roles

The owner and managers of any organization open **Account → Members and roles**
(`/account/organizations/[organizationId]`) to invite people, change their roles
and remove them. Only the owner can choose managers or hand the organization over.

The page calls the database functions added by BlendIQ's `teams` migration
(`20261225035954` in the shared Supabase project) as the signed-in person. Those
functions check the caller's role and make every change, so don't write to the
tables directly. Keep the rules and descriptions in `lib/organization-roles.ts`
the same as theirs.

- Invitations are open for 14 days. The person accepts on their account page or in
  BlendIQ, signed in with the address that was invited.
- A role that opens someone's calendar to the team waits until they accept it.
- Salon portal logins (`salon_accounts`) are a separate list. Changing someone in
  one doesn't change them in the other.

The page emails invitations and role offers with the same SMTP variables and
`CONTACT_FROM_EMAIL` as salon invitations. Anyone with a BlendIQ login can create an
organization, so the database limits these emails, over any 24 hours, to 3 for one
address, 20 from one person and 200 in total. An invitation over a limit is still
saved, and the page asks its sender to pass it on. Invitations sent from the BlendIQ
app aren't emailed by this site.

The shared Blend IQ project already has the limits, from
`supabase/migrations/20261225060029_invitation_emails.sql`. On a matching database,
apply it after `teams`. Without it, nothing is emailed.

### Business dashboard

The business dashboard at `/account/dashboard` is open only to owners, admins,
and members of the Quantum Beauty Group organization. Everyone else gets a 404,
including its front desk, stylists and booth renters, and signed-out visitors are
sent to sign in first. Setup:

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
migration when rolling out this version. It moves new renter creation to the
salon onboarding page (`/account/dashboard/salon`). Owners reach it by opening a
salon in **Locations** and choosing **Onboard a booth renter**. The page accepts
QBG owners and admins, who can invite stylists and booth renters, but admins
can't open locations, so they need the direct URL. Set up a salon location
before inviting renters. Use the email on an existing rental record
at that location to retain its ledger and agreements.

Configure `NEXT_PUBLIC_SITE_URL` with the site's HTTPS origin and set the
SMTP variables and `CONTACT_FROM_EMAIL` for invitations. Setup links expire
after 24 hours. Resending replaces the old link. Existing QBG users accept
with their current password. Admin-set passwords are for new logins.
Archiving blocks salon access, including for signed-in users, and preserves
their shared QBG login and rental history. Restore a pending account and
choose **Resend link** to restart setup.

### Booth rent

Rent is billed through Stripe subscriptions and paid by card or in cash. Apply
`supabase/migrations/20261222022832_contract_rent_billing.sql` when deploying
this version. It replaces the manual rent ledger, and stops without changing
anything if that ledger has records.

Then apply `supabase/migrations/20261222032642_contract_signing.sql`. It stores
renters' signatures and must be in place before this version is deployed.
Apply `supabase/migrations/20261222035214_cash_rent.sql` before deploying as well.
It adds the cash records that the dashboard reads.

1. An owner adds a contract on the renter's page. Keep it a **Draft** while
   attaching the PDF, then mark it **Sent**. Its amount and schedule (weekly,
   biweekly or monthly) set the rent. No email goes out, so let the renter know.
2. The renter opens **Account → Salon portal** (`/account/salon`), reviews the
   terms and PDF, and signs by typing their name. If the owner changed either
   one in the meantime, the renter has to review it again. Signing locks the
   dates, amount, schedule and PDF, and a renter can have one signed contract.
   For a contract signed on paper, mark it **Signed** and enter the date instead.
3. From the contract's start date, the renter sets up payments on the same page.
   The first charge is due at checkout, and that day sets the billing cycle.
4. Billing stops on the contract's end date, with a partial last period
   prorated by Stripe. Marking a contract **Ended** cancels its subscription
   immediately without a refund. To change the rent, end the contract and
   sign a new one. The renter then sets up payments again.

Archiving portal access does not end the contract or its payments.

#### Cash rent

An owner opens the renter's page and chooses **Collect rent in cash** once the
signed contract has started. The renter does not need to use the portal, but must
be on the salon roster. For a new renter the first rent is due that day. A renter
already paying by card keeps their billing dates, and the card is no longer charged.

Stripe still creates every invoice on the contract's schedule, but charges and
emails nothing. When the cash arrives, the owner chooses **Record cash payment** on
the invoice and enters the date received. This also works for a card renter's
unpaid invoice. It records the full amount only. **Received this month** counts
the date received and shows how much of it was cash.

Before using cash rent, open **Settings > Billing > Subscriptions and emails** in
Stripe. Under **Manage invoices sent to customers**, leave past-due subscriptions
and invoices as they are. If Stripe cancels a subscription because cash is late,
that renter's rent stops being invoiced.

A cash payment cannot be undone in the dashboard, and the rent ledger treats paid
invoices as final. Paying an invoice outside Stripe from the Stripe Dashboard is
also listed as cash, without a record of who took it.

Renters see what they owe in the portal, and can download each invoice once it is
paid. To return to card payments, the renter adds a card under **Manage booth rent**
and agrees to automatic charges.

Use QBG's `STRIPE_SECRET_KEY`. Renters pay and manage billing on this site at
`/account/salon` and `/account/salon/billing`. They cannot cancel there, because
rent follows the signed contract. Each renter gets a dedicated Stripe customer.

The signed `/api/stripe/webhook` endpoint in the same Stripe account needs:

- `invoice.created`, to list cash rent as soon as it is due.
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
