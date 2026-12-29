import assert from "node:assert/strict";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

// ---------------------------------------------------------------------------
// SalonFlow HTTP end-to-end checks.
//
// Usage:
//   1. Start a server against a disposable database, e.g.
//        SALONFLOW_DB_PATH=/tmp/salonflow-e2e.db PORT=3100 npm run start
//   2. Run:
//        BASE_URL=http://127.0.0.1:3100 SALONFLOW_DB_PATH=/tmp/salonflow-e2e.db node scripts/e2e.mjs
//
// The script only needs read access to the database to look up seeded ids
// (services, staff, categories) — every change goes through HTTP.
// ---------------------------------------------------------------------------

const BASE = (process.env.BASE_URL || "http://127.0.0.1:3100").replace(/\/+$/, "");
const dbPath = process.env.SALONFLOW_DB_PATH || path.join(process.cwd(), "data", "salonflow.db");
const SESSION_COOKIE = "salonflow_session";

const BELLE = { slug: "studio-belle", email: "owner@studiobelle.demo", password: "StudioBelle2026!" };
const LUMIERE = { slug: "lumiere-beauty", email: "owner@lumiere.demo", password: "Lumiere2026!" };
const CUSTOMER = {
  customerName: "E2E Test Guest",
  customerPhone: "+383 44 555 777",
  customerEmail: "e2e.guest@example.com",
  note: "Automated end-to-end test booking",
};
const LUMIERE_CUSTOMER = {
  ...CUSTOMER,
  customerName: "E2E Lumiere Guest",
  customerEmail: "e2e.lumiere@example.com",
};

// 1x1 transparent PNG.
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let passed = 0;
const failures = [];
let currentSection = "";

function section(title) {
  currentSection = title;
  console.log(`\n${title}`);
}

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (error) {
    failures.push({ section: currentSection, name, error });
    console.log(`  FAIL ${name}`);
    const line = String(error?.message ?? error).split("\n")[0];
    console.log(`       ${line}`);
  }
}

async function http(method, urlPath, options = {}) {
  const headers = { ...(options.headers || {}) };
  // Most checks assert English copy, so default the language cookie to English
  // unless a test asks for Albanian (lang: "sq") or no cookie at all (lang: null).
  const langCookie = options.lang === null ? null : `sf_lang=${options.lang ?? "en"}`;
  const cookies = [options.cookie, langCookie].filter(Boolean);
  if (cookies.length > 0) headers.cookie = cookies.join("; ");
  if (options.ip) headers["x-forwarded-for"] = options.ip;
  let body;
  if (options.form) {
    body = options.form;
  } else if (options.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(options.body);
  }
  const response = await fetch(BASE + urlPath, { method, headers, body, redirect: "manual" });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Non-JSON response (HTML page or media file).
  }
  const setCookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  return { status: response.status, headers: response.headers, text, json, setCookies };
}

function sessionCookieFrom(response) {
  const raw = response.setCookies.find((value) => value.startsWith(`${SESSION_COOKIE}=`));
  if (!raw) return null;
  const value = raw.slice(SESSION_COOKIE.length + 1).split(";")[0];
  return value ? `${SESSION_COOKIE}=${value}` : null;
}

function expectApiError(response, status, code, fieldKeys = []) {
  assert.equal(response.status, status, `expected HTTP ${status} (${code}), got ${response.status}: ${response.text.slice(0, 200)}`);
  assert.ok(response.json, `expected a JSON error body, got: ${response.text.slice(0, 200)}`);
  assert.equal(response.json.ok, false);
  assert.equal(response.json.error?.code, code, `expected code ${code}, got ${response.json.error?.code}`);
  for (const key of fieldKeys) {
    assert.ok(response.json.error?.fieldErrors && key in response.json.error.fieldErrors, `missing field error "${key}"`);
  }
}

function dbGet(sql, ...params) {
  const db = new DatabaseSync(dbPath);
  try {
    return db.prepare(sql).get(...params);
  } finally {
    db.close();
  }
}

function isoAddDays(iso, days) {
  const date = new Date(`${iso}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Shared state between ordered steps.
const ctx = {
  belleId: null,
  lumiereId: null,
  classicId: null,
  artaId: null,
  nailsCategoryId: null,
  belleGalleryId: null,
  belleTestimonialId: null,
  belleCookie: null,
  lumiereCookie: null,
  booking: null,
  manageToken: null,
  manageUrl: null,
  requestId: null,
  dateA: null,
  slot0: null,
  slot1: null,
  slot2: null,
  mediaUrl: null,
  e2eServiceId: null,
  e2eCategoryId: null,
  e2eParkingId: null,
  bookingB3: null,
};

async function findOpenDates(slug, serviceId, { minSlots = 1, skipClosedDate = null } = {}) {
  const today = new Date().toISOString().slice(0, 10);
  const results = [];
  for (let offset = 2; offset <= 40; offset += 1) {
    const date = isoAddDays(today, offset);
    if (date === skipClosedDate) continue;
    const response = await http("GET", `/api/businesses/${slug}/availability?serviceId=${serviceId}&date=${date}`);
    if (response.status !== 200) continue;
    const slots = response.json.availability?.slots ?? [];
    if (slots.length >= minSlots) results.push({ date, slots, availability: response.json.availability });
    if (results.length >= 4) break;
  }
  return results;
}

// ---------------------------------------------------------------------------
// Wait for the server, then read seeded ids from the database
// ---------------------------------------------------------------------------

let ready = false;
for (let attempt = 0; attempt < 40 && !ready; attempt += 1) {
  try {
    const response = await fetch(`${BASE}/`);
    if (response.status === 200) ready = true;
  } catch {
    // Server still starting.
  }
  if (!ready) await new Promise((resolve) => setTimeout(resolve, 500));
}
if (!ready) {
  console.error(`Could not reach ${BASE}. Start the server first (see the header of scripts/e2e.mjs).`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
section("Storefront pages");
// ---------------------------------------------------------------------------

await test("Root page lists both demo businesses and the platform branding", async () => {
  const response = await http("GET", "/");
  assert.equal(response.status, 200);
  assert.ok(response.text.includes("SalonFlow"));
  assert.ok(response.text.includes("Studio Belle"));
  assert.ok(/Lumi(è|&egrave;|&#232;|%C3%A8)re|Beauty Atelier/.test(response.text), "Lumière listing missing");
});

await test("Studio Belle storefront pages render", async () => {
  for (const urlPath of [
    "/b/studio-belle",
    "/b/studio-belle/services",
    "/b/studio-belle/gallery",
    "/b/studio-belle/location",
    "/b/studio-belle/about",
    "/b/studio-belle/book",
    "/b/studio-belle/manage",
  ]) {
    const response = await http("GET", urlPath);
    assert.equal(response.status, 200, `${urlPath} returned ${response.status}`);
    assert.ok(response.text.includes("Studio Belle"), `${urlPath} is missing the business name`);
  }
  const home = await http("GET", "/b/studio-belle");
  assert.ok(!home.text.includes("Nora Kelmendi") && !home.text.includes("Beauty Atelier"), "Lumière content leaked into Studio Belle");
  const services = await http("GET", "/b/studio-belle/services");
  assert.ok(services.text.includes("Classic Manicure"));
  assert.ok(services.text.includes("Precision Haircut"));
});

await test("Lumière storefront only shows its own content", async () => {
  const home = await http("GET", "/b/lumiere-beauty");
  assert.equal(home.status, 200);
  assert.ok(home.text.includes("Lumi"), "Lumière brand missing");
  const services = await http("GET", "/b/lumiere-beauty/services");
  assert.equal(services.status, 200);
  assert.ok(!services.text.includes("Classic Manicure"), "Studio Belle service leaked into Lumière's page");
  assert.ok(!services.text.includes("Precision Haircut"), "Studio Belle service leaked into Lumière's page");
  assert.ok(!services.text.includes("Arta Krasniqi"), "Studio Belle stylist leaked into Lumière's page");
});

await test("Location & parking page shows address, map, parking and directions", async () => {
  const belle = await http("GET", "/b/studio-belle/location");
  assert.equal(belle.status, 200);
  assert.ok(belle.text.includes("How to find us"));
  assert.ok(belle.text.includes("Our address"));
  assert.ok(belle.text.includes("Rr. Garibaldi 24"), "studio address missing");
  assert.ok(belle.text.includes("/images/location-studio-belle.webp"), "shop exterior photo missing");
  assert.ok(belle.text.includes("Loading the map"), "map should render with a loading state");
  assert.ok(belle.text.includes("destination=42.6594417,21.1591727"), "Get directions should use the studio coordinates");
  assert.ok(belle.text.includes("https://maps.apple.com/?daddr=42.6594417,21.1591727"), "Apple Maps link missing");
  assert.ok(belle.text.includes("Where to park before your visit"));
  assert.ok(belle.text.includes("Private parking") && belle.text.includes("Not available"), "Studio Belle should report no private parking");
  assert.ok(belle.text.includes("Garibaldi street parking"), "seeded parking missing");
  assert.ok(belle.text.includes("038 Parking Center"));
  assert.ok(belle.text.includes("Navigate to parking"));
  assert.ok(belle.text.includes("Show route"));
  assert.ok(belle.text.includes("destination=42.6613495,21.1553216"), "parking navigation link should use the parking coordinates");
  assert.ok(!belle.text.includes("Tophane underground garage"), "Lumière parking leaked into Studio Belle's page");

  const lumiere = await http("GET", "/b/lumiere-beauty/location");
  assert.equal(lumiere.status, 200);
  assert.ok(lumiere.text.includes("Rr. Lidhja e Prizrenit 18"));
  assert.ok(lumiere.text.includes("/images/location-lumiere.webp"));
  assert.ok(lumiere.text.includes("3 parking spaces reserved for clients."), "private parking spaces should be shown");
  assert.ok(lumiere.text.includes("Tophane underground garage"));
  assert.ok(!lumiere.text.includes("Garibaldi street parking"), "Studio Belle parking leaked into Lumière's page");
  assert.ok(!lumiere.text.includes("038 Parking Center"), "Studio Belle parking leaked into Lumière's page");

  const sq = await http("GET", "/b/studio-belle/location", { lang: null });
  assert.equal(sq.status, 200);
  assert.ok(sq.text.includes("Si të na gjeni"), "location page should default to Albanian");
  assert.ok(sq.text.includes("Adresa e studios"));
  assert.ok(sq.text.includes("Shko te parkingu"));

  const asset = await fetch(`${BASE}/images/location-studio-belle.webp`);
  assert.equal(asset.status, 200, "shop exterior photo should be served");
  assert.equal(asset.headers.get("content-type"), "image/webp");
});

await test("Albanian is the default language; sf_lang=en switches to English", async () => {
  const rootSq = await http("GET", "/", { lang: null });
  assert.equal(rootSq.status, 200);
  assert.ok(rootSq.text.includes('lang="sq"'), "root page should default to Albanian");
  assert.ok(rootSq.text.includes("Zgjidh një biznes"), "root page is missing Albanian copy");
  const rootEn = await http("GET", "/", { lang: "en" });
  assert.ok(rootEn.text.includes('lang="en"'), "root page should honour sf_lang=en");
  assert.ok(rootEn.text.includes("Online booking that works"), "root page is missing English copy");

  const storeSq = await http("GET", "/b/studio-belle", { lang: null });
  assert.ok(storeSq.text.includes('lang="sq"'), "storefront should default to Albanian");
  assert.ok(storeSq.text.includes("Mirë se vini në"), "storefront is missing Albanian copy");
  const storeEn = await http("GET", "/b/studio-belle", { lang: "en" });
  assert.ok(storeEn.text.includes("Welcome to"), "storefront should switch to English");

  const loginSq = await http("GET", "/admin/login", { lang: null });
  assert.ok(loginSq.text.includes("Mirë se vini përsëri"), "admin login should default to Albanian");
  const loginEn = await http("GET", "/admin/login", { lang: "en" });
  assert.ok(loginEn.text.includes("Welcome back"), "admin login should switch to English");
});

await test("Unknown business slug returns 404", async () => {
  const response = await http("GET", "/b/does-not-exist");
  assert.equal(response.status, 404);
});

await test("Admin login page never contains credentials", async () => {
  const response = await http("GET", "/admin/login");
  assert.equal(response.status, 200);
  assert.ok(response.text.includes("Welcome back"));
  for (const secret of [BELLE.email, BELLE.password, LUMIERE.email, LUMIERE.password]) {
    assert.ok(!response.text.includes(secret), `login page leaks ${secret}`);
  }
  const home = await http("GET", "/b/studio-belle");
  assert.ok(!home.text.includes(BELLE.email) && !home.text.includes(BELLE.password), "storefront leaks admin credentials");
});

await test("Admin dashboard redirects unauthenticated visitors to the login page", async () => {
  for (const urlPath of ["/admin", "/admin/appointments", "/admin/website"]) {
    const response = await http("GET", urlPath);
    assert.ok([301, 302, 303, 307, 308].includes(response.status), `${urlPath} returned ${response.status}`);
    const location = response.headers.get("location") || "";
    assert.ok(location.startsWith("/admin/login"), `${urlPath} redirected to ${location}`);
  }
});

await test("Admin APIs reject unauthenticated calls with 401", async () => {
  const checks = [
    ["POST", "/api/admin/categories", { body: { name: "Nope" } }],
    ["PATCH", "/api/admin/business/profile", { body: { name: "Hijacked" } }],
    ["PUT", "/api/admin/business/schedule", { body: { autoConfirm: true } }],
    ["PATCH", "/api/admin/bookings/1", { body: { action: "cancel" } }],
    ["POST", "/api/admin/media", {}],
    ["POST", "/api/admin/parking", { body: { name: "Nope", lat: 42.66, lng: 21.16 } }],
    ["PATCH", "/api/admin/parking/1", { body: { name: "Nope" } }],
    ["DELETE", "/api/admin/parking/1", undefined],
  ];
  for (const [method, urlPath, options] of checks) {
    const response = await http(method, urlPath, options);
    expectApiError(response, 401, "UNAUTHORIZED");
  }
});

// ---------------------------------------------------------------------------
section("Public booking API");
// ---------------------------------------------------------------------------

ctx.belleId = dbGet("SELECT id FROM businesses WHERE slug = ?", BELLE.slug).id;
ctx.lumiereId = dbGet("SELECT id FROM businesses WHERE slug = ?", LUMIERE.slug).id;
ctx.classicId = dbGet("SELECT id FROM services WHERE business_id = ? AND name = ?", ctx.belleId, "Classic Manicure").id;
ctx.artaId = dbGet("SELECT id FROM staff WHERE business_id = ? AND name = ?", ctx.belleId, "Arta Krasniqi").id;
ctx.nailsCategoryId = dbGet(
  "SELECT c.id FROM service_categories c WHERE c.business_id = ? AND c.name = ?",
  ctx.belleId,
  "Nails",
).id;
ctx.belleGalleryId = dbGet("SELECT id FROM gallery_items WHERE business_id = ? ORDER BY id LIMIT 1", ctx.belleId).id;
ctx.belleTestimonialId = dbGet("SELECT id FROM testimonials WHERE business_id = ? ORDER BY id LIMIT 1", ctx.belleId).id;
const lumiereService = dbGet(
  "SELECT id, name FROM services WHERE business_id = ? AND is_active = 1 ORDER BY sort_order, id LIMIT 1",
  ctx.lumiereId,
);

await test("Availability validates its query parameters", async () => {
  expectApiError(await http("GET", "/api/businesses/studio-belle/availability?date=2030-01-01"), 400, "VALIDATION", ["serviceId"]);
  expectApiError(
    await http("GET", `/api/businesses/studio-belle/availability?serviceId=${ctx.classicId}&date=bad`),
    400,
    "VALIDATION",
    ["date"],
  );
  expectApiError(await http("GET", "/api/businesses/nope/availability?serviceId=1&date=2030-01-01"), 404, "BUSINESS_NOT_FOUND");
  expectApiError(
    await http("GET", `/api/businesses/studio-belle/availability?serviceId=${lumiereService.id}&date=${isoAddDays(new Date().toISOString().slice(0, 10), 3)}`),
    404,
    "SERVICE_NOT_FOUND",
  );
});

function addMinutes(hhmm, minutes) {
  const [h, m] = hhmm.split(":").map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function minutesOf(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

await test("Availability returns bookable slots for upcoming open days", async () => {
  // Pick the first open day that offers three non-overlapping starts (the service lasts 45 min).
  const open = await findOpenDates(BELLE.slug, ctx.classicId, { minSlots: 3 });
  let picked = null;
  for (const entry of open) {
    const first = entry.slots[0];
    const second = entry.slots.find((slot) => minutesOf(slot.time) >= minutesOf(first.time) + 45);
    const third = second && entry.slots.find((slot) => minutesOf(slot.time) >= minutesOf(second.time) + 45);
    if (second && third) {
      picked = { date: entry.date, first, second, third };
      break;
    }
  }
  assert.ok(picked, "no open date with three spaced slots was found in the next 40 days");
  ctx.dateA = picked.date;
  ctx.slot0 = picked.first.time;
  ctx.slot1 = picked.second.time;
  ctx.slot2 = picked.third.time;
  assert.equal(picked.first.endTime, addMinutes(ctx.slot0, 45), "endTime should be start + 45 minutes");
  assert.ok(Array.isArray(picked.first.staffIds) && picked.first.staffIds.length > 0);
  assert.ok(ctx.slot0 !== ctx.slot1 && ctx.slot1 !== ctx.slot2);
});

await test("Booking validation reports field errors", async () => {
  const response = await http("POST", "/api/businesses/studio-belle/bookings", {
    body: { serviceId: ctx.classicId, staffId: "any", date: ctx.dateA, startTime: ctx.slot0, customerName: "A", customerPhone: "1", customerEmail: "nope" },
  });
  expectApiError(response, 400, "VALIDATION", ["customerName", "customerPhone", "customerEmail"]);
});

await test("A guest can create a booking and receives a private manage link", async () => {
  const response = await http("POST", "/api/businesses/studio-belle/bookings", {
    body: { serviceId: ctx.classicId, staffId: "any", date: ctx.dateA, startTime: ctx.slot0, ...CUSTOMER },
  });
  assert.equal(response.status, 201, response.text.slice(0, 300));
  const { booking, manageToken, manageUrl } = response.json;
  ctx.booking = booking;
  ctx.manageToken = manageToken;
  ctx.manageUrl = manageUrl;
  assert.match(booking.reference, /^SB-[A-Z0-9]{6}$/);
  assert.equal(booking.status, "pending");
  assert.equal(booking.date, ctx.dateA);
  assert.equal(booking.startTime, ctx.slot0);
  assert.equal(booking.endTime, addMinutes(ctx.slot0, 45));
  assert.equal(booking.priceCents, 2200);
  assert.equal(booking.customerName, "E2E Test Guest");
  assert.equal(booking.isDemo, false);
  assert.match(manageToken, /^[a-f0-9]{48}$/);
  assert.equal(manageUrl, `/b/studio-belle/booking/${manageToken}`);
  assert.equal(booking.manageToken, undefined, "booking payload must not repeat the manage token");
  assert.ok(!response.text.includes("password") && !response.text.includes(BELLE.email));
});

await test("The same slot cannot be double-booked", async () => {
  const response = await http("POST", "/api/businesses/studio-belle/bookings", {
    body: { serviceId: ctx.classicId, staffId: ctx.artaId, date: ctx.dateA, startTime: ctx.slot0, ...CUSTOMER },
  });
  expectApiError(response, 409, "SLOT_UNAVAILABLE");
});

await test("The booked slot disappears from availability", async () => {
  const response = await http("GET", `/api/businesses/studio-belle/availability?serviceId=${ctx.classicId}&date=${ctx.dateA}`);
  assert.equal(response.status, 200);
  const times = response.json.availability.slots.map((slot) => slot.time);
  assert.ok(!times.includes(ctx.slot0), "booked slot is still offered");
  assert.ok(times.includes(ctx.slot1) && times.includes(ctx.slot2), "the next free slots should remain");
});

await test("Confirmation page is reachable by token and not by other businesses", async () => {
  const page = await http("GET", ctx.manageUrl);
  assert.equal(page.status, 200);
  assert.ok(page.text.includes(ctx.booking.reference));
  // The same token under another business's slug must render "not found" and leak nothing.
  const rejected = await http("GET", `/b/lumiere-beauty/booking/${ctx.manageToken}`);
  assert.equal(rejected.status, 200);
  assert.ok(rejected.text.includes("Booking link not found"), "another business's slug must not resolve the booking");
  assert.ok(!rejected.text.includes(ctx.booking.reference), "booking reference leaked under another business's slug");
  assert.ok(!rejected.text.includes("E2E Test Guest"), "customer name leaked under another business's slug");
  const bogus = await http("GET", `/b/studio-belle/booking/${"0".repeat(48)}`);
  assert.equal(bogus.status, 200);
  assert.ok(bogus.text.includes("Booking link not found"));
});

await test("Booking lookup requires reference plus matching email", async () => {
  const ok = await http("POST", "/api/businesses/studio-belle/bookings/lookup", {
    body: { reference: ctx.booking.reference.toLowerCase(), email: "E2E.GUEST@example.com" },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.manageUrl, ctx.manageUrl);
  const wrongEmail = await http("POST", "/api/businesses/studio-belle/bookings/lookup", {
    body: { reference: ctx.booking.reference, email: "intruder@example.com" },
  });
  expectApiError(wrongEmail, 404, "BOOKING_NOT_FOUND");
  const wrongBusiness = await http("POST", "/api/businesses/lumiere-beauty/bookings/lookup", {
    body: { reference: ctx.booking.reference, email: CUSTOMER.customerEmail },
  });
  expectApiError(wrongBusiness, 404, "BOOKING_NOT_FOUND");
});

await test("A guest can request a reschedule", async () => {
  const response = await http("POST", `/api/businesses/studio-belle/bookings/${ctx.manageToken}/reschedule`, {
    body: { date: ctx.dateA, time: ctx.slot2, message: "Could we move a little later?" },
  });
  assert.equal(response.status, 200, response.text.slice(0, 300));
  const request = response.json.request;
  ctx.requestId = request.id;
  assert.equal(request.status, "open");
  assert.equal(request.requestedDate, ctx.dateA);
  assert.equal(request.requestedTime, ctx.slot2);
});

await test("Cross-business booking attempts are rejected", async () => {
  const response = await http("POST", "/api/businesses/lumiere-beauty/bookings", {
    body: { serviceId: ctx.classicId, staffId: "any", date: ctx.dateA, startTime: "10:00", ...CUSTOMER },
  });
  expectApiError(response, 400, "VALIDATION", ["serviceId"]);
});

let lumiereBooking = null;

await test("Lumière accepts online bookings and confirms them immediately (auto-confirm)", async () => {
  const open = await findOpenDates(LUMIERE.slug, lumiereService.id, { minSlots: 1 });
  assert.ok(open.length > 0, "no open Lumière dates found");
  const { date, slots } = open[0];
  const response = await http("POST", "/api/businesses/lumiere-beauty/bookings", {
    body: { serviceId: lumiereService.id, staffId: "any", date, startTime: slots[0].time, ...LUMIERE_CUSTOMER },
  });
  assert.equal(response.status, 201, response.text.slice(0, 300));
  lumiereBooking = response.json.booking;
  assert.equal(lumiereBooking.status, "confirmed");
  assert.match(lumiereBooking.reference, /^[A-Z]{2,4}-[A-Z0-9]{6}$/);
  assert.ok(!lumiereBooking.reference.startsWith("SB-"), "reference prefix should identify the business");
});

// ---------------------------------------------------------------------------
section("Administrator authentication and dashboard");
// ---------------------------------------------------------------------------

await test("Wrong credentials are rejected", async () => {
  const response = await http("POST", "/api/admin/login", {
    body: { email: BELLE.email, password: "definitely-wrong" },
  });
  expectApiError(response, 401, "INVALID_CREDENTIALS");
});

await test("Studio Belle owner can sign in; external redirects are ignored", async () => {
  const response = await http("POST", "/api/admin/login", {
    body: { email: BELLE.email, password: BELLE.password, redirect: "https://evil.example/phish" },
  });
  assert.equal(response.status, 200, response.text.slice(0, 300));
  assert.equal(response.json.user.email, BELLE.email);
  assert.equal(response.json.redirect, "/admin");
  const rawCookie = response.setCookies.find((value) => value.startsWith(`${SESSION_COOKIE}=`));
  assert.ok(rawCookie, "session cookie missing");
  assert.ok(/HttpOnly/i.test(rawCookie), "session cookie must be HttpOnly");
  assert.ok(/SameSite=lax/i.test(rawCookie), "session cookie must be SameSite=Lax");
  ctx.belleCookie = sessionCookieFrom(response);
  const body = JSON.stringify(response.json);
  assert.ok(!body.includes("password") && !body.includes("hash"), "login response leaks credential data");
});

await test("Internal admin redirects are preserved", async () => {
  const response = await http("POST", "/api/admin/login", {
    body: { email: BELLE.email, password: BELLE.password, redirect: "/admin/website" },
  });
  assert.equal(response.status, 200);
  assert.equal(response.json.redirect, "/admin/website");
  // Same owner signing in twice is fine; keep the first cookie for later checks.
});

await test("Signed-in owner can open every dashboard page", async () => {
  const pages = [
    ["/admin", "Studio Belle"],
    ["/admin/appointments", "Appointment"],
    ["/admin/services", "Classic Manicure"],
    ["/admin/staff", "Arta Krasniqi"],
    ["/admin/gallery", "Gallery"],
    ["/admin/website", "Website"],
    ["/admin/testimonials", "review"],
  ];
  for (const [urlPath, needle] of pages) {
    const response = await http("GET", urlPath, { cookie: ctx.belleCookie });
    assert.equal(response.status, 200, `${urlPath} returned ${response.status}`);
    assert.ok(response.text.toLowerCase().includes(needle.toLowerCase()), `${urlPath} is missing "${needle}"`);
  }
  const login = await http("GET", "/admin/login", { cookie: ctx.belleCookie });
  assert.ok([301, 302, 303, 307, 308].includes(login.status), "signed-in owners should be sent to the dashboard");
  assert.equal(login.headers.get("location"), "/admin");
});

// ---------------------------------------------------------------------------
section("Admin appointment actions (over HTTP)");
// ---------------------------------------------------------------------------

await test("Owner confirms the pending booking", async () => {
  const response = await http("PATCH", `/api/admin/bookings/${ctx.booking.id}`, {
    cookie: ctx.belleCookie,
    body: { action: "confirm" },
  });
  assert.equal(response.status, 200, response.text.slice(0, 300));
  assert.equal(response.json.booking.status, "confirmed");
  const again = await http("PATCH", `/api/admin/bookings/${ctx.booking.id}`, {
    cookie: ctx.belleCookie,
    body: { action: "confirm" },
  });
  expectApiError(again, 409, "INVALID_TRANSITION");
});

await test("Owner approves the reschedule request and the booking moves", async () => {
  const response = await http("POST", `/api/admin/reschedule-requests/${ctx.requestId}`, {
    cookie: ctx.belleCookie,
    body: { action: "approve" },
  });
  assert.equal(response.status, 200, response.text.slice(0, 300));
  const booking = response.json.booking;
  assert.equal(booking.startTime, ctx.slot2);
  assert.equal(booking.date, ctx.dateA);
  assert.equal(booking.status, "confirmed");
  const request = booking.requests.find((entry) => entry.id === ctx.requestId);
  assert.equal(request.status, "applied", "approved request must be reported as applied right away");
  const handled = await http("POST", `/api/admin/reschedule-requests/${ctx.requestId}`, {
    cookie: ctx.belleCookie,
    body: { action: "decline" },
  });
  expectApiError(handled, 409, "ALREADY_HANDLED");
});

await test("Guest cancels by token; the slot is released and a second cancel is refused", async () => {
  const before = await http("GET", `/api/businesses/studio-belle/availability?serviceId=${ctx.classicId}&date=${ctx.dateA}`);
  const beforeTimes = before.json.availability.slots.map((slot) => slot.time);
  // The approved reschedule moved the booking from slot0 to slot2, so slot0 is free again and slot2 is taken.
  assert.ok(beforeTimes.includes(ctx.slot0), "slot released by the approved reschedule should be bookable again");
  assert.ok(beforeTimes.includes(ctx.slot1));
  assert.ok(!beforeTimes.includes(ctx.slot2), "slot taken by the approved reschedule should not be offered");

  const cancel = await http("POST", `/api/businesses/studio-belle/bookings/${ctx.manageToken}/cancel`);
  assert.equal(cancel.status, 200, cancel.text.slice(0, 300));
  assert.equal(cancel.json.booking.status, "cancelled");
  assert.equal(cancel.json.booking.cancelledBy, "customer");

  const again = await http("POST", `/api/businesses/studio-belle/bookings/${ctx.manageToken}/cancel`);
  expectApiError(again, 409, "ALREADY_CANCELLED");

  const wrongSlug = await http("POST", `/api/businesses/lumiere-beauty/bookings/${ctx.manageToken}/cancel`);
  expectApiError(wrongSlug, 404, "BOOKING_NOT_FOUND");

  const after = await http("GET", `/api/businesses/studio-belle/availability?serviceId=${ctx.classicId}&date=${ctx.dateA}`);
  const afterTimes = after.json.availability.slots.map((slot) => slot.time);
  assert.ok(afterTimes.includes(ctx.slot0) && afterTimes.includes(ctx.slot1) && afterTimes.includes(ctx.slot2), "cancelled slots should be bookable again");
});

let bookingB2 = null;

await test("Owner rejects a pending booking and the slot is released", async () => {
  const created = await http("POST", "/api/businesses/studio-belle/bookings", {
    body: { serviceId: ctx.classicId, staffId: "any", date: ctx.dateA, startTime: ctx.slot1, ...CUSTOMER },
  });
  assert.equal(created.status, 201, created.text.slice(0, 300));
  bookingB2 = created.json.booking;
  const rejected = await http("PATCH", `/api/admin/bookings/${bookingB2.id}`, {
    cookie: ctx.belleCookie,
    body: { action: "reject" },
  });
  assert.equal(rejected.status, 200);
  assert.equal(rejected.json.booking.status, "cancelled");
  assert.equal(rejected.json.booking.cancelledBy, "admin");
  const availability = await http("GET", `/api/businesses/studio-belle/availability?serviceId=${ctx.classicId}&date=${ctx.dateA}`);
  assert.ok(availability.json.availability.slots.map((slot) => slot.time).includes(ctx.slot1));
});

await test("Owner reschedules, completes and cannot cancel a completed appointment", async () => {
  const created = await http("POST", "/api/businesses/studio-belle/bookings", {
    body: { serviceId: ctx.classicId, staffId: "any", date: ctx.dateA, startTime: ctx.slot1, ...CUSTOMER },
  });
  assert.equal(created.status, 201, created.text.slice(0, 300));
  ctx.bookingB3 = created.json.booking;

  // 23:00 is outside every opening window, so no specialist can take the slot.
  const clash = await http("PATCH", `/api/admin/bookings/${ctx.bookingB3.id}`, {
    cookie: ctx.belleCookie,
    body: { action: "reschedule", date: ctx.dateA, startTime: "23:00", staffId: "any" },
  });
  expectApiError(clash, 409, "SLOT_UNAVAILABLE");

  const moved = await http("PATCH", `/api/admin/bookings/${ctx.bookingB3.id}`, {
    cookie: ctx.belleCookie,
    body: { action: "reschedule", date: ctx.dateA, startTime: ctx.slot0, staffId: "any" },
  });
  assert.equal(moved.status, 200, moved.text.slice(0, 300));
  assert.equal(moved.json.booking.startTime, ctx.slot0);
  assert.equal(moved.json.booking.status, "confirmed");

  const completed = await http("PATCH", `/api/admin/bookings/${ctx.bookingB3.id}`, {
    cookie: ctx.belleCookie,
    body: { action: "complete" },
  });
  assert.equal(completed.status, 200);
  assert.equal(completed.json.booking.status, "completed");
  ctx.bookingB3 = completed.json.booking;

  const cancel = await http("PATCH", `/api/admin/bookings/${ctx.bookingB3.id}`, {
    cookie: ctx.belleCookie,
    body: { action: "cancel" },
  });
  expectApiError(cancel, 409, "INVALID_TRANSITION");

  const unknown = await http("PATCH", `/api/admin/bookings/${ctx.bookingB3.id}`, {
    cookie: ctx.belleCookie,
    body: { action: "teleport" },
  });
  expectApiError(unknown, 400, "INVALID_ACTION");

  const availability = await http("GET", `/api/businesses/studio-belle/availability?serviceId=${ctx.classicId}&date=${ctx.dateA}`);
  const times = availability.json.availability.slots.map((slot) => slot.time);
  assert.ok(!times.includes(ctx.slot0), "rescheduled slot is occupied");
  assert.ok(times.includes(ctx.slot1), "the released slot is bookable again");
});

// ---------------------------------------------------------------------------
section("Admin content APIs");
// ---------------------------------------------------------------------------

await test("Image upload stores validated images and serves them publicly", async () => {
  const form = new FormData();
  form.append("file", new Blob([TINY_PNG], { type: "image/png" }), "e2e-sample.png");
  const upload = await http("POST", "/api/admin/media", { cookie: ctx.belleCookie, form });
  assert.equal(upload.status, 201, upload.text.slice(0, 300));
  const media = upload.json.media;
  assert.equal(media.mime, "image/png");
  assert.equal(media.size, TINY_PNG.length);
  assert.match(media.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  assert.equal(media.url, `/api/media/${media.id}`);
  ctx.mediaUrl = media.url;

  const served = await fetch(BASE + media.url);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get("content-type"), "image/png");
  assert.equal(served.headers.get("x-content-type-options"), "nosniff");
  const bytes = Buffer.from(await served.arrayBuffer());
  assert.ok(bytes.equals(TINY_PNG), "served bytes differ from the uploaded image");

  const missing = await http("GET", "/api/media/11111111-1111-1111-1111-111111111111");
  expectApiError(missing, 404, "NOT_FOUND");
  expectApiError(await http("GET", "/api/media/not-a-uuid"), 404, "NOT_FOUND");
});

await test("Non-image uploads are refused", async () => {
  const form = new FormData();
  form.append("file", new Blob(["<svg onload=alert(1)>"], { type: "image/svg+xml" }), "payload.svg");
  const upload = await http("POST", "/api/admin/media", { cookie: ctx.belleCookie, form });
  expectApiError(upload, 415, "UNSUPPORTED_TYPE");
});

await test("Website customization validates and persists; the public site updates live", async () => {
  const badLink = await http("PATCH", "/api/admin/business/profile", {
    cookie: ctx.belleCookie,
    body: { instagram: "javascript:alert(1)" },
  });
  expectApiError(badLink, 400, "VALIDATION", ["instagram"]);

  const badColor = await http("PATCH", "/api/admin/business/profile", {
    cookie: ctx.belleCookie,
    body: { themePrimary: "tomato" },
  });
  expectApiError(badColor, 400, "VALIDATION", ["themePrimary"]);

  const badImage = await http("PATCH", "/api/admin/business/profile", {
    cookie: ctx.belleCookie,
    body: { heroImage: "https://evil.example/tracker.png" },
  });
  expectApiError(badImage, 400, "VALIDATION", ["heroImage"]);

  const ok = await http("PATCH", "/api/admin/business/profile", {
    cookie: ctx.belleCookie,
    body: { themePrimary: "#aa5500", heroTitle: "E2E Custom Headline", heroImage: ctx.mediaUrl },
  });
  assert.equal(ok.status, 200, ok.text.slice(0, 300));
  assert.equal(ok.json.business.themePrimary, "#aa5500");
  assert.equal(ok.json.business.heroTitle, "E2E Custom Headline");
  assert.equal(ok.json.business.heroImage, ctx.mediaUrl);

  const home = await http("GET", "/b/studio-belle");
  assert.ok(home.text.includes("E2E Custom Headline"), "new headline is not rendered on the storefront");
  assert.ok(home.text.includes("--brand-primary") && home.text.includes("#aa5500"), "new colour is not applied on the storefront");
  assert.ok(home.text.includes(ctx.mediaUrl), "uploaded hero image is not referenced");

  const other = await http("GET", "/b/lumiere-beauty");
  assert.ok(!other.text.includes("E2E Custom Headline"), "customization leaked to another business");
  assert.ok(!other.text.includes("#aa5500"), "theme colour leaked to another business");
});

await test("Location, coordinates and parking spots are managed from the admin and shown live", async () => {
  const original = dbGet(
    "SELECT location_lat, location_lng, location_notes, private_parking, private_parking_spaces, private_parking_notes FROM businesses WHERE id = ?",
    ctx.belleId,
  );

  expectApiError(
    await http("PATCH", "/api/admin/business/profile", { cookie: ctx.belleCookie, body: { locationLat: "95" } }),
    400,
    "VALIDATION",
    ["locationLat"],
  );
  expectApiError(
    await http("PATCH", "/api/admin/business/profile", { cookie: ctx.belleCookie, body: { locationLat: "42.66", locationLng: "" } }),
    400,
    "VALIDATION",
    ["locationLng"],
  );
  expectApiError(
    await http("PATCH", "/api/admin/business/profile", { cookie: ctx.belleCookie, body: { privateParkingSpaces: 900 } }),
    400,
    "VALIDATION",
    ["privateParkingSpaces"],
  );
  expectApiError(
    await http("PATCH", "/api/admin/business/profile", {
      cookie: ctx.belleCookie,
      body: { locationImage: "https://evil.example/x.webp" },
    }),
    400,
    "VALIDATION",
    ["locationImage"],
  );

  const moved = await http("PATCH", "/api/admin/business/profile", {
    cookie: ctx.belleCookie,
    body: {
      locationLat: "42.6615",
      locationLng: "21.1625",
      locationNotes: "E2E entrance note",
      privateParking: true,
      privateParkingSpaces: "2",
      privateParkingNotes: "E2E private bays",
    },
  });
  assert.equal(moved.status, 200, moved.text.slice(0, 300));
  assert.equal(moved.json.business.locationLat, 42.6615);
  assert.equal(moved.json.business.locationLng, 21.1625);
  assert.equal(moved.json.business.privateParking, true);
  assert.equal(moved.json.business.privateParkingSpaces, 2);

  let page = await http("GET", "/b/studio-belle/location");
  assert.ok(page.text.includes("destination=42.6615,21.1625"), "updated coordinates should drive the directions links");
  assert.ok(page.text.includes("E2E entrance note"));
  assert.ok(page.text.includes("2 parking spaces reserved for clients."));
  assert.ok(page.text.includes("E2E private bays"));
  const otherPage = await http("GET", "/b/lumiere-beauty/location");
  assert.ok(!otherPage.text.includes("E2E entrance note"), "location notes leaked to another business");
  assert.ok(!otherPage.text.includes("42.6615,21.1625"), "coordinates leaked to another business");

  expectApiError(
    await http("POST", "/api/admin/parking", { cookie: ctx.belleCookie, body: { name: "A", lat: "", lng: "" } }),
    400,
    "VALIDATION",
    ["name", "lat", "lng"],
  );
  expectApiError(
    await http("POST", "/api/admin/parking", {
      cookie: ctx.belleCookie,
      body: { name: "Bad spot", lat: 120, lng: 21, imageUrl: "https://evil.example/p.png" },
    }),
    400,
    "VALIDATION",
    ["lat", "imageUrl"],
  );

  const created = await http("POST", "/api/admin/parking", {
    cookie: ctx.belleCookie,
    body: {
      name: "E2E Parking Garage",
      address: "Rr. Test 1",
      description: "Temporary garage for the end-to-end test.",
      lat: "42.6590",
      lng: "21.1600",
      priceInfo: "€1 / hour",
      isFree: false,
      availability: "Open 24/7",
      restrictions: "Max 2 hours",
      imageUrl: "",
    },
  });
  assert.equal(created.status, 201, created.text.slice(0, 300));
  const spot = created.json.parking;
  ctx.e2eParkingId = spot.id;
  assert.equal(spot.isDemo, false, "admin-created parking is real data, not demo data");
  assert.equal(spot.lat, 42.659);
  assert.equal(spot.lng, 21.16);

  page = await http("GET", "/b/studio-belle/location");
  assert.ok(page.text.includes("E2E Parking Garage"), "new parking spot is not visible publicly");
  assert.ok(page.text.includes("Rr. Test 1"));
  assert.ok(page.text.includes("€1 / hour"));
  assert.ok(page.text.includes("Open 24/7"));
  assert.ok(page.text.includes("Max 2 hours"));
  assert.ok(page.text.includes("destination=42.659,21.16"), "parking navigation link should use the stored coordinates");
  const otherParking = await http("GET", "/b/lumiere-beauty/location");
  assert.ok(!otherParking.text.includes("E2E Parking Garage"), "parking leaked to another business");

  const updated = await http("PATCH", `/api/admin/parking/${spot.id}`, {
    cookie: ctx.belleCookie,
    body: { priceInfo: "Free first hour", isFree: true, restrictions: "Validate at the desk", imageUrl: ctx.mediaUrl },
  });
  assert.equal(updated.status, 200, updated.text.slice(0, 300));
  assert.equal(updated.json.parking.name, "E2E Parking Garage", "partial updates must keep the name");
  assert.equal(updated.json.parking.priceInfo, "Free first hour");
  assert.equal(updated.json.parking.isFree, true);
  assert.equal(updated.json.parking.imageUrl, ctx.mediaUrl);

  page = await http("GET", "/b/studio-belle/location");
  assert.ok(page.text.includes("Free first hour"));
  assert.ok(page.text.includes("Validate at the desk"));
  assert.ok(page.text.includes(ctx.mediaUrl), "parking photo is not rendered");

  expectApiError(
    await http("PATCH", `/api/admin/parking/${spot.id}`, { cookie: ctx.belleCookie, body: { lat: "999" } }),
    400,
    "VALIDATION",
    ["lat"],
  );
  assert.equal(dbGet("SELECT name AS v FROM parking_locations WHERE id = ?", spot.id).v, "E2E Parking Garage");

  const adminPage = await http("GET", "/admin/website", { cookie: ctx.belleCookie });
  assert.equal(adminPage.status, 200);
  assert.ok(adminPage.text.includes("Location &amp; parking"), "admin website page is missing the location tab");

  // Restore the seeded location profile (the temporary parking spot is removed at the end).
  const restored = await http("PATCH", "/api/admin/business/profile", {
    cookie: ctx.belleCookie,
    body: {
      locationLat: String(original.location_lat),
      locationLng: String(original.location_lng),
      locationNotes: original.location_notes,
      privateParking: Boolean(original.private_parking),
      privateParkingSpaces: original.private_parking_spaces === null ? "" : String(original.private_parking_spaces),
      privateParkingNotes: original.private_parking_notes,
    },
  });
  assert.equal(restored.status, 200, restored.text.slice(0, 300));
  assert.equal(restored.json.business.locationLat, original.location_lat);
  assert.equal(restored.json.business.locationLng, original.location_lng);
  assert.equal(restored.json.business.privateParking, Boolean(original.private_parking));
});

await test("Schedule and booking rules can be updated and invalid hours are rejected", async () => {
  const invalid = await http("PUT", "/api/admin/business/schedule", {
    cookie: ctx.belleCookie,
    body: { hours: [{ dayOfWeek: 1, isClosed: false, openTime: "18:00", closeTime: "09:00" }] },
  });
  expectApiError(invalid, 400, "VALIDATION", ["hours"]);

  const ok = await http("PUT", "/api/admin/business/schedule", {
    cookie: ctx.belleCookie,
    body: {
      autoConfirm: true,
      slotIntervalMinutes: 30,
      maxAdvanceDays: 45,
      minNoticeHours: 2,
      closedDates: [{ date: isoAddDays(ctx.dateA, 35), reason: "E2E closed day" }],
    },
  });
  assert.equal(ok.status, 200, ok.text.slice(0, 300));
  assert.equal(ok.json.business.autoConfirm, true);
  assert.equal(ok.json.hours.length, 7);
  assert.equal(ok.json.closedDates.length, 1);
  assert.equal(ok.json.closedDates[0].reason, "E2E closed day");
});

await test("Categories and services: create, validate, update, delete", async () => {
  const category = await http("POST", "/api/admin/categories", { cookie: ctx.belleCookie, body: { name: "E2E Category" } });
  assert.equal(category.status, 201, category.text.slice(0, 300));
  ctx.e2eCategoryId = category.json.category.id;

  const duplicate = await http("POST", "/api/admin/categories", { cookie: ctx.belleCookie, body: { name: "e2e category" } });
  expectApiError(duplicate, 400, "VALIDATION", ["name"]);

  const badService = await http("POST", "/api/admin/services", {
    cookie: ctx.belleCookie,
    body: { name: "X", categoryId: ctx.e2eCategoryId, priceCents: -5, durationMinutes: 1, imageUrl: "https://evil.example/x.png" },
  });
  expectApiError(badService, 400, "VALIDATION", ["name", "priceCents", "durationMinutes", "imageUrl"]);

  const created = await http("POST", "/api/admin/services", {
    cookie: ctx.belleCookie,
    body: {
      name: "E2E Service",
      categoryId: ctx.e2eCategoryId,
      description: "Created by the HTTP end-to-end test",
      priceCents: 3300,
      durationMinutes: 30,
      imageUrl: ctx.mediaUrl,
      isActive: true,
      staffIds: [ctx.artaId],
    },
  });
  assert.equal(created.status, 201, created.text.slice(0, 300));
  const service = created.json.service;
  ctx.e2eServiceId = service.id;
  assert.equal(service.isDemo, false);
  assert.equal(service.priceCents, 3300);
  assert.equal(service.imageUrl, ctx.mediaUrl);
  const links = dbGet("SELECT COUNT(*) AS count, MIN(staff_id) AS staff FROM staff_services WHERE service_id = ?", service.id);
  assert.equal(links.count, 1, "the service should be linked to exactly the selected specialist");
  assert.equal(links.staff, ctx.artaId);

  const updated = await http("PATCH", `/api/admin/services/${service.id}`, {
    cookie: ctx.belleCookie,
    body: { name: "E2E Service v2", priceCents: 3400, durationMinutes: 45 },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.service.name, "E2E Service v2");
  assert.equal(updated.json.service.priceCents, 3400);
  assert.equal(updated.json.service.durationMinutes, 45);

  const publicServices = await http("GET", "/b/studio-belle/services");
  assert.ok(publicServices.text.includes("E2E Service v2"), "new service is not visible on the public catalog");

  const inUse = await http("DELETE", `/api/admin/categories/${ctx.e2eCategoryId}`, { cookie: ctx.belleCookie });
  expectApiError(inUse, 409, "CATEGORY_IN_USE");

  const protectedService = await http("DELETE", `/api/admin/services/${ctx.classicId}`, { cookie: ctx.belleCookie });
  expectApiError(protectedService, 409, "SERVICE_HAS_BOOKINGS");
});

await test("Staff: create with hours, breaks and days off, update and delete", async () => {
  const bad = await http("POST", "/api/admin/staff", {
    cookie: ctx.belleCookie,
    body: {
      name: "E2E Stylist",
      hours: [{ dayOfWeek: 2, startTime: "10:00", endTime: "16:00" }],
      breaks: [{ dayOfWeek: 2, startTime: "13:00", endTime: "12:00", label: "Broken break" }],
    },
  });
  expectApiError(bad, 400, "VALIDATION", ["breaks"]);

  const created = await http("POST", "/api/admin/staff", {
    cookie: ctx.belleCookie,
    body: {
      name: "E2E Stylist",
      role: "Guest artist",
      bio: "Temporary team member for the end-to-end test.",
      imageUrl: "",
      isActive: true,
      serviceIds: [ctx.classicId],
      hours: [{ dayOfWeek: 2, startTime: "10:00", endTime: "16:00" }],
      breaks: [{ dayOfWeek: 2, startTime: "12:00", endTime: "12:30", label: "Lunch" }],
      timeOff: [{ date: ctx.dateA, startTime: "", endTime: "", reason: "E2E day off" }],
    },
  });
  assert.equal(created.status, 201, created.text.slice(0, 300));
  const member = created.json.staff;
  assert.equal(member.hours.length, 1);
  assert.equal(member.breaks.length, 1);
  assert.equal(member.timeOff.length, 1);
  assert.ok(member.serviceIds.includes(ctx.classicId));

  const updated = await http("PATCH", `/api/admin/staff/${member.id}`, {
    cookie: ctx.belleCookie,
    body: { role: "Senior guest artist", isActive: false },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.staff.role, "Senior guest artist");
  assert.equal(updated.json.staff.isActive, false);
  assert.equal(updated.json.staff.hours.length, 1, "updating other fields must not wipe the schedule");

  const removed = await http("DELETE", `/api/admin/staff/${member.id}`, { cookie: ctx.belleCookie });
  assert.equal(removed.status, 200);
  const missing = await http("DELETE", `/api/admin/staff/${member.id}`, { cookie: ctx.belleCookie });
  expectApiError(missing, 404, "STAFF_NOT_FOUND");

  const protectedStaff = await http("DELETE", `/api/admin/staff/${ctx.artaId}`, { cookie: ctx.belleCookie });
  expectApiError(protectedStaff, 409, "STAFF_HAS_BOOKINGS");
});

await test("Gallery: upload-backed items can be created, edited and deleted", async () => {
  const bad = await http("POST", "/api/admin/gallery", {
    cookie: ctx.belleCookie,
    body: { title: "E2E look", category: "Nails", imageUrl: "https://evil.example/pic.png" },
  });
  expectApiError(bad, 400, "VALIDATION", ["imageUrl"]);

  const created = await http("POST", "/api/admin/gallery", {
    cookie: ctx.belleCookie,
    body: { title: "E2E look", category: "Nails", imageUrl: ctx.mediaUrl },
  });
  assert.equal(created.status, 201, created.text.slice(0, 300));
  const item = created.json.item;
  assert.equal(item.isDemo, false);
  assert.equal(item.imageUrl, ctx.mediaUrl);

  const gallery = await http("GET", "/b/studio-belle/gallery");
  assert.ok(gallery.text.includes("E2E look"), "new gallery item is not visible publicly");

  const updated = await http("PATCH", `/api/admin/gallery/${item.id}`, {
    cookie: ctx.belleCookie,
    body: { title: "E2E look updated" },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.item.title, "E2E look updated");
  assert.equal(updated.json.item.imageUrl, ctx.mediaUrl);

  const removed = await http("DELETE", `/api/admin/gallery/${item.id}`, { cookie: ctx.belleCookie });
  assert.equal(removed.status, 200);
  expectApiError(await http("DELETE", `/api/admin/gallery/${item.id}`, { cookie: ctx.belleCookie }), 404, "GALLERY_NOT_FOUND");
});

await test("Reviews: validation, create, hide and delete", async () => {
  const bad = await http("POST", "/api/admin/testimonials", {
    cookie: ctx.belleCookie,
    body: { authorName: "A", quote: "short", rating: 9 },
  });
  expectApiError(bad, 400, "VALIDATION", ["authorName", "quote", "rating"]);

  const created = await http("POST", "/api/admin/testimonials", {
    cookie: ctx.belleCookie,
    body: { authorName: "E2E Guest", context: "Gel manicure", quote: "Wonderful end-to-end experience at the studio.", rating: 5, isActive: true },
  });
  assert.equal(created.status, 201, created.text.slice(0, 300));
  const review = created.json.testimonial;
  assert.equal(review.isDemo, false);

  // The homepage features the first three active reviews, so move the new one to the front.
  const pinned = await http("PATCH", `/api/admin/testimonials/${review.id}`, {
    cookie: ctx.belleCookie,
    body: { sortOrder: -1 },
  });
  assert.equal(pinned.status, 200);
  assert.equal(pinned.json.testimonial.sortOrder, -1);

  const homeWithReview = await http("GET", "/b/studio-belle");
  assert.ok(homeWithReview.text.includes("E2E Guest"), "new review is not visible publicly");

  const hidden = await http("PATCH", `/api/admin/testimonials/${review.id}`, {
    cookie: ctx.belleCookie,
    body: { isActive: false },
  });
  assert.equal(hidden.status, 200);
  assert.equal(hidden.json.testimonial.isActive, false);
  const homeHidden = await http("GET", "/b/studio-belle");
  assert.ok(!homeHidden.text.includes("E2E Guest"), "hidden review should not render on the storefront");
  // The admin table still lists hidden reviews.
  const adminReviews = await http("GET", "/admin/testimonials", { cookie: ctx.belleCookie });
  assert.ok(adminReviews.text.includes("E2E Guest"));

  const removed = await http("DELETE", `/api/admin/testimonials/${review.id}`, { cookie: ctx.belleCookie });
  assert.equal(removed.status, 200);
  expectApiError(await http("DELETE", `/api/admin/testimonials/${review.id}`, { cookie: ctx.belleCookie }), 404, "TESTIMONIAL_NOT_FOUND");
});

// ---------------------------------------------------------------------------
section("Data separation between businesses");
// ---------------------------------------------------------------------------

await test("Lumière owner can sign in and only sees Lumière content", async () => {
  const response = await http("POST", "/api/admin/login", { body: { email: LUMIERE.email, password: LUMIERE.password } });
  assert.equal(response.status, 200, response.text.slice(0, 300));
  assert.equal(response.json.user.email, LUMIERE.email);
  ctx.lumiereCookie = sessionCookieFrom(response);
  assert.ok(ctx.lumiereCookie);

  const staff = await http("GET", "/admin/staff", { cookie: ctx.lumiereCookie });
  assert.equal(staff.status, 200);
  assert.ok(staff.text.includes("Nora Kelmendi"), "Lumière staff page should list its own team");
  assert.ok(!staff.text.includes("Arta Krasniqi"), "Studio Belle staff leaked into Lumière's dashboard");

  const services = await http("GET", "/admin/services", { cookie: ctx.lumiereCookie });
  assert.equal(services.status, 200);
  assert.ok(services.text.includes(lumiereService.name), "Lumière services should be listed");
  assert.ok(!services.text.includes("Classic Manicure"), "Studio Belle services leaked into Lumière's dashboard");
  assert.ok(!services.text.includes("E2E Service v2"), "Studio Belle services leaked into Lumière's dashboard");

  const appointments = await http("GET", "/admin/appointments", { cookie: ctx.lumiereCookie });
  assert.equal(appointments.status, 200);
  assert.ok(!appointments.text.includes("E2E Test Guest"), "Studio Belle appointments leaked into Lumière's dashboard");
  assert.ok(!appointments.text.includes(ctx.booking.reference), "Studio Belle booking reference leaked into Lumière's dashboard");

  const overview = await http("GET", "/admin", { cookie: ctx.lumiereCookie });
  assert.equal(overview.status, 200);
  assert.ok(!overview.text.includes("E2E Test Guest"));
});

await test("Lumière admin cannot modify Studio Belle records by ID", async () => {
  const attempts = [
    ["PATCH", `/api/admin/services/${ctx.e2eServiceId}`, { priceCents: 1 }, 404, "SERVICE_NOT_FOUND"],
    ["DELETE", `/api/admin/services/${ctx.e2eServiceId}`, undefined, 404, "SERVICE_NOT_FOUND"],
    ["DELETE", `/api/admin/staff/${ctx.artaId}`, undefined, 404, "STAFF_NOT_FOUND"],
    ["PATCH", `/api/admin/bookings/${ctx.bookingB3.id}`, { action: "cancel" }, 404, "BOOKING_NOT_FOUND"],
    ["PATCH", `/api/admin/gallery/${ctx.belleGalleryId}`, { title: "Hijacked" }, 404, "GALLERY_NOT_FOUND"],
    ["DELETE", `/api/admin/gallery/${ctx.belleGalleryId}`, undefined, 404, "GALLERY_NOT_FOUND"],
    ["DELETE", `/api/admin/testimonials/${ctx.belleTestimonialId}`, undefined, 404, "TESTIMONIAL_NOT_FOUND"],
    ["DELETE", `/api/admin/categories/${ctx.nailsCategoryId}`, undefined, 404, "CATEGORY_NOT_FOUND"],
    ["POST", `/api/admin/reschedule-requests/${ctx.requestId}`, { action: "decline" }, 404, "REQUEST_NOT_FOUND"],
    ["PATCH", `/api/admin/parking/${ctx.e2eParkingId}`, { name: "Hijacked parking" }, 404, "PARKING_NOT_FOUND"],
    ["DELETE", `/api/admin/parking/${ctx.e2eParkingId}`, undefined, 404, "PARKING_NOT_FOUND"],
  ];
  for (const [method, urlPath, body, status, code] of attempts) {
    const response = await http(method, urlPath, { cookie: ctx.lumiereCookie, body });
    expectApiError(response, status, code);
  }

  // Nothing was modified by the rejected attempts.
  assert.equal(dbGet("SELECT price_cents AS v FROM services WHERE id = ?", ctx.e2eServiceId).v, 3400);
  assert.equal(dbGet("SELECT status AS v FROM bookings WHERE id = ?", ctx.bookingB3.id).v, "completed");
  assert.equal(dbGet("SELECT title AS v FROM gallery_items WHERE id = ?", ctx.belleGalleryId).v.startsWith("Hijacked"), false);
  assert.ok(dbGet("SELECT id FROM testimonials WHERE id = ?", ctx.belleTestimonialId), "Belle testimonial was deleted by another business");
  assert.ok(dbGet("SELECT id FROM staff WHERE id = ?", ctx.artaId), "Belle staff member was deleted by another business");
  const parking = dbGet("SELECT name FROM parking_locations WHERE id = ?", ctx.e2eParkingId);
  assert.ok(parking, "Belle parking spot was deleted by another business");
  assert.equal(parking.name, "E2E Parking Garage", "Belle parking spot was renamed by another business");
  const gallery = await http("GET", "/b/studio-belle/gallery");
  assert.ok(!gallery.text.includes("Hijacked"));
});

await test("Lumière customization stays on Lumière's website", async () => {
  const ok = await http("PATCH", "/api/admin/business/profile", {
    cookie: ctx.lumiereCookie,
    body: { tagline: "LUMIERE-E2E-TAGLINE" },
  });
  assert.equal(ok.status, 200, ok.text.slice(0, 300));
  const lumiereHome = await http("GET", "/b/lumiere-beauty");
  assert.ok(lumiereHome.text.includes("LUMIERE-E2E-TAGLINE"));
  const belleHome = await http("GET", "/b/studio-belle");
  assert.ok(!belleHome.text.includes("LUMIERE-E2E-TAGLINE"), "Lumière copy leaked into Studio Belle's website");
  assert.ok(belleHome.text.includes("E2E Custom Headline"), "Studio Belle's own customization was overwritten");
});

await test("Studio Belle's owner can still clean up its own records", async () => {
  const removedService = await http("DELETE", `/api/admin/services/${ctx.e2eServiceId}`, { cookie: ctx.belleCookie });
  assert.equal(removedService.status, 200);
  const removedCategory = await http("DELETE", `/api/admin/categories/${ctx.e2eCategoryId}`, { cookie: ctx.belleCookie });
  assert.equal(removedCategory.status, 200);
  const services = await http("GET", "/b/studio-belle/services");
  assert.ok(!services.text.includes("E2E Service v2"));

  const removedParking = await http("DELETE", `/api/admin/parking/${ctx.e2eParkingId}`, { cookie: ctx.belleCookie });
  assert.equal(removedParking.status, 200, removedParking.text.slice(0, 300));
  expectApiError(
    await http("DELETE", `/api/admin/parking/${ctx.e2eParkingId}`, { cookie: ctx.belleCookie }),
    404,
    "PARKING_NOT_FOUND",
  );
  const location = await http("GET", "/b/studio-belle/location");
  assert.ok(!location.text.includes("E2E Parking Garage"), "deleted parking spot is still rendered publicly");
});

// ---------------------------------------------------------------------------
section("Logout and rate limiting");
// ---------------------------------------------------------------------------

await test("Logging out invalidates the session on the server", async () => {
  const logout = await http("POST", "/api/admin/logout", { cookie: ctx.lumiereCookie });
  assert.equal(logout.status, 200);
  const reused = await http("POST", "/api/admin/categories", { cookie: ctx.lumiereCookie, body: { name: "After logout" } });
  expectApiError(reused, 401, "UNAUTHORIZED");

  const logoutBelle = await http("POST", "/api/admin/logout", { cookie: ctx.belleCookie });
  assert.equal(logoutBelle.status, 200);
  const reusedBelle = await http("PATCH", "/api/admin/business/profile", { cookie: ctx.belleCookie, body: { name: "Hijacked" } });
  expectApiError(reusedBelle, 401, "UNAUTHORIZED");
  const redirect = await http("GET", "/admin", { cookie: ctx.belleCookie });
  assert.ok([301, 302, 303, 307, 308].includes(redirect.status), "expired session should redirect to login");
});

await test("Repeated failed sign-ins are rate limited", async () => {
  const ip = "203.0.113.77";
  let firstBlocked = null;
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    const response = await http("POST", "/api/admin/login", {
      ip,
      body: { email: "nobody@e2e.invalid", password: `wrong-${attempt}` },
    });
    if (response.status === 429) {
      firstBlocked = { attempt, response };
      break;
    }
    expectApiError(response, 401, "INVALID_CREDENTIALS");
  }
  assert.ok(firstBlocked, "sign-in attempts were never rate limited");
  assert.ok(firstBlocked.attempt <= 9, `rate limit kicked in too late (attempt ${firstBlocked.attempt})`);
  const retryAfter = Number(firstBlocked.response.headers.get("retry-after"));
  assert.ok(Number.isFinite(retryAfter) && retryAfter > 0, "Retry-After header missing on 429");
  assert.equal(firstBlocked.response.json.error.code, "RATE_LIMITED");
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length > 0) {
  for (const failure of failures) {
    console.error(`\n[${failure.section}] ${failure.name}\n${failure.error?.stack ?? failure.error}`);
  }
  process.exitCode = 1;
}
