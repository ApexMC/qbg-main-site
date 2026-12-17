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
