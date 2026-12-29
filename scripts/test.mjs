import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// ---------------------------------------------------------------------------
// Isolated test database: every run seeds a throwaway SQLite file in the OS
// temp directory, so the real data/salonflow.db is never touched.
// ---------------------------------------------------------------------------

const dbPath = path.join(os.tmpdir(), `salonflow-test-${process.pid}-${Date.now()}.db`);
process.env.SALONFLOW_DB_PATH = dbPath;

process.on("exit", () => {
  try {
    getDb().close();
  } catch {
    // Already closed or never opened.
  }
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      fs.rmSync(`${dbPath}${suffix}`, { force: true });
    } catch {
      // The OS cleans up temp files even if a handle is still open.
    }
  }
});

const { getDb } = await import("../src/lib/db.ts");
const businesses = await import("../src/lib/businesses.ts");
const bookings = await import("../src/lib/bookings.ts");
const admin = await import("../src/lib/admin.ts");
const {
  BookingError,
  adminRescheduleBooking,
  cancelBookingByToken,
  createPublicBooking,
  getBookingById,
  getPublicAvailability,
  lookupBookingForCustomer,
  requestRescheduleByToken,
  resolveRescheduleRequest,
  updateBookingStatusAdmin,
} = bookings;

const db = getDb(); // Creates schema + demo data in the temp database.

// ---------------------------------------------------------------------------
// Tiny test runner
// ---------------------------------------------------------------------------

let passed = 0;
const failures = [];

function section(title) {
  console.log(`\n${title}`);
}

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (error) {
    failures.push({ name, error });
    console.log(`  FAIL ${name}`);
    console.log(`       ${String(error?.stack ?? error).split("\n").slice(0, 3).join("\n       ")}`);
  }
}

function expectError(fn, status, code, fieldKeys = []) {
  let caught = null;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught, `expected BookingError ${status} ${code}, but no error was thrown`);
  assert.ok(caught instanceof BookingError, `expected BookingError, got ${caught}`);
  assert.equal(caught.status, status, `status mismatch: ${caught.code} — ${caught.message}`);
  if (code) assert.equal(caught.code, code, `code mismatch: ${caught.message}`);
  for (const key of fieldKeys) {
    assert.ok(caught.fieldErrors && key in caught.fieldErrors, `missing field error "${key}"`);
  }
  return caught;
}

// ---------------------------------------------------------------------------
// Fixture: clean appointment slate (services, staff, hours and breaks stay)
// ---------------------------------------------------------------------------

db.exec("DELETE FROM reschedule_requests; DELETE FROM bookings; DELETE FROM staff_time_off;");

const belle = businesses.getBusinessBySlug("studio-belle");
const lumiere = businesses.getBusinessBySlug("lumiere-beauty");
assert.ok(belle && lumiere, "demo businesses should be seeded");

const belleServices = Object.fromEntries(businesses.getServices(belle.id).map((service) => [service.name, service]));
const belleStaff = Object.fromEntries(businesses.getStaff(belle.id).map((member) => [member.name, member]));
const classic = belleServices["Classic Manicure"]; // 45 min, Arta only
const precision = belleServices["Precision Haircut & Finish"]; // 60 min, Elira + Blerina
const eventStyling = belleServices["Event Styling"]; // 60 min, Elira + Blerina
const arta = belleStaff["Arta Krasniqi"];
const elira = belleStaff["Elira Berisha"];
const blerina = belleStaff["Blerina Gashi"];

assert.ok(classic && precision && eventStyling && arta && elira && blerina, "seed fixtures should exist");

// Monday 2027-03-01 08:00 in Europe/Belgrade (UTC+1). Every call receives an
// explicit `now`, so results never depend on when the suite is executed.
const NOW = new Date("2027-03-01T07:00:00.000Z");
const MON = "2027-03-01";
const TUE = "2027-03-02";
const WED = "2027-03-03";
const THU = "2027-03-04";
const FRI = "2027-03-05";
const SAT = "2027-03-06";
const SUN = "2027-03-07";
const NEXT_MON = "2027-03-08";

const customer = (overrides = {}) => ({
  customerName: "Test Customer",
  customerPhone: "+383 44 123 456",
  customerEmail: "test.customer@example.com",
  ...overrides,
});

const book = (slug, payload, now = NOW) => createPublicBooking(slug, payload, now);
const slotTimes = (availability) => availability.slots.map((slot) => slot.time);

// ---------------------------------------------------------------------------
section("Availability · opening hours, breaks, notice and closed days");
// ---------------------------------------------------------------------------

test("Monday: notice period skips early slots, lunch break is blocked, last slot fits working hours", () => {
  // now is 08:00, minimum notice is 2 h → nothing before 10:00.
  // Arta works Mon 09:00–17:00 (business 09:00–19:00) with a 13:00–13:30 lunch break.
  const availability = getPublicAvailability(belle, classic.id, MON, null, NOW);
  const times = slotTimes(availability);
  assert.ok(times.length > 0);
  assert.equal(times[0], "10:00");
  assert.ok(!times.includes("09:00") && !times.includes("09:30"), "slots before the notice cutoff must be hidden");
  assert.ok(!times.includes("12:30"), "a 12:30 start (12:30–13:15) overlaps the 13:00 lunch break");
  assert.ok(!times.includes("13:00"), "a 13:00 start overlaps the lunch break");
  assert.ok(times.includes("13:30"), "a 13:30 start fits after the lunch break");
  assert.equal(times.at(-1), "16:00", "16:30 would end after Arta's 17:00 finish");
  assert.deepEqual(availability.slots[0].staffIds, [arta.id]);
  assert.equal(availability.slots[0].endTime, "10:45");
});

test("Late-evening 'now' only cuts same-day slots, never future days", () => {
  // 22:30 in Belgrade: today is over, but next Monday must still open at 09:00.
  const LATE = new Date("2027-03-01T21:30:00.000Z");
  assert.equal(getPublicAvailability(belle, classic.id, MON, null, LATE).slots.length, 0);
  const nextWeek = slotTimes(getPublicAvailability(belle, classic.id, NEXT_MON, null, LATE));
  assert.equal(nextWeek[0], "09:00");
  assert.equal(nextWeek.at(-1), "16:00");
  assert.ok(!nextWeek.includes("13:00"), "lunch break still blocks 13:00 on a future day");
});

test("Sunday: only Blerina works, so the Arta-only service has no slots", () => {
  const availability = getPublicAvailability(belle, classic.id, SUN, null, NOW);
  assert.equal(availability.slots.length, 0);
});

test("Sunday: Blerina's Sunday shift and break are respected for a shared service", () => {
  // Business 10:00–15:00, Blerina 10:00–15:00, break 12:30–13:00 (Elira does not work Sundays).
  const times = slotTimes(getPublicAvailability(belle, eventStyling.id, SUN, null, NOW));
  assert.equal(times[0], "10:00");
  assert.ok(!times.includes("12:00") && !times.includes("12:30"), "slots overlapping the 12:30–13:00 break are hidden");
  assert.equal(times.at(-1), "14:00", "a 14:00 start ends exactly at closing time");
});

test("Past dates, dates beyond the booking window and closed weekdays return a reason", () => {
  assert.equal(getPublicAvailability(belle, classic.id, "2027-02-27", null, NOW).reason, "past");
  assert.equal(getPublicAvailability(belle, classic.id, "2027-06-01", null, NOW).reason, "too_far");
  const lumiereService = businesses.getServices(lumiere.id, { activeOnly: true })[0];
  assert.equal(getPublicAvailability(lumiere, lumiereService.id, SUN, null, NOW).reason, "closed");
});

test("Closed dates block availability and bookings", () => {
  admin.saveBusinessHoursAndRules(belle.id, { closedDates: [{ date: NEXT_MON, reason: "Team day" }] });
  const availability = getPublicAvailability(belle, classic.id, NEXT_MON, null, NOW);
  assert.equal(availability.reason, "closed");
  assert.equal(availability.slots.length, 0);
  expectError(
    () => book("studio-belle", { serviceId: classic.id, staffId: "any", date: NEXT_MON, startTime: "10:00", ...customer() }),
    409,
    "SLOT_UNAVAILABLE",
  );
});

// ---------------------------------------------------------------------------
section("Creating a booking · duration, price snapshot, pending status");
// ---------------------------------------------------------------------------

let mondayBooking;

test("Booking snapshots service details and ends at start + duration", () => {
  const result = book("studio-belle", {
    serviceId: classic.id,
    staffId: arta.id,
    date: MON,
    startTime: "10:00",
    ...customer({ customerName: "  Anna Test  ", note: "First visit" }),
  });
  mondayBooking = result;
  const { booking } = result;
  assert.equal(booking.date, MON);
  assert.equal(booking.startTime, "10:00");
  assert.equal(booking.endTime, "10:45");
  assert.equal(booking.durationMinutes, 45);
  assert.equal(booking.priceCents, 2200);
  assert.equal(booking.serviceName, "Classic Manicure");
  assert.equal(booking.staffName, "Arta Krasniqi");
  assert.equal(booking.customerName, "Anna Test");
  assert.equal(booking.status, "pending", "Studio Belle has manual confirmation switched on");
  assert.equal(booking.source, "online");
  assert.equal(booking.isDemo, false, "customer bookings must never be flagged as demo data");
  assert.match(booking.reference, /^SB-[A-Z0-9]+$/);
  assert.match(result.manageToken, /^[a-f0-9]{48}$/);
  assert.equal(booking.manageToken, undefined, "public responses must not contain the manage token field");
});

test("Same slot cannot be double-booked", () => {
  expectError(
    () => book("studio-belle", { serviceId: classic.id, staffId: "any", date: MON, startTime: "10:00", ...customer() }),
    409,
    "SLOT_UNAVAILABLE",
  );
});

test("Overlapping appointments for the same specialist are rejected", () => {
  // 10:30–11:15 overlaps the existing 10:00–10:45 booking.
  expectError(
    () => book("studio-belle", { serviceId: classic.id, staffId: arta.id, date: MON, startTime: "10:30", ...customer() }),
    409,
    "SLOT_UNAVAILABLE",
  );
});

test("Availability hides taken and overlapping slots but keeps the next free one", () => {
  const times = slotTimes(getPublicAvailability(belle, classic.id, MON, null, NOW));
  assert.ok(!times.includes("10:00"));
  assert.ok(!times.includes("10:30"));
  assert.ok(times.includes("11:00"), "11:00 starts right after the 10:45 finish");
});

test("Validation errors list every invalid customer field", () => {
  expectError(
    () =>
      book("studio-belle", {
        serviceId: classic.id,
        staffId: "any",
        date: MON,
        startTime: "11:00",
        customerName: "A",
        customerPhone: "12",
        customerEmail: "not-an-email",
      }),
    400,
    "VALIDATION",
    ["customerName", "customerPhone", "customerEmail"],
  );
});

test("A specialist who does not perform the service is rejected", () => {
  expectError(
    () => book("studio-belle", { serviceId: classic.id, staffId: elira.id, date: MON, startTime: "11:00", ...customer() }),
    400,
    "VALIDATION",
    ["staffId"],
  );
});

test("Another business's service cannot be booked through a different slug", () => {
  expectError(
    () => book("lumiere-beauty", { serviceId: classic.id, staffId: "any", date: TUE, startTime: "10:00", ...customer() }),
    400,
    "VALIDATION",
    ["serviceId"],
  );
});

test("Inactive services disappear from availability and booking", () => {
  admin.updateService(belle.id, eventStyling.id, { isActive: false });
  try {
    expectError(() => getPublicAvailability(belle, eventStyling.id, SUN, null, NOW), 404, "SERVICE_NOT_FOUND");
    expectError(
      () => book("studio-belle", { serviceId: eventStyling.id, staffId: "any", date: SUN, startTime: "13:30", ...customer() }),
      400,
      "VALIDATION",
      ["serviceId"],
    );
  } finally {
    admin.updateService(belle.id, eventStyling.id, { isActive: true });
  }
});

test("Booking a slot inside a business break or outside opening hours fails", () => {
  // Monday 09:00 is before the 2 h notice cutoff at 08:00; 16:30 would end at 17:15.
  expectError(
    () => book("studio-belle", { serviceId: classic.id, staffId: arta.id, date: MON, startTime: "09:00", ...customer() }),
    409,
    "SLOT_UNAVAILABLE",
  );
  // Saturday the studio closes at 17:00, Arta finishes at 15:00; 14:30 + 45 min would overrun.
  expectError(
    () => book("studio-belle", { serviceId: classic.id, staffId: arta.id, date: SAT, startTime: "14:30", ...customer() }),
    409,
    "SLOT_UNAVAILABLE",
  );
});

// ---------------------------------------------------------------------------
section("Any-specialist assignment and staff eligibility");
// ---------------------------------------------------------------------------

test("Guests see per-specialist availability", () => {
  // Before any Tuesday bookings: Elira starts at 10:00, Blerina at 11:00.
  const forBlerina = getPublicAvailability(belle, precision.id, TUE, blerina.id, NOW);
  assert.equal(slotTimes(forBlerina)[0], "11:00", "Blerina's Tuesday shift starts at 11:00");
  assert.ok(!slotTimes(forBlerina).includes("10:00"));
  const forElira = getPublicAvailability(belle, precision.id, TUE, elira.id, NOW);
  assert.equal(slotTimes(forElira)[0], "10:00", "Elira's Tuesday shift starts at 10:00");
  assert.equal(slotTimes(forElira).at(-1), "17:00", "Elira's Tuesday shift ends at 18:00");
  assert.equal(slotTimes(forBlerina).at(-1), "18:00", "Blerina's Tuesday shift ends at 19:00");
  assert.ok(!slotTimes(forBlerina).includes("14:30") && slotTimes(forElira).includes("14:30"), "each stylist's own break applies");
});

test("'Any specialist' picks a free eligible stylist and falls back to the next one", () => {
  // Tuesday: Elira 10:00–18:00, Blerina 11:00–19:00, both perform Precision Haircut (60 min).
  const first = book("studio-belle", { serviceId: precision.id, staffId: "any", date: TUE, startTime: "10:00", ...customer() });
  assert.equal(first.booking.staffName, "Elira Berisha");
  assert.equal(first.booking.endTime, "11:00");

  const second = book("studio-belle", { serviceId: precision.id, staffId: "any", date: TUE, startTime: "11:00", ...customer() });
  assert.equal(second.booking.staffName, "Elira Berisha");

  const third = book("studio-belle", { serviceId: precision.id, staffId: "any", date: TUE, startTime: "11:00", ...customer() });
  assert.equal(third.booking.staffName, "Blerina Gashi", "Elira is busy, so the next eligible stylist takes it");

  expectError(
    () => book("studio-belle", { serviceId: precision.id, staffId: "any", date: TUE, startTime: "11:00", ...customer() }),
    409,
    "SLOT_UNAVAILABLE",
  );
});

test("A stylist who starts later cannot take an earlier slot even with 'any'", () => {
  // At 10:00 only Elira is working; she is booked now, Blerina starts at 11:00.
  const availability = getPublicAvailability(belle, precision.id, TUE, null, NOW);
  const ten = availability.slots.find((slot) => slot.time === "10:00");
  assert.equal(ten, undefined, "10:00 is fully booked after the tests above");
  const twelve = availability.slots.find((slot) => slot.time === "12:00");
  assert.ok(twelve);
  assert.deepEqual(twelve.staffIds, [elira.id, blerina.id]);
});

test("Guests see the booked slots reflected in per-specialist availability", () => {
  const forBlerina = getPublicAvailability(belle, precision.id, TUE, blerina.id, NOW);
  assert.equal(slotTimes(forBlerina)[0], "12:00", "Blerina is booked 11:00–12:00 by the test above");
  const forElira = getPublicAvailability(belle, precision.id, TUE, elira.id, NOW);
  assert.equal(slotTimes(forElira)[0], "12:00", "Elira is booked 10:00–11:00 and 11:00–12:00");
});

// ---------------------------------------------------------------------------
section("Staff time off · full days and partial hours");
// ---------------------------------------------------------------------------

test("A full day off removes all slots and blocks bookings for that specialist", () => {
  db.prepare("INSERT INTO staff_time_off (staff_id, date, start_time, end_time, reason) VALUES (?, ?, NULL, NULL, ?)").run(
    arta.id,
    WED,
    "Test day off",
  );
  const availability = getPublicAvailability(belle, classic.id, WED, null, NOW);
  assert.equal(availability.slots.length, 0);
  expectError(
    () => book("studio-belle", { serviceId: classic.id, staffId: arta.id, date: WED, startTime: "10:00", ...customer() }),
    409,
    "SLOT_UNAVAILABLE",
  );
});

test("A partial time-off window only blocks the overlapping slots", () => {
  db.prepare("INSERT INTO staff_time_off (staff_id, date, start_time, end_time, reason) VALUES (?, ?, ?, ?, ?)").run(
    arta.id,
    THU,
    "10:00",
    "12:00",
    "Test appointment",
  );
  const times = slotTimes(getPublicAvailability(belle, classic.id, THU, null, NOW));
  assert.equal(times[0], "09:00", "a 09:00–09:45 slot finishes before the 10:00 absence and is still bookable");
  assert.ok(!times.includes("09:30"), "09:30–10:15 overlaps the 10:00 start of the absence");
  assert.ok(!times.includes("10:00") && !times.includes("11:30"));
  assert.ok(times.includes("12:00"), "12:00–12:45 starts right after the absence");
  expectError(
    () => book("studio-belle", { serviceId: classic.id, staffId: arta.id, date: THU, startTime: "10:00", ...customer() }),
    409,
    "SLOT_UNAVAILABLE",
  );
});

// ---------------------------------------------------------------------------
section("Cancelling, lookup and status transitions");
// ---------------------------------------------------------------------------

test("Customers can look up a booking by reference and email", () => {
  const found = lookupBookingForCustomer("studio-belle", {
    reference: mondayBooking.booking.reference.toLowerCase(),
    email: "TEST.CUSTOMER@example.com",
  });
  assert.equal(found.booking.id, mondayBooking.booking.id);
  assert.equal(found.manageUrl, `/b/studio-belle/booking/${mondayBooking.manageToken}`);
  expectError(
    () => lookupBookingForCustomer("studio-belle", { reference: mondayBooking.booking.reference, email: "someone@else.com" }),
    404,
    "BOOKING_NOT_FOUND",
  );
  expectError(
    () => lookupBookingForCustomer("lumiere-beauty", { reference: mondayBooking.booking.reference, email: "test.customer@example.com" }),
    404,
    "BOOKING_NOT_FOUND",
    [],
  );
});

test("A manage token only works for its own business", () => {
  expectError(() => cancelBookingByToken("lumiere-beauty", mondayBooking.manageToken, NOW), 404, "BOOKING_NOT_FOUND");
});

test("Cancelling by token frees the slot and prevents a second cancel", () => {
  const cancelled = cancelBookingByToken("studio-belle", mondayBooking.manageToken, NOW);
  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.cancelledBy, "customer");
  assert.ok(cancelled.cancelledAt);
  expectError(() => cancelBookingByToken("studio-belle", mondayBooking.manageToken, NOW), 409, "ALREADY_CANCELLED");
  const times = slotTimes(getPublicAvailability(belle, classic.id, MON, null, NOW));
  assert.ok(times.includes("10:00"), "the cancelled slot is bookable again");
});

let completedBooking;

test("Admin status transitions: pending → confirmed → completed", () => {
  const rebooked = book("studio-belle", { serviceId: classic.id, staffId: "any", date: MON, startTime: "10:00", ...customer() });
  const id = rebooked.booking.id;
  assert.equal(updateBookingStatusAdmin(belle.id, id, "confirm", NOW).status, "confirmed");
  expectError(() => updateBookingStatusAdmin(belle.id, id, "confirm", NOW), 409, "INVALID_TRANSITION");
  const completed = updateBookingStatusAdmin(belle.id, id, "complete", NOW);
  assert.equal(completed.status, "completed");
  completedBooking = completed;
  expectError(() => updateBookingStatusAdmin(belle.id, id, "cancel", NOW), 409, "INVALID_TRANSITION");
  expectError(() => updateBookingStatusAdmin(belle.id, id, "complete", NOW), 409, "INVALID_TRANSITION");
  expectError(() => updateBookingStatusAdmin(belle.id, id, "explode", NOW), 400, "INVALID_ACTION");
  expectError(() => cancelBookingByToken("studio-belle", rebooked.manageToken, NOW), 409, "CANNOT_CANCEL");
});

test("Rejecting a pending booking cancels it as admin and releases the slot", () => {
  const thu = book("studio-belle", { serviceId: classic.id, staffId: "any", date: THU, startTime: "12:00", ...customer() });
  const rejected = updateBookingStatusAdmin(belle.id, thu.booking.id, "reject", NOW);
  assert.equal(rejected.status, "cancelled");
  assert.equal(rejected.cancelledBy, "admin");
  assert.ok(slotTimes(getPublicAvailability(belle, classic.id, THU, null, NOW)).includes("12:00"));
  expectError(() => updateBookingStatusAdmin(belle.id, thu.booking.id, "confirm", NOW), 409, "INVALID_TRANSITION");
});

test("Admin actions cannot reach another business's appointments", () => {
  expectError(() => updateBookingStatusAdmin(lumiere.id, completedBooking.id, "cancel", NOW), 404, "BOOKING_NOT_FOUND");
  assert.equal(getBookingById(lumiere.id, completedBooking.id), null);
});

// ---------------------------------------------------------------------------
section("Reschedule requests and admin rescheduling");
// ---------------------------------------------------------------------------

test("Reschedule requests validate their target and attach to the booking", () => {
  const token = (date, startTime) =>
    book("studio-belle", { serviceId: classic.id, staffId: "any", date, startTime, ...customer() });
  const fri1 = token(FRI, "10:00");
  globalThis.__fri1 = fri1;

  expectError(
    () => requestRescheduleByToken("studio-belle", fri1.manageToken, { date: FRI, time: "10:00", message: "Same slot" }, NOW),
    400,
    "VALIDATION",
    ["time"],
  );
  expectError(
    () => requestRescheduleByToken("studio-belle", fri1.manageToken, { date: "2027-02-01", time: "11:00" }, NOW),
    400,
    "VALIDATION",
    ["date"],
  );
  const request = requestRescheduleByToken(
    "studio-belle",
    fri1.manageToken,
    { date: SAT, time: "11:00", message: "Could we move to Saturday?" },
    NOW,
  );
  assert.equal(request.status, "open");
  assert.equal(request.requestedDate, SAT);
  assert.equal(request.requestedTime, "11:00");
  assert.equal(request.bookingId, fri1.booking.id);
  const loaded = getBookingById(belle.id, fri1.booking.id);
  assert.equal(loaded.requests.length, 1);
  assert.equal(loaded.requests[0].status, "open");
});

test("Declining keeps the original time; handled requests cannot be resolved twice", () => {
  const fri1 = globalThis.__fri1;
  const request = getBookingById(belle.id, fri1.booking.id).requests[0];
  expectError(() => resolveRescheduleRequest(lumiere.id, request.id, "decline", NOW), 404, "REQUEST_NOT_FOUND");
  const declined = resolveRescheduleRequest(belle.id, request.id, "decline", NOW);
  assert.equal(declined.date, FRI);
  assert.equal(declined.startTime, "10:00");
  assert.equal(declined.requests.find((entry) => entry.id === request.id).status, "declined");
  expectError(() => resolveRescheduleRequest(belle.id, request.id, "approve", NOW), 409, "ALREADY_HANDLED");
});

test("Approving a request moves the booking, confirms it and frees the old slot", () => {
  const fri1 = globalThis.__fri1;
  const again = requestRescheduleByToken("studio-belle", fri1.manageToken, { date: SAT, time: "11:00", message: "Still hoping!" }, NOW);
  assert.notEqual(again.id, undefined);
  const moved = resolveRescheduleRequest(belle.id, again.id, "approve", NOW);
  assert.equal(moved.date, SAT);
  assert.equal(moved.startTime, "11:00");
  assert.equal(moved.endTime, "11:45");
  assert.equal(moved.status, "confirmed");
  assert.equal(moved.staffName, "Arta Krasniqi");
  assert.equal(moved.requests.find((entry) => entry.id === again.id).status, "applied");

  const sat = slotTimes(getPublicAvailability(belle, classic.id, SAT, null, NOW));
  assert.ok(!sat.includes("11:00") && !sat.includes("11:30"), "the new time is now occupied");
  assert.ok(sat.includes("12:30"), "12:30 is free again after Arta's 12:00–12:30 break");
  const fri = slotTimes(getPublicAvailability(belle, classic.id, FRI, null, NOW));
  assert.ok(fri.includes("10:00"), "the original Friday slot is free again");
});

test("Approving a request for a slot that was taken meanwhile fails without side effects", () => {
  const f2 = book("studio-belle", { serviceId: classic.id, staffId: "any", date: FRI, startTime: "11:00", ...customer() });
  const f3 = book("studio-belle", { serviceId: classic.id, staffId: "any", date: FRI, startTime: "12:00", ...customer() });
  globalThis.__f2 = f2;
  const request = requestRescheduleByToken("studio-belle", f3.manageToken, { date: FRI, time: "11:00", message: "Earlier please" }, NOW);
  expectError(() => resolveRescheduleRequest(belle.id, request.id, "approve", NOW), 409, "SLOT_UNAVAILABLE");
  const unchanged = getBookingById(belle.id, f3.booking.id);
  assert.equal(unchanged.date, FRI);
  assert.equal(unchanged.startTime, "12:00");
  assert.equal(unchanged.requests.find((entry) => entry.id === request.id).status, "open", "failed approval must not mark the request handled");
  assert.equal(resolveRescheduleRequest(belle.id, request.id, "decline", NOW).status, "pending");
});

test("Admin reschedule moves and confirms an appointment, then frees the previous slot", () => {
  const f2 = globalThis.__f2;
  expectError(
    () => adminRescheduleBooking(belle.id, f2.booking.id, { date: FRI, startTime: "12:00", staffId: "any" }, NOW),
    409,
    "SLOT_UNAVAILABLE",
  );
  expectError(
    () => adminRescheduleBooking(belle.id, f2.booking.id, { date: FRI, startTime: "16:00", staffId: elira.id }, NOW),
    409,
    "SLOT_UNAVAILABLE",
  );
  expectError(
    () => adminRescheduleBooking(lumiere.id, f2.booking.id, { date: FRI, startTime: "16:00", staffId: "any" }, NOW),
    404,
    "BOOKING_NOT_FOUND",
  );
  const moved = adminRescheduleBooking(belle.id, f2.booking.id, { date: FRI, startTime: "15:00", staffId: "any" }, NOW);
  assert.equal(moved.startTime, "15:00");
  assert.equal(moved.endTime, "15:45");
  assert.equal(moved.status, "confirmed");
  assert.equal(moved.staffName, "Arta Krasniqi");
  const times = slotTimes(getPublicAvailability(belle, classic.id, FRI, null, NOW));
  assert.ok(times.includes("11:00"), "the old 11:00 slot is released");
  assert.ok(!times.includes("15:00") && !times.includes("15:30"), "the new 15:00 slot is blocked");
});

test("Completed or cancelled appointments cannot be rescheduled", () => {
  expectError(
    () => adminRescheduleBooking(belle.id, completedBooking.id, { date: MON, startTime: "12:00", staffId: "any" }, NOW),
    409,
    "INVALID_STATUS",
  );
  expectError(
    () => requestRescheduleByToken("studio-belle", mondayBooking.manageToken, { date: SAT, time: "09:00" }, NOW),
    409,
    "BOOKING_CANCELLED",
  );
});

// ---------------------------------------------------------------------------
section("Booking rules · auto-confirm, slot interval and advance window");
// ---------------------------------------------------------------------------

test("Invalid opening hours are rejected", () => {
  expectError(
    () => admin.saveBusinessHoursAndRules(belle.id, { hours: [{ dayOfWeek: 1, isClosed: false, openTime: "18:00", closeTime: "09:00" }] }),
    400,
    "VALIDATION",
    ["hours"],
  );
});

test("Changing the slot interval changes offered start times", () => {
  const saved = admin.saveBusinessHoursAndRules(belle.id, {
    autoConfirm: true,
    slotIntervalMinutes: 60,
    maxAdvanceDays: 30,
    minNoticeHours: 0,
    closedDates: [],
  });
  assert.equal(saved.slotIntervalMinutes, 60);
  assert.equal(saved.autoConfirm, true);
  // Availability reads the live business row, exactly like the API routes do.
  const freshBelle = businesses.getBusinessBySlug("studio-belle");
  // Monday: 09:00–17:00, break 13:00–13:30, 10:00 taken by a completed appointment.
  const times = slotTimes(getPublicAvailability(freshBelle, classic.id, MON, null, NOW));
  assert.deepEqual(times, ["09:00", "11:00", "12:00", "14:00", "15:00", "16:00"]);
});

test("With auto-confirm on, new online bookings are confirmed immediately", () => {
  const result = book("studio-belle", { serviceId: classic.id, staffId: "any", date: MON, startTime: "09:00", ...customer() });
  assert.equal(result.booking.status, "confirmed");
  assert.equal(result.booking.endTime, "09:45");
});

test("Advance booking window follows maxAdvanceDays", () => {
  // 2027-04-05 is 35 days after 2027-03-01; the window is now 30 days.
  const freshBelle = businesses.getBusinessBySlug("studio-belle");
  assert.equal(getPublicAvailability(freshBelle, classic.id, "2027-04-05", null, NOW).reason, "too_far");
  assert.equal(getPublicAvailability(freshBelle, classic.id, "2027-03-30", null, NOW).reason, undefined);
});

// ---------------------------------------------------------------------------
section("Admin content management and data isolation");
// ---------------------------------------------------------------------------

test("Business profile validates colours and links, then persists valid changes", () => {
  expectError(() => admin.saveBusinessProfile(belle.id, { themePrimary: "red" }), 400, "VALIDATION", ["themePrimary"]);
  expectError(() => admin.saveBusinessProfile(belle.id, { instagram: "instagram.com/studio" }), 400, "VALIDATION", ["instagram"]);
  const updated = admin.saveBusinessProfile(belle.id, {
    themePrimary: "#336699",
    heroTitle: "Fresh test headline",
    instagram: "https://instagram.com/studio-belle",
  });
  assert.equal(updated.themePrimary, "#336699");
  assert.equal(updated.heroTitle, "Fresh test headline");
  assert.equal(businesses.getBusinessById(belle.id).heroTitle, "Fresh test headline");
  // The update touched only Studio Belle.
  assert.notEqual(businesses.getBusinessById(lumiere.id).heroTitle, "Fresh test headline");
});

test("Categories and services: create, validate, update, cross-business 404 and delete", () => {
  const category = admin.createCategory(belle.id, { name: "Test Category" });
  assert.equal(category.name, "Test Category");
  assert.equal(category.slug, "test-category");
  expectError(() => admin.deleteCategory(lumiere.id, category.id), 404, "CATEGORY_NOT_FOUND");
  expectError(
    () => admin.createService(belle.id, { name: "Bad", categoryId: category.id, priceCents: 100, durationMinutes: 2, imageUrl: "https://evil.example/x.png" }),
    400,
    "VALIDATION",
    ["durationMinutes", "imageUrl"],
  );
  const service = admin.createService(belle.id, {
    name: "Test Service",
    categoryId: category.id,
    description: "Created by the test suite",
    priceCents: 1999,
    durationMinutes: 30,
    imageUrl: "/images/service-classic-manicure.webp",
    isActive: true,
    staffIds: [arta.id],
  });
  assert.equal(service.isDemo, false, "admin-created records are real data, never demo data");
  const staffLink = (staffId) => businesses.getStaff(belle.id).find((member) => member.id === staffId).serviceIds.includes(service.id);
  assert.ok(staffLink(arta.id) && !staffLink(elira.id), "only the selected specialist is linked");
  const updated = admin.updateService(belle.id, service.id, { name: "Test Service Renamed", priceCents: 2500, staffIds: [elira.id] });
  assert.equal(updated.name, "Test Service Renamed");
  assert.equal(updated.priceCents, 2500);
  assert.equal(updated.isDemo, false);
  assert.ok(!staffLink(arta.id) && staffLink(elira.id), "staff links are replaced on update");
  expectError(() => admin.deleteService(lumiere.id, service.id), 404, "SERVICE_NOT_FOUND");
  expectError(() => admin.deleteCategory(belle.id, category.id), 409, "CATEGORY_IN_USE");
  admin.deleteService(belle.id, service.id);
  admin.deleteCategory(belle.id, category.id);
  assert.equal(businesses.getServiceById(belle.id, service.id), null);
});

test("Services with upcoming appointments cannot be deleted", () => {
  expectError(() => admin.deleteService(belle.id, classic.id), 409, "SERVICE_HAS_BOOKINGS");
  const category = businesses.getCategories(belle.id).find((entry) => entry.serviceCount > 0);
  expectError(() => admin.deleteCategory(belle.id, category.id), 409, "CATEGORY_IN_USE");
});

test("Staff: working hours, breaks and days off are validated and stored", () => {
  expectError(
    () =>
      admin.createStaff(belle.id, {
        name: "Test Stylist",
        hours: [{ dayOfWeek: 1, startTime: "10:00", endTime: "14:00" }],
        breaks: [{ dayOfWeek: 1, startTime: "14:00", endTime: "10:00", label: "Broken" }],
      }),
    400,
    "VALIDATION",
    ["breaks"],
  );
  const member = admin.createStaff(belle.id, {
    name: "Test Stylist",
    role: "Junior Stylist",
    bio: "",
    imageUrl: "",
    isActive: true,
    serviceIds: [classic.id],
    hours: [{ dayOfWeek: 1, startTime: "10:00", endTime: "14:00" }],
    breaks: [{ dayOfWeek: 1, startTime: "12:00", endTime: "12:30", label: "Lunch" }],
    timeOff: [{ date: "2027-03-15", startTime: "", endTime: "", reason: "Holiday" }],
  });
  assert.equal(member.hours.length, 1);
  assert.equal(member.breaks.length, 1);
  assert.equal(member.timeOff[0].startTime, null, "empty times mean a full day off");
  assert.deepEqual(member.serviceIds, [classic.id]);
  expectError(() => admin.deleteStaff(lumiere.id, member.id), 404, "STAFF_NOT_FOUND");
  expectError(() => admin.deleteStaff(belle.id, arta.id), 409, "STAFF_HAS_BOOKINGS");
  admin.deleteStaff(belle.id, member.id);
  assert.equal(businesses.getStaff(belle.id).some((entry) => entry.id === member.id), false);
});

test("Gallery items and reviews are stored as real data and scoped to their business", () => {
  const item = admin.createGalleryItem(belle.id, { title: "Test look", category: "Nails", imageUrl: "/images/gallery-nails-crimson.webp" });
  assert.equal(item.isDemo, false);
  assert.equal(admin.updateGalleryItem(belle.id, item.id, { title: "Test look 2" }).title, "Test look 2");
  expectError(() => admin.deleteGalleryItem(lumiere.id, item.id), 404, "GALLERY_NOT_FOUND");
  admin.deleteGalleryItem(belle.id, item.id);

  expectError(() => admin.createTestimonial(belle.id, { authorName: "A", quote: "short" }), 400, "VALIDATION", ["authorName", "quote"]);
  const review = admin.createTestimonial(belle.id, {
    authorName: "Test Guest",
    context: "Manicure",
    quote: "Lovely studio and a very careful manicure.",
    rating: 5,
    isActive: true,
  });
  assert.equal(review.isDemo, false);
  const hidden = admin.updateTestimonial(belle.id, review.id, { isActive: false });
  assert.equal(hidden.isActive, false);
  assert.equal(businesses.getTestimonials(belle.id, { activeOnly: true }).some((entry) => entry.id === review.id), false);
  expectError(() => admin.deleteTestimonial(lumiere.id, review.id), 404, "TESTIMONIAL_NOT_FOUND");
  admin.deleteTestimonial(belle.id, review.id);
});

test("Business-scoped data never leaks across businesses", () => {
  const belleCounts = {
    services: businesses.getServices(belle.id).length,
    staff: businesses.getStaff(belle.id).length,
    gallery: businesses.getGalleryItems(belle.id).length,
  };
  for (const service of businesses.getServices(lumiere.id)) {
    assert.equal(businesses.getServiceById(belle.id, service.id)?.id, undefined);
  }
  for (const member of businesses.getStaff(lumiere.id)) {
    assert.equal(businesses.getStaff(belle.id).some((entry) => entry.id === member.id), false);
  }
  assert.ok(belleCounts.services > 0 && belleCounts.staff > 0 && belleCounts.gallery > 0);
  assert.equal(businesses.getBusinessBySlug("does-not-exist"), null);
});

// ---------------------------------------------------------------------------
section("Location & parking");
// ---------------------------------------------------------------------------

const geo = await import("../src/lib/geo.ts");

test("Geo helpers compute distances, walking estimates and map links", () => {
  assert.equal(geo.isValidLat(42.66), true);
  assert.equal(geo.isValidLat(91), false);
  assert.equal(geo.isValidLat(NaN), false);
  assert.equal(geo.isValidLng(21.15), true);
  assert.equal(geo.isValidLng(-181), false);

  const studio = { lat: 42.6594417, lng: 21.1591727 };
  const garage = { lat: 42.6565413, lng: 21.1605923 };
  const meters = geo.haversineMeters(studio, garage);
  assert.ok(meters > 300 && meters < 400, `expected ~340 m, got ${meters}`);
  assert.equal(Math.round(geo.haversineMeters(studio, studio)), 0);

  const walk = geo.walkingEstimate(studio, garage);
  assert.ok(walk.meters >= Math.round(meters) && walk.meters % 10 === 0, "route factor widens the straight line, rounded to 10 m");
  assert.ok(walk.minutes >= 1);
  assert.deepEqual(geo.walkingEstimate(studio, studio), { meters: 10, minutes: 1 }, "minimums keep zero distances readable");

  assert.equal(geo.formatDistance(20), "20 m");
  assert.equal(geo.formatDistance(450), "450 m");
  assert.equal(geo.formatDistance(1000), "1.0 km");
  assert.equal(geo.formatDistance(1500), "1.5 km");

  assert.equal(
    geo.googleMapsDirectionsUrl({ lat: 42.66, lng: 21.16 }),
    "https://www.google.com/maps/dir/?api=1&destination=42.66,21.16&travelmode=driving",
  );
  assert.equal(
    geo.googleMapsDirectionsUrl({ lat: 42.66, lng: 21.16 }, "walking"),
    "https://www.google.com/maps/dir/?api=1&destination=42.66,21.16&travelmode=walking",
  );
  assert.ok(geo.googleMapsSearchUrl("Rr. Garibaldi 24, Prishtina").includes("query=Rr.%20Garibaldi%2024%2C%20Prishtina"));
  assert.ok(geo.appleMapsUrl({ lat: 1, lng: 2 }, "Studio").startsWith("https://maps.apple.com/?daddr=1,2&q=Studio"));
  assert.ok(geo.osmMapUrl({ lat: 1, lng: 2 }, "Studio").includes("#map=17/1/2"));
  assert.ok(geo.osmMapUrl(null, "Studio").startsWith("https://www.openstreetmap.org/search?query=Studio"));
});

test("Seeded demo businesses include map coordinates and demo parking", () => {
  const freshBelle = businesses.getBusinessBySlug("studio-belle");
  const freshLumiere = businesses.getBusinessBySlug("lumiere-beauty");
  assert.equal(typeof freshBelle.locationLat, "number");
  assert.equal(typeof freshBelle.locationLng, "number");
  assert.equal(freshBelle.locationImage, "/images/location-studio-belle.webp");
  assert.equal(freshBelle.privateParking, false);
  assert.equal(freshBelle.privateParkingSpaces, null);
  assert.ok(freshBelle.locationNotes.length > 0);

  const belleParking = businesses.getParkingLocations(freshBelle.id);
  assert.ok(belleParking.length >= 3, "Studio Belle should have seeded parking spots");
  assert.ok(belleParking.every((spot) => spot.isDemo), "seeded parking is flagged as demo data");
  const nearestBelle = Math.min(
    ...belleParking.map((spot) =>
      geo.walkingEstimate(spot, { lat: freshBelle.locationLat, lng: freshBelle.locationLng }).meters,
    ),
  );
  assert.ok(nearestBelle > 0 && nearestBelle < 1000, `expected a walkable spot near Studio Belle, got ${nearestBelle} m`);

  assert.equal(freshLumiere.privateParking, true);
  assert.equal(freshLumiere.privateParkingSpaces, 3);
  assert.equal(freshLumiere.locationImage, "/images/location-lumiere.webp");
  const lumiereParking = businesses.getParkingLocations(freshLumiere.id);
  assert.ok(lumiereParking.length >= 2);
  assert.ok(lumiereParking.every((spot) => spot.isDemo));

  // Business-scoped lookup cannot reach another business's parking.
  assert.equal(businesses.getParkingLocationById(freshLumiere.id, belleParking[0].id), null);
  assert.equal(businesses.getParkingLocationById(freshBelle.id, lumiereParking[0].id), null);
});

test("Location and private-parking profile fields validate and persist", () => {
  expectError(() => admin.saveBusinessProfile(belle.id, { locationLat: "95" }), 400, "VALIDATION", ["locationLat"]);
  expectError(() => admin.saveBusinessProfile(belle.id, { locationLat: 42.66, locationLng: 200 }), 400, "VALIDATION", ["locationLng"]);
  expectError(() => admin.saveBusinessProfile(belle.id, { locationLat: "42.66", locationLng: "" }), 400, "VALIDATION", ["locationLng"]);
  expectError(() => admin.saveBusinessProfile(belle.id, { locationLat: "", locationLng: "21.16" }), 400, "VALIDATION", ["locationLat"]);
  expectError(() => admin.saveBusinessProfile(belle.id, { locationLat: "abc", locationLng: "21.16" }), 400, "VALIDATION", ["locationLat"]);
  expectError(() => admin.saveBusinessProfile(belle.id, { privateParkingSpaces: 900 }), 400, "VALIDATION", ["privateParkingSpaces"]);
  expectError(
    () => admin.saveBusinessProfile(belle.id, { locationImage: "https://evil.example/x.webp" }),
    400,
    "VALIDATION",
    ["locationImage"],
  );

  const updated = admin.saveBusinessProfile(belle.id, {
    locationLat: "42.6612345",
    locationLng: 21.1623456,
    locationNotes: "Ring the bell on the left.",
    locationImage: "/images/location-studio-belle.webp",
    privateParking: true,
    privateParkingSpaces: "4",
    privateParkingNotes: "Two bays behind the building.",
  });
  assert.equal(updated.locationLat, 42.6612345);
  assert.equal(updated.locationLng, 21.1623456);
  assert.equal(updated.locationNotes, "Ring the bell on the left.");
  assert.equal(updated.privateParking, true);
  assert.equal(updated.privateParkingSpaces, 4);
  assert.equal(updated.privateParkingNotes, "Two bays behind the building.");
  const stored = businesses.getBusinessById(belle.id);
  assert.equal(stored.locationLat, 42.6612345);
  assert.equal(stored.privateParkingSpaces, 4);
  // The update touched only Studio Belle.
  assert.notEqual(businesses.getBusinessById(lumiere.id).locationLat, 42.6612345);

  // Clearing both coordinates together is allowed; clearing only one is rejected above.
  const cleared = admin.saveBusinessProfile(belle.id, { locationLat: "", locationLng: "" });
  assert.equal(cleared.locationLat, null);
  assert.equal(cleared.locationLng, null);

  const restored = admin.saveBusinessProfile(belle.id, {
    locationLat: "42.6594417",
    locationLng: "21.1591727",
    privateParking: false,
    privateParkingSpaces: "",
  });
  assert.equal(restored.locationLat, 42.6594417);
  assert.equal(restored.locationLng, 21.1591727);
  assert.equal(restored.privateParking, false);
  assert.equal(restored.privateParkingSpaces, null);
});

test("Parking locations: create, validate, update, cross-business 404 and delete", () => {
  expectError(() => admin.createParkingLocation(belle.id, { name: "A", lat: "", lng: "" }), 400, "VALIDATION", ["name", "lat", "lng"]);
  expectError(
    () => admin.createParkingLocation(belle.id, { name: "Bad spot", lat: 120, lng: 21, imageUrl: "https://evil.example/p.png" }),
    400,
    "VALIDATION",
    ["lat", "imageUrl"],
  );

  const spot = admin.createParkingLocation(belle.id, {
    name: "Test Garage",
    address: "Rr. Test 1",
    description: "Created by the test suite",
    lat: "42.6590",
    lng: "21.1600",
    priceInfo: "€1 / hour",
    isFree: false,
    availability: "Open 24/7",
    restrictions: "Max 2 hours",
    imageUrl: "",
  });
  assert.equal(spot.isDemo, false, "admin-created parking is real data, never demo data");
  assert.equal(spot.businessId, belle.id);
  assert.equal(spot.lat, 42.659);
  assert.equal(spot.lng, 21.16);
  assert.equal(spot.isFree, false);
  assert.ok(businesses.getParkingLocations(belle.id).some((entry) => entry.id === spot.id));
  assert.equal(businesses.getParkingLocations(lumiere.id).some((entry) => entry.id === spot.id), false);

  const updated = admin.updateParkingLocation(belle.id, spot.id, { priceInfo: "Free first hour", isFree: true, restrictions: "" });
  assert.equal(updated.name, "Test Garage", "partial updates keep the untouched fields");
  assert.equal(updated.priceInfo, "Free first hour");
  assert.equal(updated.isFree, true);
  assert.equal(updated.restrictions, "");
  expectError(() => admin.updateParkingLocation(belle.id, spot.id, { lat: "999" }), 400, "VALIDATION", ["lat"]);

  expectError(() => admin.updateParkingLocation(lumiere.id, spot.id, { name: "Hijacked" }), 404, "PARKING_NOT_FOUND");
  expectError(() => admin.deleteParkingLocation(lumiere.id, spot.id), 404, "PARKING_NOT_FOUND");
  assert.ok(
    businesses.getParkingLocations(belle.id).some((entry) => entry.id === spot.id),
    "cross-business attempts leave the row intact",
  );

  admin.deleteParkingLocation(belle.id, spot.id);
  assert.equal(businesses.getParkingLocationById(belle.id, spot.id), null);
  expectError(() => admin.deleteParkingLocation(belle.id, spot.id), 404, "PARKING_NOT_FOUND");
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length > 0) {
  for (const failure of failures) console.error(`\n${failure.name}\n${failure.error?.stack ?? failure.error}`);
  process.exitCode = 1;
}
