import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { afterEach, beforeEach, mock, test } from "node:test";
import ts from "typescript";

// Transpile each module in isolation so tests can replace the external adapters
// without modifying the loader, contacting Supabase, sending mail or charging a card.
const load = createRequire(import.meta.url);
function importTS(file, dependencies = {}) {
  const { outputText } = ts.transpileModule(fs.readFileSync(new URL("../" + file, import.meta.url), "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const exports = {};
  const resolve = (name) => (Object.hasOwn(dependencies, name) ? dependencies[name] : load(name));
  new Function("exports", "require", outputText)(exports, resolve);
  return exports;
}
const { parseContact, limits, spamTrap } = importTS("lib/contact.ts");
const contact = { name: "Sam", email: "sam@example.org", subject: "Booking", message: "Line 1\nLine 2" };
const site = "https://site.example";
const post = (body, headers = {}) =>
  new Request(site, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
const original = { ...process.env };

beforeEach(() => {
  Object.assign(process.env, {
    STRIPE_SECRET_KEY: "sk_test_example",
    STRIPE_WEBHOOK_SECRET: "whsec_example",
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_example",
    NEXT_PUBLIC_SUPABASE_URL: "https://db.example",
    SUPABASE_SERVICE_ROLE_KEY: "test",
    SMTP_HOST: "smtp.example",
    SMTP_PORT: "587",
    SMTP_USER: "test",
    SMTP_PASS: "test",
    CONTACT_FROM_EMAIL: "site@example.org",
    CONTACT_TO_EMAIL: "team@example.org",
  });
});
afterEach(() => {
  for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key];
  Object.assign(process.env, original);
  mock.restoreAll();
});

// Exercise the actual head script, including its ability to run without imports.
const { christmasThemeScript } = importTS("lib/christmas-theme.ts");
const runThemeScript = new Function("localStorage", "Date", christmasThemeScript);
function visitWithTheme(storage, time) {
  runThemeScript({
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  }, { now: () => Date.parse(time), parse: Date.parse });
}

test("Christmas takes precedence once and expires at local midnight on January 5", () => {
  for (const initial of [undefined, "light", "dark", "system"]) {
    const storage = new Map(initial ? [["theme", initial]] : []);
    visitWithTheme(storage, "2026-12-14T12:00:00");
    assert.equal(storage.get("theme"), "christmas");
    visitWithTheme(storage, "2027-01-04T23:59:59.999");
    assert.equal(storage.get("theme"), "christmas");
    visitWithTheme(storage, "2027-01-05T00:00:00");
    assert.deepEqual(Object.fromEntries(storage), { theme: initial ?? "system" });
  }
});

test("new theme choices survive reloads and the Christmas cutoff", () => {
  for (const selection of ["light", "dark", "system"]) {
    const storage = new Map([["theme", "light"]]);
    visitWithTheme(storage, "2026-12-20T09:00:00");
    storage.set("theme", selection);
    visitWithTheme(storage, "2026-12-21T12:00:00");
    assert.equal(storage.get("theme"), selection);
    visitWithTheme(storage, "2027-01-06T12:00:00");
    assert.deepEqual(Object.fromEntries(storage), { theme: selection });
  }
});

test("snow follows both corner radii and icicles stay on the supported span", () => {
  const { snowProfile } = importTS("components/theme/snowbank.ts");
  for (const [width, left, right] of [[289, 24.5, 24.5], [350, 31, 19], [1440, 0, 0]]) {
    for (let seed = 1; seed <= 12; seed++) {
      const { points, icicles } = snowProfile(width, left, right, seed);
      assert.ok(icicles.length > 0);
      for (const { x, r } of icicles) assert.ok(x - r >= left && x + r <= width - right);
      for (const { x, y } of points) {
        if (x < left) assert.ok(Math.abs(Math.hypot(x - left, y - left) - left) < 1e-6);
        else if (x > width - right) assert.ok(Math.abs(Math.hypot(x - width + right, y - right) - right) < 1e-6);
        else assert.equal(y, 0);
      }
    }
  }
});

test("contact fields reject non-strings, blanks, oversized values and multi-address headers", () => {
  assert.deepEqual(parseContact({ ...contact, name: " Sam " }), contact);
  for (const key of Object.keys(limits)) {
    for (const bad of [null, {}, [], true, "  ", "a".repeat(limits[key] + 1)]) {
      assert.equal(parseContact({ ...contact, [key]: bad }), null);
    }
  }
  for (const email of ["bad", "a@b.com,c@d.com", "a@b@c.com"])
    assert.equal(parseContact({ ...contact, email }), null);
  assert.equal(parseContact({ ...contact, subject: "Request\r\nOther" }), null);
});

test("contact endpoint validates the request and keeps the recipient server-controlled", async () => {
  const sendMail = mock.fn(async () => ({}));
  const { POST } = importTS("app/api/contact/route.ts", {
    "@/lib/contact": { parseContact, spamTrap },
    nodemailer: { createTransport: () => ({ sendMail }) },
  });
  assert.equal((await POST(post(contact, { "content-type": "text/plain" }))).status, 415);
  assert.equal((await POST(post(contact, { "content-length": "99999" }))).status, 413);
  assert.equal((await POST(post({}))).status, 400);
  const spam = await POST(post({ ...contact, [spamTrap]: "Buy now" }));
  assert.equal(spam.status, 400);
  assert.match((await spam.json()).error, /support@quantumbeautygroup\.com/);
  assert.equal(sendMail.mock.callCount(), 0);
  assert.equal((await POST(post({ ...contact, [spamTrap]: "" }))).status, 200);
  sendMail.mock.resetCalls();
  assert.equal((await POST(post({ ...contact, to: "other@example.org" }))).status, 200);
  const mail = sendMail.mock.calls[0].arguments[0];
  assert.equal(mail.to, process.env.CONTACT_TO_EMAIL);
  assert.equal(mail.replyTo, contact.email);
  assert.ok(mail.text.endsWith(contact.message));
});

const account = {
  user: { id: "user-1", email: "sam@example.org" },
  customerId: "cus_1",
  hasSubscription: false,
};
const price = {
  id: "price_1",
  lookup_key: "pro_monthly",
  unit_amount: 1899,
  currency: "usd",
  recurring: { interval: "month", interval_count: 1 },
};
function billingRoute(file, user, services) {
  return importTS("app/api/" + file + "/route.ts", {
    "@/lib/plan": importTS("lib/plan.ts"),
    "@/lib/billing": { getBillingAccount: async () => user },
    "@/lib/seo": { SITE_URL: site },
    stripe: class {
      constructor() {
        return services;
      }
    },
    "@supabase/supabase-js": { createClient: () => services.db },
    "@/lib/salon/rent": { syncRentBilling: services?.syncRentBilling, syncRentInvoice: services?.syncRentInvoice },
  }).POST;
}
test("checkout rejects missing users, invalid plans, mismatched prices and duplicate subscriptions", async () => {
  const plan = { lookupKey: "pro_monthly" };
  assert.equal((await billingRoute("checkout", null)(post(plan))).status, 401);
  assert.equal((await billingRoute("checkout", account)(post({ lookupKey: "other" }))).status, 400);
  assert.equal(
    (await billingRoute("checkout", { ...account, hasSubscription: true })(post(plan))).status,
    409,
  );
  const create = mock.fn();
  const services = {
    prices: { list: async () => ({ data: [{ ...price, unit_amount: 2999 }] }) },
    checkout: { sessions: { create } },
  };
  assert.equal((await billingRoute("checkout", account, services)(post(plan))).status, 503);
  assert.equal(create.mock.callCount(), 0);
});
test("checkout opens an on-site session for the authenticated account", async () => {
  const create = mock.fn(async () => ({ client_secret: "cs_test_secret" }));
  const services = {
    prices: { list: async () => ({ data: [price] }) },
    checkout: { sessions: { create } },
  };
  const subscribe = () => billingRoute("checkout", account, services)(post({ lookupKey: "pro_monthly", customer: "other" }));
  const response = await subscribe();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { clientSecret: "cs_test_secret" });
  const checkout = create.mock.calls[0].arguments[0];
  assert.equal(checkout.client_reference_id, account.user.id);
  assert.equal(checkout.customer, account.customerId);
  assert.equal(checkout.ui_mode, "custom");
  assert.equal(checkout.return_url, site + "/blend-iq/success?session_id={CHECKOUT_SESSION_ID}");
  assert.equal(checkout.success_url, undefined);
  // Methods that finish on another site are not offered.
  for (const method of ["amazon_pay", "cashapp", "crypto", "klarna"])
    assert.ok(checkout.excluded_payment_method_types.includes(method));

  // Without the browser key nobody could finish paying, so no session is opened.
  delete process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  mock.method(console, "error", () => {});
  assert.equal((await subscribe()).status, 500);
  assert.equal(create.mock.callCount(), 1);
});

const myRent = "cus_rent";
// Run lib/self-service-billing.ts for a signed-in person against a fake Stripe client.
function selfService(stripe, { user = account.user, billing = { ...account, subscriptionId: "sub_1" } } = {}) {
  return importTS("lib/self-service-billing.ts", {
    "server-only": {},
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/billing": { getBillingAccount: async () => user && billing },
    "@/lib/salon/rent": {
      rentCustomer: async () => ({ stripe, customer: myRent, subscription: stripe.rentSubscription ?? (async () => null) }),
    },
    stripe: class {
      constructor() {
        return stripe;
      }
    },
  });
}

test("billing pages only act on the signed-in person's own customer", async () => {
  const update = mock.fn(async () => ({}));
  const stripe = {
    invoices: { retrieve: async (id) => ({
      id, customer: "cus_other", status: "open", invoice_pdf: "https://stripe.example/pdf", confirmation_secret: { client_secret: "secret" },
    }) },
    setupIntents: { retrieve: async () => ({ customer: "cus_other", status: "succeeded", payment_method: "pm_1" }) },
    customers: { update }, subscriptions: { update },
  };
  const fetched = mock.method(globalThis, "fetch", async () => assert.fail("PDF must not be requested"));
  for (const scope of ["blendiq", "rent"]) {
    const billing = selfService(stripe);
    await assert.rejects(billing.openInvoicePayment(scope, "in_1"), /not found/);
    await assert.rejects(billing.getInvoicePdf(scope, "in_1"), /not found/);
    await assert.rejects(billing.getInvoicePdf(scope, "../customers"), /Invalid/);
    await assert.rejects(billing.finishCardSetup(scope, "seti_1"), /incomplete/);
  }
  const signedOut = selfService(stripe, { user: null });
  for (const scope of ["blendiq", "rent", "other"]) {
    assert.equal(await signedOut.getBillingOverview(scope), null);
    await assert.rejects(signedOut.createCardSetup(scope), /No billing account/);
  }
  await assert.rejects(selfService(stripe).createCardSetup("other"), /No billing account/);
  assert.equal(update.mock.callCount() + fetched.mock.callCount(), 0);
});

test("a new payment method is collected without redirects and used for renewals", async () => {
  const create = mock.fn(async () => ({ client_secret: "seti_secret" }));
  const updated = [];
  const subscription = { id: "sub_1", status: "past_due" };
  const intent = { customer: account.customerId, status: "requires_payment_method", payment_method: null };
  const { createCardSetup, finishCardSetup } = selfService({
    setupIntents: { create, retrieve: async () => intent },
    subscriptions: { retrieve: async () => subscription, update: async (...args) => updated.push(args) },
    customers: { update: async (...args) => updated.push(args) },
  });
  assert.equal(await createCardSetup("blendiq"), "seti_secret");
  assert.equal(await createCardSetup("rent"), "seti_secret");
  const [plan, rent] = create.mock.calls.map((call) => call.arguments[0]);
  assert.equal(plan.customer, account.customerId);
  assert.deepEqual(plan.automatic_payment_methods, { enabled: true, allow_redirects: "never" });
  assert.equal(rent.customer, myRent);
  assert.deepEqual(rent.payment_method_types, ["card"]);

  await assert.rejects(finishCardSetup("blendiq", "seti_1"), /incomplete/);
  assert.equal(updated.length, 0);
  Object.assign(intent, { status: "succeeded", payment_method: "pm_new" });
  await finishCardSetup("blendiq", "seti_1");
  assert.deepEqual(updated, [
    [account.customerId, { invoice_settings: { default_payment_method: "pm_new" } }],
    ["sub_1", { default_payment_method: "pm_new" }],
  ]);
  // An ended plan has no renewals to update.
  subscription.status = "canceled";
  await finishCardSetup("blendiq", "seti_1");
  assert.equal(updated.length, 3);
});

test("leftover cash rent is not reported as a declined card", async () => {
  const subscription = { id: "sub_rent", status: "past_due", collection_method: "charge_automatically", items: { data: [] } };
  const invoice = (id, status, collection_method) => ({ id, status, collection_method, total: 65000, amount_remaining: 65000, created: 1 });
  let invoices = [];
  const { getBillingOverview } = selfService({
    rentSubscription: async () => subscription,
    customers: { retrieve: async () => ({ invoice_settings: {} }) },
    invoices: { list: async () => ({ data: invoices }) },
  });
  const owesCash = async () => (await getBillingOverview("rent")).subscription.owesCash;
  assert.equal(await owesCash(), false);
  // Card invoices that are already paid don't matter.
  invoices = [invoice("in_card", "paid", "charge_automatically"), invoice("in_cash", "open", "send_invoice")];
  assert.equal(await owesCash(), true);
  // Once a card is declined too, that is what the renter needs to fix.
  invoices = [invoice("in_card", "open", "charge_automatically"), invoice("in_cash", "open", "send_invoice")];
  assert.equal(await owesCash(), false);
  invoices = [invoice("in_cash", "paid", "send_invoice")];
  assert.equal(await owesCash(), false);
});

test("cash rent moves to card payments only when the renter agreed to it", async () => {
  const updated = [];
  const subscription = { id: "sub_rent", status: "active", collection_method: "send_invoice" };
  const { finishCardSetup } = selfService({
    setupIntents: { retrieve: async () => ({ customer: myRent, status: "succeeded", payment_method: "pm_new" }) },
    rentSubscription: async () => subscription,
    subscriptions: { update: async (...args) => updated.push(args) },
    customers: { update: async () => ({}) },
  });
  await finishCardSetup("rent", "seti_1");
  await finishCardSetup("rent", "seti_1", true);
  // Someone already paying by card just replaces it.
  subscription.collection_method = "charge_automatically";
  await finishCardSetup("rent", "seti_1", true);
  assert.deepEqual(updated, [
    ["sub_rent", { default_payment_method: "pm_new" }],
    ["sub_rent", { default_payment_method: "pm_new", collection_method: "charge_automatically" }],
    ["sub_rent", { default_payment_method: "pm_new" }],
  ]);
});

test("an open invoice is paid with the method Stripe would charge next", async () => {
  const invoice = { id: "in_1", customer: account.customerId, status: "open", confirmation_secret: { client_secret: "pi_secret" } };
  const subscription = { id: "sub_1", status: "past_due", default_payment_method: "pm_plan" };
  const customer = { invoice_settings: { default_payment_method: "pm_customer" } };
  const { openInvoicePayment } = selfService({
    invoices: { retrieve: async () => invoice },
    subscriptions: { retrieve: async () => subscription },
    customers: { retrieve: async () => customer },
  });
  const open = () => openInvoicePayment("blendiq", "in_1");
  assert.deepEqual(await open(), { clientSecret: "pi_secret", paymentMethod: "pm_plan" });
  // Once a plan ends only the customer's method can still be updated.
  subscription.status = "canceled";
  assert.equal((await open()).paymentMethod, "pm_customer");
  customer.invoice_settings.default_payment_method = null;
  subscription.default_payment_method = null;
  await assert.rejects(open(), /No saved payment method/);
  invoice.status = "paid";
  await assert.rejects(open(), /not payable/);
});

test("plans end after the paid period and rent cannot be canceled by the renter", async () => {
  const updated = [];
  const subscription = {
    id: "sub_1", status: "active", cancel_at: null, cancel_at_period_end: false,
    items: { data: [{ current_period_end: 1800000000, price: { unit_amount: 1899, recurring: { interval: "month", interval_count: 1 } } }] },
  };
  const { getBillingOverview, setPlanCancellation } = selfService({
    subscriptions: { retrieve: async () => subscription, update: async (...args) => updated.push(args) },
    rentSubscription: async () => subscription,
    customers: { retrieve: async () => ({ invoice_settings: {} }) },
    invoices: { list: async () => ({ data: [
      { id: "in_draft", status: "draft", total: 1, amount_remaining: 1, created: 3 },
      { id: "in_open", status: "open", total: 1899, amount_remaining: 899, created: 2 },
      { id: "in_paid", status: "paid", total: 1899, amount_remaining: 0, created: 1 },
    ] }) },
  });
  const plan = await getBillingOverview("blendiq");
  assert.deepEqual(plan.subscription, {
    status: "active", cents: 1899, schedule: "every month", until: 1800000000, ending: false, canCancel: true, cash: false, owesCash: false,
  });
  assert.deepEqual(plan.invoices.map(({ id, due }) => [id, due]), [["in_open", 899], ["in_paid", 0]]);
  assert.equal((await getBillingOverview("rent")).subscription.canCancel, false);
  subscription.collection_method = "send_invoice";
  assert.equal((await getBillingOverview("rent")).subscription.cash, true);
  assert.equal((await getBillingOverview("blendiq")).subscription.cash, false);
  // Rent that stops at midnight after June 30 ends on June 30, not July 1.
  const midnight = Date.parse("2099-07-01T05:00:00Z") / 1000;
  subscription.cancel_at = midnight;
  assert.equal((await getBillingOverview("rent")).subscription.until, midnight - 1);

  await setPlanCancellation(true, "too_expensive");
  await setPlanCancellation(true, "made_up");
  subscription.cancel_at_period_end = true;
  await setPlanCancellation(false, null);
  Object.assign(subscription, { cancel_at_period_end: false, cancel_at: 1800000000 });
  await setPlanCancellation(false, null);
  assert.deepEqual(updated, [
    ["sub_1", { cancel_at_period_end: true, cancellation_details: { feedback: "too_expensive" } }],
    ["sub_1", { cancel_at_period_end: true }],
    ["sub_1", { cancel_at_period_end: false }],
    ["sub_1", { cancel_at: "" }],
  ]);
  subscription.status = "canceled";
  await assert.rejects(setPlanCancellation(false, null), /No active plan/);
});

test("invoice PDFs download from this site and hide every failure as not found", async () => {
  mock.method(globalThis, "fetch", async (url) => {
    assert.equal(url, "https://stripe.example/pdf");
    return new Response("%PDF", { headers: { "set-cookie": "stripe=1" } });
  });
  const billing = selfService({
    invoices: { retrieve: async (id) => ({ id, customer: account.customerId, number: 'QBG"-001', invoice_pdf: "https://stripe.example/pdf" }) },
  });
  const { GET } = importTS("app/account/billing/invoices/[scope]/[invoiceId]/route.ts", { "@/lib/self-service-billing": billing });
  const get = (scope, invoiceId) => GET(new Request(site), { params: Promise.resolve({ scope, invoiceId }) });
  const response = await get("blendiq", "in_1");
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "%PDF");
  assert.equal(response.headers.get("content-disposition"), 'attachment; filename="QBG-001.pdf"');
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  assert.equal(response.headers.get("set-cookie"), null);
  for (const [scope, id] of [["rent", "in_1"], ["other", "in_1"], ["blendiq", "sub_1"]])
    assert.equal((await get(scope, id)).status, 404);
});

test("checkout phone numbers are normalized before Stripe sees them", () => {
  const { toE164 } = importTS("lib/phone.ts");
  for (const value of ["(812) 555-0100", "1-812-555-0100", "+1 812 555 0100"]) assert.equal(toE164(value), "+18125550100");
  assert.equal(toE164("+44 20 7946 0958"), "+442079460958");
  for (const value of ["", "555-0100", "112 555 0100", "+", "+0123456789"]) assert.equal(toE164(value), null);
});

test("no page sends customers to a Stripe-hosted session", () => {
  const files = ["app", "components", "lib", "utils"].flatMap((directory) =>
    fs.readdirSync(new URL("../" + directory, import.meta.url), { recursive: true })
      .filter((name) => /\.tsx?$/.test(name)).map((name) => `${directory}/${name}`));
  assert.ok(files.length > 50);
  for (const file of files) {
    const source = fs.readFileSync(new URL("../" + file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /billingPortal|hosted_invoice_url|success_url|cancel_url|session\.url/, file);
  }
});

test("webhook requires both a signing secret and a valid signature before database access", async () => {
  const handler = billingRoute("stripe/webhook", null, {
    webhooks: {
      constructEvent() {
        throw new Error("invalid");
      },
    },
  });
  assert.equal((await handler(post({}))).status, 400);
  assert.equal((await handler(post({}, { "stripe-signature": "invalid" }))).status, 400);
  delete process.env.STRIPE_WEBHOOK_SECRET;
  assert.equal((await handler(post({}, { "stripe-signature": "invalid" }))).status, 503);
});
test("webhook maps completed sessions to the unique user row and scopes later events to the subscription", async () => {
  const upsert = mock.fn(async () => ({ error: null }));
  const eq = mock.fn(async () => ({ error: null }));
  const event = {
    type: "checkout.session.completed",
    data: { object: { client_reference_id: account.user.id, subscription: "sub_1", mode: "subscription" } },
  };
  const services = {
    webhooks: { constructEvent: () => event },
    subscriptions: {
      retrieve: async (id) => ({
        id,
        customer: account.customerId,
        status: "active",
        items: { data: [{ price, current_period_end: 1234567890 }] },
      }),
    },
    db: {
      from(table) {
        assert.equal(table, "Subscriptions");
        return { upsert, update: () => ({ eq }) };
      },
    },
  };
  const handler = billingRoute("stripe/webhook", null, services);
  const notify = () => handler(post({}, { "stripe-signature": "test" }));
  assert.equal((await notify()).status, 200);
  const [row, options] = upsert.mock.calls[0].arguments;
  assert.equal(row.user_id, account.user.id);
  assert.equal(row.stripe_subscription_id, "sub_1");
  assert.equal(row.stripe_customer_id, account.customerId);
  assert.equal(options.onConflict, "user_id");
  event.type = "customer.subscription.deleted";
  event.data.object = { id: "sub_old" };
  assert.equal((await notify()).status, 200);
  assert.deepEqual(eq.mock.calls[0].arguments, ["stripe_subscription_id", "sub_old"]);
  assert.equal(upsert.mock.callCount(), 1);
});

test("salon invitations omit the password and immediate sign-in validates the admin's password", async () => {
  const { createClient } = load("@supabase/supabase-js");
  const service = createClient("https://db.example", "mock");
  const location = "00000000-0000-4000-8000-000000000001";
  const logins = [];
  const saved = [];
  mock.method(globalThis, "fetch", async (url, request) => {
    const path = new URL(url).pathname;
    if (path === "/rest/v1/business_locations") return Response.json([{ id: location }]);
    if (path === "/rest/v1/salon_accounts") {
      if (request.method === "GET") return Response.json([]);
      saved.push(JSON.parse(request.body));
      return Response.json({ id: "salon-id" });
    }
    assert.equal(path, "/auth/v1/admin/users");
    const login = JSON.parse(request.body);
    logins.push(login);
    if ("password" in login && (!/[A-Z]/.test(login.password) || !/[^A-Za-z0-9]/.test(login.password))) {
      return Response.json({ error_code: "weak_password", message: "Password requirements not met" }, { status: 422 });
    }
    return Response.json(account.user);
  });
  const invitePending = mock.fn(async () => ({ error: "Email delivery failed. Choose Resend link." }));
  const { createSalonAccount } = importTS("app/account/dashboard/salon/actions.ts", {
    "next/cache": { revalidatePath() {} },
    "@/lib/booth-rentals": importTS("lib/booth-rentals.ts"),
    "@/lib/business-dashboard": {},
    "@/lib/business-locations": { locationPath: () => "/salon" },
    "@/lib/salon/access": {
      requireSalonManager: async () => ({ organizationId: "qbg", supabase: service }),
      salonService: () => service,
    },
    "@/lib/salon/invitations": { invitePending },
    "@/lib/salon/password": importTS("lib/salon/password.ts"),
  });
  const form = new FormData();
  form.set("first_name", "Sam");
  form.set("last_name", "Gray");
  form.set("email", account.user.email);
  form.set("role", "booth_renter");
  form.set("location_id", location);
  form.set("method", "email");
  const invitation = await createSalonAccount({}, form);
  assert.equal("password" in logins[0], false);
  assert.equal(logins[0].email_confirm, false);
  assert.equal(logins[0].app_metadata.qbg_salon_invite, "qbg");
  assert.equal(saved[0].activated_at, null);
  assert.equal(saved[0].location_id, location);
  assert.deepEqual(invitePending.mock.calls[0].arguments, ["qbg", "salon-id"]);
  assert.match(invitation.error, /Resend link/);

  form.set("method", "password");
  form.set("password", "lowercase123");
  form.set("confirm", "lowercase123");
  assert.match((await createSalonAccount({}, form)).error, /uppercase/);
  assert.equal(saved.length, 1);
  form.set("password", "Stronger123!");
  form.set("confirm", "Stronger123!");
  assert.ok((await createSalonAccount({}, form)).success);
  assert.equal(logins[2].password, "Stronger123!");
  assert.equal(logins[2].email_confirm, true);
  assert.ok(saved[1].activated_at);
  assert.equal(invitePending.mock.callCount(), 1);
});

// Run lib/mail.ts against a fake mail server.
const mailer = (sendMail) =>
  importTS("lib/mail.ts", { "server-only": {}, nodemailer: { createTransport: () => ({ sendMail }) } });

test("setup links survive delivery errors, rotate, expire and allow only one password write", async () => {
  const org = "qbg";
  process.env.QBG_ORGANIZATION_ID = org;
  const row = { id: "salon-id", user_id: account.user.id, email: account.user.email, status: "pending" };
  const user = { ...account.user, app_metadata: { qbg_salon_invite: org } };
  const { createClient } = load("@supabase/supabase-js");
  const service = createClient("https://db.example", "mock");
  mock.method(service.auth.admin, "getUserById", async () => ({ data: { user } }));
  const update = mock.method(service.auth.admin, "updateUserById", async () => ({ data: { user } }));
  mock.method(globalThis, "fetch", async (url, request) => {
    const params = new URL(url).searchParams;
    const hash = params.get("setup_hash");
    const expiry = params.get("setup_expires_at");
    if ((hash && hash !== "eq." + row.setup_hash) || (expiry && row.setup_expires_at <= expiry.slice(3)))
      return Response.json(request.method === "PATCH" ? null : []);
    if (request.method === "PATCH") Object.assign(row, JSON.parse(request.body));
    return Response.json(request.method === "PATCH" ? row : [row]);
  });
  const access = { PORTAL_PATH: "/account/salon", salonService: () => service };
  const mail = [];
  const invitations = importTS("lib/salon/invitations.ts", {
    "server-only": {}, "@/lib/salon/access": access, "@/lib/seo": { SITE_URL: site },
    "@/lib/mail": mailer(async (message) => {
      mail.push(message);
      if (mail.length === 1) throw new Error("Delivery failed");
      return { accepted: [row.email] };
    }),
  });
  const { finishSetup } = importTS("app/account/salon/setup/actions.ts", {
    "@/lib/salon/access": access, "@/lib/salon/invitations": invitations,
    "@/lib/salon/password": importTS("lib/salon/password.ts"),
    "@/app/supabase/server": async () => ({ auth: { signInWithPassword: async () => ({ data: { user } }) } }),
    "next/navigation": { redirect(url) { throw new Error("redirect " + url); } },
  });
  const send = () => invitations.invitePending(org, row.id);
  assert.match((await send()).error, /Resend link/);
  assert.equal(row.delivery, "failed");
  assert.equal(row.status, "pending");
  const firstHash = row.setup_hash;
  assert.ok((await send()).success);
  assert.notEqual(row.setup_hash, firstHash);
  assert.equal(row.delivery, "sent");
  assert.match(mail[1].html, /QUANTUM BEAUTY GROUP/);
  const form = new FormData();
  form.set("password", "example-password");
  form.set("confirm", "example-password");
  const token = (message) => message.text.match(/#setup=([a-f0-9]{64})/)[1];
  form.set("token", token(mail[0]));
  assert.match((await finishSetup({}, form)).error, /expired/);
  form.set("token", token(mail[1]));
  assert.equal(row.setup_hash, invitations.setupHash(form.get("token")));
  const expires = row.setup_expires_at;
  row.setup_expires_at = new Date(0).toISOString();
  assert.match((await finishSetup({}, form)).error, /expired/);
  row.setup_expires_at = expires;
  form.set("confirm", "typo");
  assert.match((await finishSetup({}, form)).error, /match/);
  assert.equal(update.mock.callCount(), 0);
  form.set("confirm", "example-password");
  const attempts = await Promise.allSettled([finishSetup({}, form), finishSetup({}, form)]);
  assert.equal(attempts.filter((result) => result.reason?.message === "redirect /account/salon").length, 1);
  assert.equal(update.mock.callCount(), 1);
  assert.equal(row.setup_hash, null);
  assert.ok(row.activated_at);
  assert.match((await finishSetup({}, form)).error, /expired/);
});

test("rent invoice events update the rent ledger and never a BlendIQ subscription", async () => {
  const parent = { subscription_details: { metadata: { qbg_contract: "contract-1" } } };
  const invoice = { id: "in_rent", parent, collection_method: "charge_automatically" };
  const event = { data: { object: invoice } };
  const syncRentInvoice = mock.fn(async () => {});
  const handler = billingRoute("stripe/webhook", null, {
    webhooks: { constructEvent: () => event }, syncRentInvoice,
    db: { from() { assert.fail("Rent must not update Subscriptions"); } },
  });
  const notify = async (type) => {
    event.type = type;
    return (await handler(post({}, { "stripe-signature": "test" }))).status;
  };
  for (const type of ["invoice.paid", "invoice.payment_failed", "invoice.voided", "invoice.marked_uncollectible"])
    assert.equal(await notify(type), 200);
  assert.deepEqual(syncRentInvoice.mock.calls.map((call) => call.arguments), Array(4).fill(["in_rent"]));

  // A new card invoice waits for Stripe to try the card. A cash invoice is due right away.
  assert.equal(await notify("invoice.created"), 200);
  assert.equal(syncRentInvoice.mock.callCount(), 4);
  invoice.collection_method = "send_invoice";
  assert.equal(await notify("invoice.created"), 200);
  assert.equal(syncRentInvoice.mock.callCount(), 5);

  // BlendIQ invoices are ignored, and failures ask Stripe to retry.
  invoice.parent = null;
  assert.equal(await notify("invoice.paid"), 200);
  assert.equal(syncRentInvoice.mock.callCount(), 5);
  invoice.parent = parent;
  syncRentInvoice.mock.mockImplementation(async () => { throw new Error("Database down"); });
  mock.method(console, "error", () => {});
  assert.equal(await notify("invoice.paid"), 500);
});

test("rent subscription events apply the contract's end instead of a BlendIQ plan", async () => {
  const event = {
    type: "checkout.session.completed",
    data: { object: { mode: "subscription", subscription: "sub_rent", metadata: { qbg_contract: "contract-1" } } },
  };
  const syncRentBilling = mock.fn(async () => {});
  const handler = billingRoute("stripe/webhook", null, {
    webhooks: { constructEvent: () => event }, syncRentBilling,
    subscriptions: { retrieve: async (id) => ({ id, metadata: { qbg_contract: "contract-1" }, items: { data: [] } }) },
    db: { from() { assert.fail("Rent must not update Subscriptions"); } },
  });
  const notify = () => handler(post({}, { "stripe-signature": "test" }));
  assert.equal((await notify()).status, 200);
  event.type = "customer.subscription.updated";
  event.data.object = { id: "sub_rent" };
  assert.equal((await notify()).status, 200);
  assert.deepEqual(syncRentBilling.mock.calls.map((call) => call.arguments), [["contract-1"], ["contract-1"]]);
});

const booth = importTS("lib/booth-rentals.ts");
const shiftDay = (days) => new Date(Date.parse(booth.salonToday()) + days * 864e5).toISOString().slice(0, 10);

// Run lib/salon/rent.ts against in-memory rows and a fake Stripe client.
function rentBilling(rows, stripe) {
  process.env.QBG_ORGANIZATION_ID = "qbg";
  const { createClient } = load("@supabase/supabase-js");
  const service = createClient("https://db.example", "mock");
  const queries = [];
  const recorded = [];
  mock.method(globalThis, "fetch", async (url, request) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.endsWith("/rpc/record_rent_invoice")) {
      recorded.push(JSON.parse(request.body));
      return rows.rpcError ? Response.json(rows.rpcError, { status: 400 }) : new Response(null, { status: 204 });
    }
    const row = rows[pathname.split("/").at(-1)];
    queries.push(Object.fromEntries(searchParams));
    // .single() asks PostgREST for one object rather than a list.
    const single = new Headers(request.headers).get("Accept")?.includes("vnd.pgrst.object");
    return Response.json(single ? row : row ? [row] : []);
  });
  const billing = importTS("lib/salon/rent.ts", {
    "server-only": {},
    "@/lib/booth-rentals": booth,
    "@/lib/seo": { SITE_URL: site },
    "@/lib/salon/access": { PORTAL_PATH: "/account/salon", salonService: () => service },
    stripe: class {
      constructor(key) {
        assert.equal(key, process.env.STRIPE_SECRET_KEY);
        return stripe;
      }
    },
  });
  return { ...billing, queries, recorded };
}

const rentInvoice = (fields) => ({
  id: "in_rent", status: "paid", customer: "cus_booth", total: 16500, amount_due: 16500, amount_remaining: 0, currency: "usd",
  billing_reason: "subscription_cycle", collection_method: "charge_automatically", metadata: {},
  parent: { subscription_details: { metadata: { qbg_contract: "contract-1" } } },
  payments: { data: [{ status: "paid", payment: { type: "payment_intent" } }] },
  status_transitions: { paid_at: 1700000001 },
  lines: { data: [{ period: { start: 1700000000 } }] },
  ...fields,
});
const unpaidInvoice = { status: "open", amount_remaining: 16500, status_transitions: { paid_at: null }, payments: { data: [] } };

test("rent invoices record Stripe's current state", async () => {
  let invoice = rentInvoice();
  const rows = {};
  const { syncRentInvoice, recorded } = rentBilling(rows, { invoices: { retrieve: async () => invoice } });
  const paid = {
    contract: "contract-1", customer: "cus_booth", invoice: "in_rent", state: "paid", cents: 16500,
    period_start: new Date(1700000000000).toISOString(), paid_at: new Date(1700000001000).toISOString(),
    method: "card", recorder: null,
  };
  await syncRentInvoice("in_rent");
  assert.deepEqual(recorded[0], paid);
  invoice = rentInvoice(unpaidInvoice);
  await syncRentInvoice("in_rent");
  assert.deepEqual(recorded[1], { ...paid, state: "open", paid_at: null });

  // A card declined at checkout never started the rent, and Stripe has not tried a draft yet.
  for (const fields of [{ billing_reason: "subscription_create" }, { status: "draft" }, { total: 0 }, { parent: null }]) {
    invoice = rentInvoice({ ...unpaidInvoice, ...fields });
    await syncRentInvoice("in_rent");
  }
  assert.equal(recorded.length, 2);

  invoice = rentInvoice();
  rows.rpcError = { code: "P0002" };
  await assert.rejects(syncRentInvoice("in_rent"), { code: "P0002" });
});

test("cash rent is due as soon as Stripe creates its invoice, without Stripe emailing the renter", async () => {
  const cash = { ...unpaidInvoice, collection_method: "send_invoice", billing_reason: "subscription_create" };
  let invoice = rentInvoice({ ...cash, status: "draft" });
  const finalizeInvoice = mock.fn(async () => (invoice = rentInvoice(cash)));
  const { syncRentInvoice, recorded } = rentBilling({}, { invoices: { retrieve: async () => invoice, finalizeInvoice } });
  await syncRentInvoice("in_rent");
  assert.deepEqual(finalizeInvoice.mock.calls[0].arguments, ["in_rent", { auto_advance: false }]);
  // Unlike a declined card, an unpaid first cash invoice is owed.
  assert.equal(recorded[0].state, "open");

  // Losing the race to open it is fine. Failing to open it is not.
  invoice = rentInvoice({ ...cash, status: "draft" });
  finalizeInvoice.mock.mockImplementation(async () => {
    invoice = rentInvoice(cash);
    throw new Error("Already finalized");
  });
  await syncRentInvoice("in_rent");
  assert.equal(recorded.length, 2);
  invoice = rentInvoice({ ...cash, status: "draft" });
  finalizeInvoice.mock.mockImplementation(async () => { throw new Error("Stripe down"); });
  await assert.rejects(syncRentInvoice("in_rent"), /Stripe down/);
  assert.equal(recorded.length, 2);
});

test("recording cash settles exactly the invoice the owner was shown, without a charge", async () => {
  const recordedBy = "00000000-0000-4000-8000-000000000009";
  const payment = { cents: 16500, receivedOn: "2026-12-01", recordedBy };
  let invoice = rentInvoice(unpaidInvoice);
  const calls = [];
  const { recordRentCash, recorded } = rentBilling({}, { invoices: {
    retrieve: async () => invoice,
    update: async (id, { metadata }) => { calls.push(["update", id]); invoice = { ...invoice, metadata }; },
    pay: async (...args) => {
      calls.push(["pay", ...args]);
      // Stripe cancels the card payment it had prepared for the invoice.
      invoice = rentInvoice({ metadata: invoice.metadata, payments: { data: [{ status: "canceled", payment: { type: "payment_intent" } }] } });
    },
  } });
  // A different amount, or an invoice paid in the meantime, is refused but refreshed for the owner.
  assert.equal(await recordRentCash("in_rent", { ...payment, cents: 16499 }), "changed");
  invoice = rentInvoice();
  assert.equal(await recordRentCash("in_rent", payment), "changed");
  assert.deepEqual(recorded.map(({ state, method }) => [state, method]), [["open", "card"], ["paid", "card"]]);
  assert.equal(calls.length, 0);

  invoice = rentInvoice(unpaidInvoice);
  assert.equal(await recordRentCash("in_rent", payment), "recorded");
  assert.deepEqual(calls, [["update", "in_rent"], ["pay", "in_rent", { paid_out_of_band: true }]]);
  const { state, paid_at, method, recorder } = recorded[2];
  assert.deepEqual({ state, method, recorder }, { state: "paid", method: "cash", recorder: recordedBy });
  // The ledger uses the day the cash arrived, not the day it was recorded.
  assert.equal(new Date(paid_at).toLocaleDateString("en-CA", { timeZone: "America/Chicago" }), "2026-12-01");
});

test("an invoice marked paid in the Stripe Dashboard counts as cash even with unusable details", async () => {
  const invoice = rentInvoice({ payments: { data: [] }, metadata: { qbg_cash_received_on: "soon", qbg_cash_recorded_by: "Sam" } });
  const { syncRentInvoice, recorded } = rentBilling({}, { invoices: { retrieve: async () => invoice } });
  await syncRentInvoice("in_rent");
  const { method, recorder, paid_at } = recorded[0];
  assert.deepEqual({ method, recorder, paid_at }, { method: "cash", recorder: null, paid_at: new Date(1700000001000).toISOString() });
});

// A renter with a signed contract, and a Stripe client that logs every change made to it.
function cashSetup({ contract = {}, subscriptions = [], invoices = [], sessions = [] } = {}) {
  const changes = [];
  const log = (name, result) => async (...args) => {
    changes.push([name, ...args]);
    return result?.(...args);
  };
  const rows = {
    salon_accounts: { id: "salon-id", user_id: "user-1", renter_id: "renter-1", email: "sam@example.org", stripe_customer_id: "cus_booth" },
    booth_rental_contracts: {
      id: "contract-1", renter_id: "renter-1", status: "signed", starts_on: shiftDay(-1), ends_on: null, amount_cents: 16500, cadence: "biweekly", ...contract,
    },
  };
  const stripe = {
    checkout: { sessions: { list: async () => ({ data: sessions }), expire: log("expire") } },
    prices: { create: log("price", () => ({ id: "price_rent" })) },
    subscriptions: {
      list: async () => ({ data: subscriptions }),
      update: log("subscription"),
      cancel: log("cancel"),
      create: log("subscribe", (params) => {
        const created = { id: "sub_cash", status: "active", cancel_at: null, ...params };
        subscriptions.unshift(created);
        invoices.push({ ...rentInvoice(unpaidInvoice), id: "in_first", status: "draft", collection_method: params.collection_method });
        return created;
      }),
    },
    invoices: {
      list: async () => ({ data: invoices.map((invoice) => ({ ...invoice })) }),
      retrieve: async (id) => ({ ...invoices.find((invoice) => invoice.id === id) }),
      update: log("invoice", (id, fields) => { Object.assign(invoices.find((invoice) => invoice.id === id), fields); }),
      finalizeInvoice: log("finalize", (id) => Object.assign(invoices.find((invoice) => invoice.id === id), { status: "open" })),
    },
  };
  return { ...rentBilling(rows, stripe), rows, changes };
}

test("starting cash rent bills the signed terms on schedule and closes open card forms", async () => {
  const { startCashRent, rentCollection, changes, queries, recorded } = cashSetup({
    contract: { ends_on: "2099-06-30" },
    sessions: [{ id: "cs_open", metadata: { qbg_contract: "contract-1" } }],
  });
  assert.equal(await rentCollection("renter-1"), null);
  queries.length = 0;
  await startCashRent("renter-1");
  // Renters who never opened the portal can pay cash too.
  assert.equal(queries[0].renter_id, "eq.renter-1");
  assert.equal(queries[0].status, undefined);

  assert.deepEqual(changes.map(([name]) => name), ["expire", "price", "subscribe", "subscription", "finalize"]);
  const [, [, price], [, subscription, options], [, , end]] = changes;
  assert.equal(price.unit_amount, 16500);
  assert.deepEqual(price.recurring, { interval: "week", interval_count: 2 });
  assert.equal(subscription.collection_method, "send_invoice");
  assert.equal(subscription.customer, "cus_booth");
  assert.deepEqual(subscription.metadata, { qbg_contract: "contract-1" });
  assert.deepEqual(subscription.items, [{ price: "price_rent" }]);
  assert.match(options.idempotencyKey, /contract-1/);
  // Billing stops with the contract, as it does for card rent.
  assert.equal(end.cancel_at, Date.parse("2099-07-01T05:00:00Z") / 1000);
  assert.deepEqual(recorded.map(({ invoice, state }) => [invoice, state]), [["in_first", "open"]]);
  assert.deepEqual(await rentCollection("renter-1"), { status: "active", cash: true });

  // Repeating it neither bills twice nor changes the subscription.
  changes.length = 0;
  await startCashRent("renter-1");
  assert.ok(changes.every(([name]) => !["price", "subscribe", "finalize"].includes(name)));
});

test("moving a card renter to cash keeps their billing dates and stops charging the card", async () => {
  const subscription = { id: "sub_card", status: "past_due", collection_method: "charge_automatically", cancel_at: null, metadata: { qbg_contract: "contract-1" } };
  const { startCashRent, changes, recorded } = cashSetup({
    subscriptions: [subscription],
    invoices: [
      rentInvoice({ id: "in_paid" }),
      rentInvoice({ ...unpaidInvoice, id: "in_declined" }),
      rentInvoice({ ...unpaidInvoice, id: "in_next", status: "draft" }),
    ],
  });
  await startCashRent("renter-1");
  assert.deepEqual(changes, [
    ["subscription", "sub_card", { collection_method: "send_invoice", days_until_due: 1 }],
    ["invoice", "in_declined", { auto_advance: false }],
    ["invoice", "in_next", { collection_method: "send_invoice", days_until_due: 1 }],
    ["finalize", "in_next", { auto_advance: false }],
  ]);
  assert.deepEqual(recorded.map(({ invoice, state }) => [invoice, state]), [["in_declined", "open"], ["in_next", "open"]]);
});

test("cash rent needs a current signed contract and never takes over another contract's billing", async () => {
  const other = { id: "sub_old", status: "active", metadata: { qbg_contract: "contract-0" } };
  const replaced = cashSetup({ subscriptions: [other] });
  await assert.rejects(replaced.startCashRent("renter-1"), /earlier contract/);
  const upcoming = cashSetup({ contract: { starts_on: shiftDay(1) } });
  await assert.rejects(upcoming.startCashRent("renter-1"), /signed contract/);
  const unsigned = cashSetup();
  unsigned.rows.booth_rental_contracts = null;
  await assert.rejects(unsigned.startCashRent("renter-1"), /signed contract/);
  for (const { changes } of [replaced, upcoming, unsigned]) assert.deepEqual(changes, []);
});

test("the portal shows cash renters what they owe and when rent is next due", async () => {
  const subscription = {
    id: "sub_cash", status: "active", collection_method: "send_invoice", cancel_at: null, cancel_at_period_end: false,
    metadata: { qbg_contract: "contract-1" }, items: { data: [{ current_period_end: 1800000000 }] },
  };
  const { rentOverview, rows, queries } = cashSetup({ subscriptions: [subscription] });
  rows.booth_rent_invoices = { id: "in_rent", due_on: "2026-12-01", amount_cents: 16500, status: "open" };
  const owed = await rentOverview("user-1");
  assert.equal(owed.cash, true);
  assert.equal(owed.nextRent, 1800000000);
  assert.deepEqual(owed.unpaid, [rows.booth_rent_invoices]);
  assert.equal(queries.at(-1).renter_id, "eq.renter-1");
  assert.equal(queries.at(-1).status, "eq.open");

  // A contract that ends later still has a next rent date. One in its last period does not.
  subscription.cancel_at = 1900000000;
  assert.equal((await rentOverview("user-1")).nextRent, 1800000000);
  subscription.cancel_at = 1800000000;
  assert.equal((await rentOverview("user-1")).nextRent, undefined);
  // A June 30 contract stops at midnight that night, which must not read as July 1.
  subscription.cancel_at = Date.parse("2099-07-01T05:00:00Z") / 1000;
  const { periodEnd } = await rentOverview("user-1");
  assert.equal(new Date(periodEnd * 1000).toLocaleDateString("en-CA", { timeZone: "America/Chicago" }), "2099-06-30");
  subscription.collection_method = "charge_automatically";
  const card = await rentOverview("user-1");
  assert.deepEqual([card.cash, card.unpaid], [false, []]);
});

test("only an owner's confirmed payment for this renter's invoice reaches Stripe", async () => {
  const id = "00000000-0000-4000-8000-000000000002";
  let found = { id: "in_rent" };
  let allowed = true;
  const matched = [];
  const query = { select: () => query, match: (fields) => (matched.push(fields), query), maybeSingle: async () => ({ data: found, error: null }) };
  const recordRentCash = mock.fn(async () => "recorded");
  const startCashRent = mock.fn(async () => {});
  const { recordCashPayment, collectRentInCash } = importTS("app/account/dashboard/locations/actions.ts", {
    "next/cache": { revalidatePath() {} },
    "next/navigation": {},
    "@/lib/business-dashboard": { BUSINESS_DASHBOARD_PATH: "/dashboard" },
    "@/lib/business-locations": {
      locationPath: () => "/location", renterPath: () => "/renter",
      requireBoothRenter: async () => {
        if (!allowed) throw new Error("NEXT_NOT_FOUND");
        return { user: { id: "owner-1" }, supabase: { from: () => query }, organizationId: "qbg", location: { id }, renter: { id } };
      },
    },
    "@/lib/booth-rentals": booth,
    "@/lib/salon/rent": { recordRentCash, startCashRent },
  });
  const form = new FormData();
  const record = () => recordCashPayment(id, id, "in_rent", 16500, {}, form);
  form.set("received_on", shiftDay(1));
  form.set("received", "on");
  assert.match((await record()).error, /today or earlier/);
  form.set("received_on", "2026-02-30");
  assert.match((await record()).error, /valid date received/);
  form.set("received_on", booth.salonToday());
  form.delete("received");
  assert.match((await record()).error, /Confirm/);
  form.set("received", "on");
  found = null;
  assert.match((await record()).error, /changed/);
  assert.equal(recordRentCash.mock.callCount(), 0);

  found = { id: "in_rent" };
  assert.match((await record()).success, /recorded/);
  assert.deepEqual(matched.at(-1), { organization_id: "qbg", location_id: id, renter_id: id, id: "in_rent" });
  assert.deepEqual(recordRentCash.mock.calls[0].arguments, ["in_rent", { cents: 16500, receivedOn: booth.salonToday(), recordedBy: "owner-1" }]);
  recordRentCash.mock.mockImplementation(async () => "changed");
  assert.match((await record()).error, /has changed/);

  assert.match((await collectRentInCash(id, id)).success, /cash/);
  mock.method(console, "error", () => {});
  startCashRent.mock.mockImplementation(async () => { throw new Error("Stripe down"); });
  assert.match((await collectRentInCash(id, id)).error, /try again/);
  allowed = false;
  await assert.rejects(record(), /NOT_FOUND/);
  await assert.rejects(collectRentInCash(id, id), /NOT_FOUND/);
  assert.equal(recordRentCash.mock.callCount() + startCashRent.mock.callCount(), 4);
});

test("rent checkout bills the signed contract's amount and schedule", async () => {
  const customer = "cus_rent";
  const contract = { id: "contract-1", starts_on: shiftDay(-1), ends_on: null, amount_cents: 65000, cadence: "monthly" };
  const rows = { salon_accounts: { id: "salon-id", renter_id: "renter-1", stripe_customer_id: customer }, booth_rental_contracts: contract };
  let previous;
  const subscriptions = [];
  const create = mock.fn(async () => ({ client_secret: "cs_new_secret" }));
  const expire = mock.fn(async () => ({}));
  const { rentCheckoutSecret, rentCustomer, queries } = rentBilling(rows, {
    checkout: { sessions: { create, expire, list: async () => ({ data: previous ? [previous] : [] }) } },
    subscriptions: { list: async () => ({ data: subscriptions }) },
  });
  const start = () => rentCheckoutSecret(account.user.id);

  const schedules = {
    weekly: { interval: "week", interval_count: 1 },
    biweekly: { interval: "week", interval_count: 2 },
    monthly: { interval: "month", interval_count: 1 },
  };
  for (const [cadence, recurring] of Object.entries(schedules)) {
    contract.cadence = cadence;
    assert.equal(await start(), "cs_new_secret");
    const [session, options] = create.mock.calls.at(-1).arguments;
    assert.equal(session.mode, "subscription");
    assert.equal(session.ui_mode, "custom");
    assert.equal(session.return_url, site + "/account/salon");
    assert.equal(session.customer, customer);
    assert.equal(session.subscription_data.metadata.qbg_contract, "contract-1");
    assert.equal(session.line_items[0].price_data.unit_amount, 65000);
    assert.equal(session.line_items[0].price_data.currency, "usd");
    assert.deepEqual(session.line_items[0].price_data.recurring, recurring);
    assert.match(options.idempotencyKey, /contract-1/);
  }
  const [accounts, contracts] = queries;
  assert.equal(accounts.organization_id, "eq.qbg");
  assert.equal(accounts.user_id, "eq.user-1");
  assert.equal(accounts.role, "eq.booth_renter");
  assert.equal(accounts.status, "eq.active");
  assert.equal(contracts.renter_id, "eq.renter-1");
  assert.equal(contracts.status, "eq.signed");
  assert.match(contracts.or, new RegExp(`ends_on\\.gte\\.${booth.salonToday()}`));

  // Resume checkout for this contract, but never one with an earlier contract's terms.
  previous = { id: "cs_1", status: "open", client_secret: "cs_resume_secret", metadata: { qbg_contract: "contract-1" } };
  assert.equal(await start(), "cs_resume_secret");
  assert.equal(create.mock.callCount(), 3);
  previous.metadata.qbg_contract = "contract-0";
  assert.equal(await start(), "cs_new_secret");
  assert.deepEqual(expire.mock.calls[0].arguments, ["cs_1"]);
  // A hosted session left open by an earlier release is replaced, not resumed.
  previous = { id: "cs_hosted", status: "open", url: "https://stripe.example/pay", client_secret: null, metadata: { qbg_contract: "contract-1" } };
  assert.equal(await start(), "cs_new_secret");
  assert.deepEqual(expire.mock.calls[1].arguments, ["cs_hosted"]);

  subscriptions.push({ status: "past_due" });
  await assert.rejects(start(), /already exists/);
  subscriptions.pop();
  contract.starts_on = shiftDay(1);
  await assert.rejects(start(), /signed contract/);
  rows.booth_rental_contracts = null;
  await assert.rejects(start(), /signed contract/);
  assert.equal(create.mock.callCount(), 5);
  // Past renters can still open their invoices.
  assert.equal((await rentCustomer(account.user.id)).customer, customer);
  rows.salon_accounts.stripe_customer_id = null;
  assert.equal(await rentCustomer(account.user.id), null);
});

test("ending a contract stops its Stripe payments and an end date schedules the stop", async () => {
  const contract = { renter_id: "renter-1", status: "signed", ends_on: null };
  const rows = { booth_rental_contracts: contract, salon_accounts: { stripe_customer_id: "cus_rent" } };
  const subscription = { id: "sub_1", status: "active", metadata: { qbg_contract: "contract-1" }, cancel_at: null, cancel_at_period_end: false };
  const sessions = [
    { id: "cs_same", metadata: { qbg_contract: "contract-1" } }, { id: "cs_other", metadata: { qbg_contract: "contract-2" } },
  ];
  const cancel = mock.fn(async () => ({}));
  const update = mock.fn(async () => ({}));
  const expire = mock.fn(async () => ({}));
  const { syncRentBilling } = rentBilling(rows, {
    checkout: { sessions: { list: async () => ({ data: sessions }), expire } },
    subscriptions: { list: async () => ({ data: [subscription] }), cancel, update },
  });

  await syncRentBilling("contract-1");
  assert.equal(update.mock.callCount() + cancel.mock.callCount(), 0);

  contract.ends_on = "2099-06-30";
  await syncRentBilling("contract-1");
  const cancel_at = Date.parse("2099-07-01T05:00:00Z") / 1000;
  assert.deepEqual(update.mock.calls[0].arguments, ["sub_1", { cancel_at, proration_behavior: "none" }]);
  // Repeated events, and a renter's own earlier cancellation, leave Stripe alone.
  for (const existing of [cancel_at, cancel_at - 86400]) {
    subscription.cancel_at = existing;
    await syncRentBilling("contract-1");
  }
  assert.equal(update.mock.callCount(), 1);
  assert.equal(expire.mock.callCount() + cancel.mock.callCount(), 0);

  contract.status = "ended";
  await syncRentBilling("contract-2");
  assert.equal(cancel.mock.callCount(), 0);
  await syncRentBilling("contract-1");
  assert.deepEqual(cancel.mock.calls[0].arguments, ["sub_1"]);
  assert.deepEqual(expire.mock.calls.map((call) => call.arguments[0]), ["cs_other", "cs_same"]);

  // Resuming in the Stripe Dashboard cannot outlast the contract.
  Object.assign(contract, { status: "signed", ends_on: shiftDay(-2) });
  subscription.cancel_at = null;
  await syncRentBilling("contract-1");
  assert.equal(cancel.mock.callCount(), 2);
  rows.salon_accounts = null;
  await syncRentBilling("contract-1");
  assert.equal(cancel.mock.callCount(), 2);
});

test("saving a contract explains locked terms and reports when Stripe could not be stopped", async () => {
  const id = "00000000-0000-4000-8000-000000000002";
  let result = { data: { id }, error: null };
  const query = { select: () => query, match: () => query, maybeSingle: async () => result };
  const supabase = { from: () => ({ update: () => query, insert: () => query }) };
  const syncRentBilling = mock.fn(async () => {});
  const { saveContract } = importTS("app/account/dashboard/locations/actions.ts", {
    "next/cache": { revalidatePath() {} },
    "next/navigation": {},
    "@/lib/business-dashboard": { BUSINESS_DASHBOARD_PATH: "/dashboard" },
    "@/lib/business-locations": {
      locationPath: () => "/location", renterPath: () => "/renter",
      requireBoothRenter: async () => ({ supabase, organizationId: "qbg", location: { id }, renter: { id } }),
    },
    "@/lib/booth-rentals": booth,
    "@/lib/salon/rent": { syncRentBilling },
  });
  const form = new FormData();
  for (const [name, value] of Object.entries({
    title: "Booth", status: "signed", starts_on: "2026-12-01", signed_on: "2026-12-01", amount: "650", cadence: "monthly",
  })) form.set(name, value);
  const save = () => saveContract(id, id, id, {}, form);
  assert.ok((await save()).success);
  assert.equal(syncRentBilling.mock.callCount(), 0);

  result = { data: null, error: { code: "23505" } };
  assert.match((await save()).error, /already has a signed contract/);
  result = { data: null, error: { code: "23514" } };
  assert.match((await save()).error, /locked/);
  form.set("cadence", "other");
  assert.match((await save()).error, /rent schedule/);
  form.set("cadence", "monthly");
  form.set("amount", "0.49");
  assert.match((await save()).error, /\$0\.50/);
  form.set("amount", "650");

  result = { data: { id }, error: null };
  form.set("status", "sent");
  assert.match((await save()).success, /sign it in their salon portal/);
  form.set("status", "ended");
  assert.match((await save()).success, /No more rent/);
  assert.deepEqual(syncRentBilling.mock.calls[0].arguments, [id]);
  syncRentBilling.mock.mockImplementation(async () => { throw new Error("Stripe down"); });
  mock.method(console, "error", () => {});
  assert.match((await save()).error, /Save it again/);
});

// Run lib/salon/contracts.ts against in-memory contracts and stored PDFs.
function contractPortal({ contracts = [], pdfs = [], updated = {} }) {
  const { createClient } = load("@supabase/supabase-js");
  const service = createClient("https://db.example", "mock");
  const requests = [];
  mock.method(globalThis, "fetch", async (url, request) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.includes("/object/list/")) return Response.json(pdfs);
    if (pathname.includes("/storage/")) {
      requests.push({ download: pathname });
      return new Response("%PDF");
    }
    requests.push({ method: request.method, query: Object.fromEntries(searchParams), body: request.body && JSON.parse(request.body) });
    if (request.method !== "PATCH") return Response.json(contracts);
    return updated.error ? Response.json(updated.error, { status: 406 }) : Response.json(updated.data);
  });
  const portal = importTS("lib/salon/contracts.ts", {
    "server-only": {}, "@/lib/booth-rentals": booth, "@/lib/salon/access": { salonService: () => service },
  });
  return { ...portal, requests };
}
const rentalId = "00000000-0000-4000-8000-000000000003";

test("renters see sent and signed contracts but never drafts or another renter's", async () => {
  const contract = { id: rentalId, status: "sent" };
  const { portalContracts, requests } = contractPortal({
    contracts: [contract], pdfs: [{ name: `${rentalId}.pdf`, updated_at: "v1" }],
  });
  assert.deepEqual(await portalContracts("renter-1"), [{ ...contract, pdf: "v1" }]);
  const { query } = requests[0];
  assert.equal(query.renter_id, "eq.renter-1");
  assert.equal(query.status, "in.(sent,signed)");
  // Owner notes are private, so they must not reach the renter's page.
  assert.doesNotMatch(query.select, /notes|\*/);
});

test("signing records the renter against exactly the terms and PDF they were shown", async () => {
  const shown = {
    id: rentalId, title: "Booth rental agreement", starts_on: "2026-12-21", ends_on: null,
    amount_cents: 100, cadence: "weekly", pdf: "v1",
  };
  const signer = { renterId: "renter-1", userId: "user-1", name: "Sam Lee" };
  const state = { pdfs: [{ name: `${rentalId}.pdf`, updated_at: "v1" }], updated: { data: { id: rentalId } } };
  let { signContract, requests } = contractPortal(state);
  assert.equal(await signContract(signer, shown), "signed");
  const [{ method, query, body }] = requests;
  assert.equal(method, "PATCH");
  for (const [column, value] of Object.entries({
    id: rentalId, renter_id: "renter-1", status: "sent", title: shown.title,
    starts_on: "2026-12-21", amount_cents: "100", cadence: "weekly",
  })) assert.equal(query[column], "eq." + value);
  assert.equal(query.ends_on, "is.null");
  assert.ok(Date.parse(body.signed_at));
  delete body.signed_at;
  assert.deepEqual(body, { status: "signed", signed_on: booth.salonToday(), signed_name: "Sam Lee", signed_by: "user-1" });

  await signContract(signer, { ...shown, ends_on: "2099-12-31" });
  assert.equal(requests[1].query.ends_on, "eq.2099-12-31");

  // A replaced or removed PDF and an expired contract stop before any write.
  for (const stale of [{ pdf: "v0" }, { pdf: null }, { ends_on: shiftDay(-1) }])
    assert.equal(await signContract(signer, { ...shown, ...stale }), "changed");
  assert.equal(requests.length, 2);

  // No row matches when the owner edited, withdrew or already signed the contract.
  ({ signContract } = contractPortal({ ...state, updated: { error: { code: "PGRST116", details: "The result contains 0 rows" } } }));
  assert.equal(await signContract(signer, shown), "changed");
  ({ signContract } = contractPortal({ ...state, updated: { error: { code: "23505" } } }));
  assert.equal(await signContract(signer, shown), "already-signed");
  ({ signContract } = contractPortal({ ...state, updated: { error: { code: "42501" } } }));
  await assert.rejects(signContract(signer, shown));
});

test("the signing form requires a name and consent and signs only as the session's renter", async () => {
  const session = { user: { id: "user-1" }, account: { role: "booth_renter", renter_id: "renter-1" } };
  const signContract = mock.fn(async () => "signed");
  const { signRentalContract } = importTS("app/account/salon/actions.ts", {
    "next/cache": { revalidatePath() {} },
    "next/navigation": { notFound() { throw new Error("Not found"); } },
    "@/lib/salon/access": { PORTAL_PATH: "/account/salon", requireSalonAccount: async () => session },
    "@/lib/salon/contracts": { signContract },
    "@/lib/salon/rent": {},
  });
  const shown = { id: rentalId };
  const sign = (fields) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    return signRentalContract(shown, {}, form);
  };
  assert.match((await sign({ signed_name: "  ", agree: "on" })).error, /full legal name/);
  assert.match((await sign({ signed_name: "x".repeat(121), agree: "on" })).error, /full legal name/);
  assert.match((await sign({ signed_name: "Sam Lee" })).error, /agree/);
  assert.equal(signContract.mock.callCount(), 0);

  const complete = { signed_name: " Sam Lee ", agree: "on", renterId: "renter-2" };
  assert.ok((await sign(complete)).success);
  assert.deepEqual(signContract.mock.calls[0].arguments, [{ renterId: "renter-1", userId: "user-1", name: "Sam Lee" }, shown]);
  signContract.mock.mockImplementation(async () => "changed");
  assert.match((await sign(complete)).error, /has changed/);
  signContract.mock.mockImplementation(async () => "already-signed");
  assert.match((await sign(complete)).error, /already have a signed contract/);
  mock.method(console, "error", () => {});
  signContract.mock.mockImplementation(async () => { throw new Error("Database down"); });
  assert.match((await sign(complete)).error, /Try again/);
  session.account = { role: "stylist", renter_id: null };
  await assert.rejects(sign(complete), /Not found/);
});

test("contract PDFs open only for their own renter", async () => {
  const session = { account: { renter_id: "renter-1" } };
  const contracts = [{ id: rentalId }];
  const portal = contractPortal({ contracts });
  const { GET } = importTS("app/account/salon/contracts/[contractId]/route.ts", {
    "@/lib/salon/access": { requireSalonAccount: async () => session }, "@/lib/salon/contracts": portal,
  });
  const get = (contractId) => GET(new Request(site), { params: Promise.resolve({ contractId }) });
  const response = await get(rentalId);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "%PDF");
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  assert.equal(portal.requests[0].query.renter_id, "eq.renter-1");
  assert.equal(portal.requests[0].query.status, "neq.draft");
  assert.match(portal.requests[1].download, new RegExp(`renter-1/${rentalId}\\.pdf$`));

  assert.equal((await get("../other")).status, 404);
  contracts.length = 0;
  assert.equal((await get(rentalId)).status, 404);
  session.account.renter_id = null;
  assert.equal((await get(rentalId)).status, 404);
  assert.equal(portal.requests.filter(({ download }) => download).length, 1);
});

test("salon roster access is restricted to owners and admins", async () => {
  const membership = { role: "member" };
  const { requireSalonManager } = importTS("lib/salon/access.ts", {
    "server-only": {}, "@/lib/auth": {}, "@/app/supabase/server": {},
    "next/navigation": { notFound() { throw new Error("Denied"); } },
    "@/lib/business-dashboard": { getBusinessDashboardContext: async () => ({ membership }) },
  });
  for (const role of ["member", "stylist", "booth_renter", "unknown"]) {
    membership.role = role;
    await assert.rejects(requireSalonManager(), /Denied/);
  }
  for (const role of ["admin", "owner"]) {
    membership.role = role;
    assert.equal((await requireSalonManager()).membership.role, role);
  }
});

const teamRoles = importTS("lib/organization-roles.ts", { "@/lib/utils": importTS("lib/utils.ts") });

test("dashboard guard requires the configured organization and an allowed role", async () => {
  const shared = {
    "server-only": {},
    "@/app/supabase/server": () => ({}),
    "@/lib/auth": { requireUser: async () => account.user },
    "@/lib/organization-roles": teamRoles,
  };
  const { normalizeRole } = importTS("lib/organizations.ts", shared);
  const membership = { organizationId: "qbg", role: "member" };
  const { requireBusinessDashboardAccess } = importTS("lib/business-dashboard.ts", {
    ...shared,
    "next/navigation": {
      notFound() {
        throw new Error("Not found");
      },
    },
    "@/lib/organizations": { getMyMemberships: async () => [membership] },
  });
  process.env.QBG_ORGANIZATION_ID = "qbg";
  for (const role of ["owner", " Admin ", "MEMBER"]) {
    membership.role = normalizeRole(role);
    assert.equal((await requireBusinessDashboardAccess()).membership, membership);
  }
  // Joining the QBG team in BlendIQ doesn't open QBG's business data.
  for (const role of ["front_desk", "stylist", "booth_renter", "guest"]) {
    membership.role = role;
    await assert.rejects(requireBusinessDashboardAccess(), /Not found/);
  }
  membership.role = "owner";
  membership.organizationId = "other";
  await assert.rejects(requireBusinessDashboardAccess(), /Not found/);
  delete process.env.QBG_ORGANIZATION_ID;
  mock.method(console, "warn", () => {});
  await assert.rejects(requireBusinessDashboardAccess(), /Not found/);
});

// Run lib/organizations.ts for a signed-in person, answering its Supabase requests with `respond`.
function organizations(respond) {
  const { createClient } = load("@supabase/supabase-js");
  if (respond) mock.method(globalThis, "fetch", async (url) => respond(new URL(url).pathname.split("/").at(-1)));
  return importTS("lib/organizations.ts", {
    "server-only": {},
    "next/navigation": { notFound() { throw new Error("Not found"); } },
    "@/app/supabase/server": async () => createClient("https://db.example", "mock"),
    "@/lib/auth": { getCurrentUser: async () => account.user, requireUser: async () => account.user },
    "@/lib/organization-roles": teamRoles,
  });
}

test("an organization's members page opens only for its own owner and managers", async () => {
  const row = { member_id: "member-1", organization_id: "salon-1", organization: { organization_name: "Salon" } };
  const { requireOrganizationManager } = organizations(() => Response.json([row]));
  for (const role of ["Owner", " admin "]) {
    row.role = role;
    assert.equal((await requireOrganizationManager("salon-1")).membership.organizationName, "Salon");
    await assert.rejects(requireOrganizationManager("salon-2"), /Not found/);
  }
  for (const role of ["front_desk", "stylist", "booth_renter", "member", null]) {
    row.role = role;
    await assert.rejects(requireOrganizationManager("salon-1"), /Not found/);
  }
});

test("members and invitations that can't be loaded are not shown as an empty team", async () => {
  const { getOrganizationPeople, getMyInvitations } = organizations(() => Response.json({ code: "XX000" }, { status: 500 }));
  await assert.rejects(getOrganizationPeople("salon-1"), /members/);
  await assert.rejects(getMyInvitations(), /invitations/);
});

test("owners and managers are only offered changes that the database allows", () => {
  const { assignableRoles, canChangePerson, ORGANIZATION_ROLES } = teamRoles;
  const changeable = (mine) => ORGANIZATION_ROLES.filter((theirs) => canChangePerson(mine, theirs));
  assert.deepEqual(assignableRoles("owner"), ["admin", "front_desk", "stylist", "booth_renter"]);
  assert.deepEqual(changeable("owner"), ["admin", "front_desk", "stylist", "booth_renter", "member"]);
  // Managers can't choose, change or remove each other, and nobody changes the owner.
  assert.deepEqual(assignableRoles("admin"), ["front_desk", "stylist", "booth_renter"]);
  assert.deepEqual(changeable("admin"), ["front_desk", "stylist", "booth_renter", "member"]);
  for (const role of ["front_desk", "stylist", "booth_renter", "member", "guest"])
    assert.deepEqual([assignableRoles(role), changeable(role)], [[], []]);
});

// Run the organization actions, recording each database function they call.
function organizationActions(respond = () => new Response(null, { status: 204 }), people = { members: [], invitations: [] }) {
  const { createClient } = load("@supabase/supabase-js");
  const calls = [];
  const refreshed = [];
  const guard = mock.fn(async () => ({ user: account.user, membership: { organizationName: "Salon" } }));
  const emailInvitation = mock.fn(async () => "sent");
  mock.method(globalThis, "fetch", async (url, request) => {
    calls.push([new URL(url).pathname.split("/").at(-1), JSON.parse(request.body)]);
    return respond();
  });
  const actions = importTS("app/account/organizations/actions.ts", {
    "next/cache": { revalidatePath: (path) => refreshed.push(path) },
    "@/app/supabase/server": async () => createClient("https://db.example", "mock"),
    "@/lib/auth": { requireUser: async () => account.user },
    "@/lib/organization-invitations": { emailInvitation },
    "@/lib/organizations": {
      organizationPath: (id) => "/organizations/" + id, requireOrganizationManager: guard,
      getOrganizationPeople: async () => people, offerTo: organizations().offerTo,
    },
    "@/lib/utils": importTS("lib/utils.ts"),
  });
  return { ...actions, calls, refreshed, guard, emailInvitation };
}
function roleForm(role, email) {
  const form = new FormData();
  form.set("role", role);
  if (email) form.set("email", email);
  return form;
}

test("organization changes go through the database's team functions and only for managers", async () => {
  const { invitePerson, changeRole, removeMember, handOver, withdrawInvitation, calls, refreshed, guard } = organizationActions();
  const changes = [
    () => invitePerson("salon-1", {}, roleForm("stylist", " Sam@example.org ")),
    () => changeRole("salon-1", "member-1", {}, roleForm("front_desk")),
    () => removeMember("salon-1", "member-1"),
    () => handOver("salon-1", "member-1"),
    () => withdrawInvitation("salon-1", "invitation-1"),
  ];
  for (const change of changes) assert.ok((await change()).success);
  assert.deepEqual(calls, [
    ["invite_to_team", { p_organization_id: "salon-1", p_email: "sam@example.org", p_role: "stylist" }],
    ["set_team_role", { p_member_id: "member-1", p_role: "front_desk" }],
    ["remove_team_member", { p_member_id: "member-1" }],
    ["hand_over_team", { p_member_id: "member-1" }],
    ["withdraw_team_invitation", { p_invitation_id: "invitation-1" }],
  ]);
  assert.deepEqual(refreshed, Array(5).fill("/organizations/salon-1"));

  guard.mock.mockImplementation(async () => { throw new Error("Not found"); });
  for (const change of changes) await assert.rejects(change(), /Not found/);
  assert.equal(calls.length, 5);
});

test("a role that shares someone's calendar is emailed to them to accept, not reported as changed", async () => {
  let outcome = "changed";
  const offer = { invitation_id: "invitation-2", email: "sam@example.org", role: "stylist" };
  const people = {
    members: [{ member_id: "member-1", email: "Sam@example.org" }, { member_id: "member-2", email: null }],
    invitations: [{ invitation_id: "invitation-1", email: "kit@example.org", role: "admin" }, offer],
  };
  const { changeRole, emailInvitation } = organizationActions(() => Response.json(outcome), people);
  const change = (member = "member-1") => changeRole("salon-1", member, {}, roleForm("stylist"));
  assert.match((await change()).success, /Role changed/);
  assert.equal(emailInvitation.mock.callCount(), 0);

  outcome = "asked";
  assert.match((await change()).success, /have to accept this role first.* We’ve emailed them/);
  assert.deepEqual(emailInvitation.mock.calls[0].arguments, [offer, { sender: account.user, organizationName: "Salon", isMember: true }]);
  emailInvitation.mock.mockImplementation(async () => "sender");
  assert.match((await change()).error, /have to accept this role first.*limit of 20.* Let them know/);
  // Without an address to write to, the offer still stands.
  assert.match((await change("member-2")).error, /couldn’t be sent\. Let them know/);
  assert.equal(emailInvitation.mock.callCount(), 2);
});

test("a saved invitation says whether it was emailed, and why not", async () => {
  const { invitePerson, emailInvitation, calls } = organizationActions(() => Response.json("invitation-1"));
  const invite = () => invitePerson("salon-1", {}, roleForm("stylist", "sam@example.org"));
  assert.deepEqual(await invite(), { success: "Invitation sent to sam@example.org." });
  assert.deepEqual(emailInvitation.mock.calls[0].arguments, [
    { invitation_id: "invitation-1", email: "sam@example.org", role: "stylist" },
    { sender: account.user, organizationName: "Salon", isMember: false },
  ]);
  for (const [result, reason] of [["recipient", /3 invitation emails/], ["sender", /limit of 20/], ["failed", /couldn’t be sent/]]) {
    emailInvitation.mock.mockImplementation(async () => result);
    const { success, error } = await invite();
    assert.equal(success, undefined);
    assert.match(error, /invitation is saved, but/);
    assert.match(error, reason);
    assert.match(error, /Let them know/);
  }
  assert.equal(calls.length, 4);
});

test("an invitation the database refuses is never emailed", async () => {
  const { invitePerson, emailInvitation } = organizationActions(() =>
    Response.json({ code: "P0001", message: "This person is already on your team." }, { status: 400 }));
  assert.deepEqual(await invitePerson("salon-1", {}, roleForm("stylist", "sam@example.org")), { error: "This person is already on your team." });
  assert.equal(emailInvitation.mock.callCount(), 0);
});

// Run lib/organization-invitations.ts against a fake sending limit and mail server.
function invitationEmails({ claim = "send", deliver = async ({ to }) => ({ accepted: [to.address] }) } = {}) {
  const { createClient } = load("@supabase/supabase-js");
  const claims = [];
  const mail = [];
  mock.method(globalThis, "fetch", async (url, request) => {
    claims.push([new URL(url).pathname.split("/").at(-1), JSON.parse(request.body)]);
    return Response.json(claim, { status: typeof claim === "string" ? 200 : 404 });
  });
  const { emailInvitation } = importTS("lib/organization-invitations.ts", {
    "server-only": {},
    "@/lib/mail": mailer(async (message) => {
      mail.push(message);
      return deliver(message);
    }),
    "@/lib/organization-roles": teamRoles,
    "@/lib/seo": { SITE_URL: site },
    "@/lib/salon/access": { salonService: () => createClient("https://db.example", "mock") },
  });
  const send = ({ email = "sam@example.org", organizationName = "Lee’s Salon", isMember = false, sender = {} } = {}) => emailInvitation(
    { invitation_id: "invitation-1", email, role: "stylist" },
    { organizationName, isMember, sender: { ...account.user, email: "lee@example.org", email_confirmed_at: "2026-12-01", ...sender } },
  );
  return { send, claims, mail };
}

test("invitation emails name their sender and only link to the account page", async () => {
  const { send, claims, mail } = invitationEmails();
  assert.equal(await send(), "sent");
  assert.deepEqual(claims, [["claim_invitation_email", { invitation: "invitation-1", sender: account.user.id }]]);
  const [{ to, subject, text, html }] = mail;
  assert.deepEqual(to, { name: "", address: "sam@example.org" });
  assert.doesNotMatch(subject, /Lee|sam/);
  for (const part of [text, html]) {
    assert.match(part, /lee@example\.org invited you to join “Lee’s Salon”.*Your role would be Stylist/s);
    assert.deepEqual([...new Set(part.match(/https?:[^\s"<]+/g))], [site + "/account"]);
    // The link works for nobody else, so it must not carry anything that signs someone in.
    assert.doesNotMatch(part, /invitation-1/);
  }
  assert.equal(await send({ isMember: true }), "sent");
  assert.match(mail[1].text, /offered you the Stylist role.*Until then, your role stays the same/);
});

test("an organization's name can't add links, markup or a message to the email", async () => {
  const { send, mail } = invitationEmails();
  await send({ organizationName: '<a href="https://evil.example/x">Pay</a>\r\nwww.evil.example\u202e me@evil.example' });
  await send({ organizationName: "x".repeat(120) });
  const [{ text, html }, long] = mail;
  for (const part of [text, html]) assert.doesNotMatch(part, /evil\.example|\/\/evil|www\.e|@evil|\u202e/);
  assert.equal(html.match(/<a /g).length, 1);
  assert.match(html, /&#60;a href=&#34;https/);
  assert.equal(text.split("\n").length, 4);
  assert.match(long.text, /“x{60}”/);
});

test("invitation emails stop at the database's limits and whenever those can't be checked", async () => {
  mock.method(console, "error", () => {});
  for (const [claim, result] of [
    ["recipient", "recipient"], ["sender", "sender"], ["site", "failed"], ["closed", "failed"], [{ code: "PGRST202" }, "failed"],
  ]) {
    const { send, mail } = invitationEmails({ claim });
    assert.equal(await send(), result);
    assert.equal(mail.length, 0);
  }
  // Someone could sign up with an address that isn't theirs, so an unconfirmed one is never named.
  const { send, claims, mail } = invitationEmails();
  assert.equal(await send({ sender: { email_confirmed_at: undefined } }), "failed");
  assert.equal(claims.length, 0);
  assert.equal(await send({ email: "sam@example.org,kit@example.org" }), "failed");
  assert.equal(mail.length, 0);

  assert.equal(await invitationEmails({ deliver: async () => ({ accepted: [] }) }).send(), "failed");
  assert.equal(await invitationEmails({ deliver: async () => { throw new Error("Mail server down"); } }).send(), "failed");
});

test("refusals from the team functions are repeated and other failures stay private", async () => {
  let error = { code: "P0001", message: "Only the owner can change a manager." };
  const { changeRole, answerInvitation, calls, refreshed } = organizationActions(() => Response.json(error, { status: 400 }));
  assert.deepEqual(await changeRole("salon-1", "member-1", {}, roleForm("stylist")), { error: error.message });
  // Someone else may have changed the team first, so the page catches up either way.
  assert.deepEqual(refreshed, ["/organizations/salon-1"]);

  // The database compares the role with the one that was shown before anything is shared.
  assert.deepEqual(await answerInvitation("invitation-1", "stylist", true), { error: error.message });
  assert.deepEqual(calls.at(-1), ["answer_team_invitation", { p_invitation_id: "invitation-1", p_role: "stylist", p_accept: true }]);

  const logged = mock.method(console, "error", () => {});
  error = { code: "42501", message: "permission denied for schema team_private" };
  const { error: shown } = await answerInvitation("invitation-1", "stylist", false);
  assert.match(shown, /Refresh the page/);
  assert.doesNotMatch(shown, /team_private/);
  assert.equal(logged.mock.callCount(), 1);
});

test("reset callback exchanges a PKCE code once, persists cookies and removes the code from the URL", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test";
  const { NextRequest } = load("next/server");
  const { proxy } = importTS("proxy.ts");
  const { createServerClient } = load("@supabase/ssr");
  const cookies = new Map();
  const api = mock.method(globalThis, "fetch", async (url, options) => {
    const endpoint = new URL(url);
    if (endpoint.pathname.endsWith("/recover")) return Response.json({});
    assert.equal(endpoint.searchParams.get("grant_type"), "pkce");
    const body = JSON.parse(options.body);
    assert.equal(body.auth_code, "example_code");
    assert.ok(body.code_verifier);
    return Response.json({
      access_token: "example",
      refresh_token: "refresh",
      token_type: "bearer",
      expires_in: 3600,
      user: account.user,
    });
  });
  const client = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, "test", {
    cookies: {
      getAll: () => [],
      setAll: (entries) => entries.forEach(({ name, value }) => cookies.set(name, value)),
    },
  });
  assert.equal((await client.auth.resetPasswordForEmail(account.user.email)).error, null);
  const req = new NextRequest(site + "/account/password-reset?code=example_code");
  for (const [name, value] of cookies) req.cookies.set(name, value);
  const result = await proxy(req);
  assert.equal(api.mock.callCount(), 2);
  assert.equal(result.headers.get("Location"), site + "/account/password-reset?reset=ready");
  assert.match(result.headers.get("Cache-Control"), /no-store/);
  assert.ok(result.cookies.get("sb-db-auth-token")?.value);
  const expired = await proxy(new NextRequest(site + "/account/password-reset?code=example_code"));
  assert.equal(expired.headers.get("Location"), site + "/account/password-reset?reset=expired");
  assert.equal(api.mock.callCount(), 2);
});
