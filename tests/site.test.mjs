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
const { parseContact, limits } = importTS("lib/contact.ts");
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
    "@/lib/contact": { parseContact },
    nodemailer: { createTransport: () => ({ sendMail }) },
  });
  assert.equal((await POST(post(contact, { "content-type": "text/plain" }))).status, 415);
  assert.equal((await POST(post(contact, { "content-length": "99999" }))).status, 413);
  assert.equal((await POST(post({}))).status, 400);
  assert.equal(sendMail.mock.callCount(), 0);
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
    "@/lib/salon/rent": { syncRentBilling: services?.syncRentBilling },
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
test("checkout and billing portal use the authenticated account and configured return URL", async () => {
  const create = mock.fn(async () => ({ url: "https://billing.example" }));
  const services = {
    prices: { list: async () => ({ data: [price] }) },
    checkout: { sessions: { create } },
    billingPortal: { sessions: { create } },
  };
  const response = await billingRoute(
    "checkout",
    account,
    services,
  )(post({ lookupKey: "pro_monthly", customer: "other" }));
  assert.equal(response.status, 200);
  const checkout = create.mock.calls[0].arguments[0];
  assert.equal(checkout.client_reference_id, account.user.id);
  assert.equal(checkout.customer, account.customerId);
  assert.equal(checkout.cancel_url, site + "/blend-iq/go-pro");
  assert.equal((await billingRoute("stripe/customer-portal", account, services)()).status, 200);
  assert.deepEqual(create.mock.calls[1].arguments[0], {
    customer: account.customerId,
    return_url: site + "/account",
  });
  assert.equal(
    (await billingRoute("stripe/customer-portal", { ...account, customerId: null }, services)()).status,
    404,
  );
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
    nodemailer: { createTransport: () => ({
      async sendMail(message) {
        mail.push(message);
        if (mail.length === 1) throw new Error("Delivery failed");
        return { accepted: [row.email] };
      },
    }) },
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

test("rent invoices record Stripe's current state and never write a BlendIQ subscription", async () => {
  const invoice = {
    id: "in_rent", status: "paid", customer: "cus_booth", total: 16500, currency: "usd", billing_reason: "subscription_cycle",
    status_transitions: { paid_at: 1700000001 },
    lines: { data: [{ period: { start: 1700000000 } }] },
  };
  const parent = { subscription_details: { metadata: { qbg_contract: "contract-1" } } };
  const event = { type: "invoice.paid", data: { object: { id: invoice.id, parent } } };
  const rpc = mock.fn(async () => ({ error: null }));
  const retrieve = mock.fn(async () => invoice);
  const handler = billingRoute("stripe/webhook", null, {
    webhooks: { constructEvent: () => event }, invoices: { retrieve }, db: { rpc },
  });
  const notify = async () => (await handler(post({}, { "stripe-signature": "test" }))).status;
  const paid = {
    contract: "contract-1", customer: "cus_booth", invoice: "in_rent", state: "paid", cents: 16500,
    period_start: new Date(1700000000000).toISOString(), paid_at: new Date(1700000001000).toISOString(),
  };
  assert.equal(await notify(), 200);
  assert.deepEqual(rpc.mock.calls[0].arguments, ["record_rent_invoice", paid]);

  // A failed attempt delivered after the payment still records it as paid.
  event.type = "invoice.payment_failed";
  assert.equal(await notify(), 200);
  assert.deepEqual(rpc.mock.calls[1].arguments[1], paid);

  invoice.status = "open";
  invoice.status_transitions.paid_at = null;
  assert.equal(await notify(), 200);
  assert.deepEqual(rpc.mock.calls[2].arguments[1], { ...paid, state: "open", paid_at: null });

  // A card declined at checkout never started the rent.
  invoice.billing_reason = "subscription_create";
  assert.equal(await notify(), 200);
  assert.equal(rpc.mock.callCount(), 3);

  // BlendIQ invoices are ignored, and database failures ask Stripe to retry.
  event.data.object.parent = null;
  assert.equal(await notify(), 200);
  assert.equal(retrieve.mock.callCount(), 4);
  event.data.object.parent = parent;
  invoice.billing_reason = "subscription_cycle";
  rpc.mock.mockImplementation(async () => ({ error: { code: "P0002" } }));
  mock.method(console, "error", () => {});
  assert.equal(await notify(), 500);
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
  mock.method(globalThis, "fetch", async (url, request) => {
    const { pathname, searchParams } = new URL(url);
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
  return { ...billing, queries };
}

test("rent checkout bills the signed contract's amount and schedule", async () => {
  const customer = "cus_rent";
  const contract = { id: "contract-1", starts_on: shiftDay(-1), ends_on: null, amount_cents: 65000, cadence: "monthly" };
  const rows = { salon_accounts: { id: "salon-id", renter_id: "renter-1", stripe_customer_id: customer }, booth_rental_contracts: contract };
  let previous;
  const subscriptions = [];
  const create = mock.fn(async () => ({ url: "https://stripe.example/pay" }));
  const expire = mock.fn(async () => ({}));
  const portal = mock.fn(async () => ({ url: "https://stripe.example/portal" }));
  const { rentBillingUrl, queries } = rentBilling(rows, {
    checkout: { sessions: { create, expire, list: async () => ({ data: previous ? [previous] : [] }) } },
    subscriptions: { list: async () => ({ data: subscriptions }) },
    billingPortal: { sessions: { create: portal } },
  });
  const start = () => rentBillingUrl(account.user.id, "checkout");

  const schedules = {
    weekly: { interval: "week", interval_count: 1 },
    biweekly: { interval: "week", interval_count: 2 },
    monthly: { interval: "month", interval_count: 1 },
  };
  for (const [cadence, recurring] of Object.entries(schedules)) {
    contract.cadence = cadence;
    assert.equal(await start(), "https://stripe.example/pay");
    const [session, options] = create.mock.calls.at(-1).arguments;
    assert.equal(session.mode, "subscription");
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
  previous = { id: "cs_1", status: "open", url: "https://stripe.example/resume", metadata: { qbg_contract: "contract-1" } };
  assert.equal(await start(), previous.url);
  assert.equal(create.mock.callCount(), 3);
  previous.metadata.qbg_contract = "contract-0";
  assert.equal(await start(), "https://stripe.example/pay");
  assert.deepEqual(expire.mock.calls[0].arguments, ["cs_1"]);

  subscriptions.push({ status: "past_due" });
  await assert.rejects(start(), /already exists/);
  subscriptions.pop();
  contract.starts_on = shiftDay(1);
  await assert.rejects(start(), /signed contract/);
  rows.booth_rental_contracts = null;
  await assert.rejects(start(), /signed contract/);
  assert.equal(create.mock.callCount(), 4);
  // Past renters can still open their invoices.
  await rentBillingUrl(account.user.id, "manage");
  assert.deepEqual(portal.mock.calls[0].arguments[0], { customer, return_url: site + "/account/salon" });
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

  // Resuming in the billing portal cannot outlast the contract.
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
  form.set("status", "ended");
  assert.match((await save()).success, /No more rent/);
  assert.deepEqual(syncRentBilling.mock.calls[0].arguments, [id]);
  syncRentBilling.mock.mockImplementation(async () => { throw new Error("Stripe down"); });
  mock.method(console, "error", () => {});
  assert.match((await save()).error, /Save it again/);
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

test("dashboard guard requires the configured organization and an allowed role", async () => {
  const shared = {
    "server-only": {},
    "@/app/supabase/server": () => ({}),
    "@/lib/auth": { requireUser: async () => account.user },
  };
  const { ORGANIZATION_ROLES, normalizeRole } = importTS("lib/organizations.ts", shared);
  const membership = { organizationId: "qbg", role: "member" };
  const { requireBusinessDashboardAccess } = importTS("lib/business-dashboard.ts", {
    ...shared,
    "next/navigation": {
      notFound() {
        throw new Error("Not found");
      },
    },
    "@/lib/organizations": { ORGANIZATION_ROLES, getMyMemberships: async () => [membership] },
  });
  process.env.QBG_ORGANIZATION_ID = "qbg";
  for (const role of ["owner", " Admin ", "MEMBER"]) {
    membership.role = normalizeRole(role);
    assert.equal((await requireBusinessDashboardAccess()).membership, membership);
  }
  membership.role = "guest";
  await assert.rejects(requireBusinessDashboardAccess(), /Not found/);
  membership.role = "owner";
  membership.organizationId = "other";
  await assert.rejects(requireBusinessDashboardAccess(), /Not found/);
  delete process.env.QBG_ORGANIZATION_ID;
  mock.method(console, "warn", () => {});
  await assert.rejects(requireBusinessDashboardAccess(), /Not found/);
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
