import type { DatabaseSync } from "node:sqlite";
import { getDb, withTransaction } from "./db.ts";
import {
  getBusinessBySlug,
  getBusinessHours,
  getClosedDates,
  getServiceById,
  getStaff,
  getStaffForService,
} from "./businesses.ts";
import {
  addDaysISO,
  dayOfWeekISO,
  diffDaysISO,
  formatDateMedium,
  isValidISODate,
  isValidTime,
  minutesToTime,
  nowInTimeZone,
  timeToMinutes,
} from "./format.ts";
import { generateReference, randomToken } from "./ids.ts";
import { mapBooking, mapBusiness, mapRescheduleRequest } from "./mappers.ts";
import type {
  AvailabilityResult,
  AvailabilitySlot,
  Booking,
  Business,
  PublicBookingResult,
  RescheduleRequest,
  Service,
  Staff,
} from "./types.ts";
import { cleanMultiline, cleanText, isEmail, isRecord, isValidPhone, toInt } from "./validation.ts";

type Row = Record<string, unknown>;
type Interval = { start: number; end: number };

const ACTIVE_SQL = "('pending', 'confirmed', 'completed')";

export class BookingError extends Error {
  status: number;
  code: string;
  fieldErrors?: Record<string, string>;

  constructor(status: number, code: string, message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "BookingError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && a.end > b.start;
}

function referencePrefix(business: Business): string {
  const letters = business.name
    .split(/\s+/)
    .filter((word) => /^[A-Za-zÀ-ÿ]/.test(word))
    .map((word) => word[0].toUpperCase())
    .join("");
  return (letters || business.slug.slice(0, 2).toUpperCase()).slice(0, 3);
}

function uniqueReference(db: DatabaseSync, prefix: string): string {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const next = generateReference(prefix);
    const exists = db.prepare("SELECT 1 AS found FROM bookings WHERE reference = ?").get(next);
    if (!exists) return next;
  }
  return `${prefix}-${Date.now().toString(36).toUpperCase()}`;
}

function attachRequests(db: DatabaseSync, bookings: Booking[]): Booking[] {
  if (bookings.length === 0) return bookings;
  const placeholders = bookings.map(() => "?").join(", ");
  const rows = db
    .prepare(
      `SELECT r.*, s.name AS requested_staff_name
       FROM reschedule_requests r
       LEFT JOIN staff s ON s.id = r.requested_staff_id
       WHERE r.booking_id IN (${placeholders})
       ORDER BY r.created_at, r.id`,
    )
    .all(...bookings.map((booking) => booking.id)) as Row[];
  const grouped = new Map<number, RescheduleRequest[]>();
  for (const row of rows) {
    const request = mapRescheduleRequest(row);
    const list = grouped.get(request.bookingId) ?? [];
    list.push(request);
    grouped.set(request.bookingId, list);
  }
  return bookings.map((booking) => ({ ...booking, requests: grouped.get(booking.id) ?? [] }));
}

function withoutToken(booking: Booking): Booking {
  const rest = { ...booking };
  delete rest.manageToken;
  return rest;
}

export function getBookingById(businessId: number, bookingId: number): Booking | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM bookings WHERE business_id = ? AND id = ?")
    .get(businessId, bookingId) as Row | undefined;
  if (!row) return null;
  return attachRequests(db, [withoutToken(mapBooking(row))])[0];
}

export function getBookingByToken(businessId: number, token: string): Booking | null {
  if (!/^[a-f0-9]{32,96}$/i.test(token)) return null;
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM bookings WHERE business_id = ? AND manage_token = ?")
    .get(businessId, token) as Row | undefined;
  if (!row) return null;
  return attachRequests(db, [withoutToken(mapBooking(row))])[0];
}

export function getBookingsForBusiness(
  businessId: number,
  options: { from?: string; to?: string; withRequests?: boolean } = {},
): Booking[] {
  const db = getDb();
  const conditions = ["business_id = ?"];
  const params: (string | number)[] = [businessId];
  if (options.from) {
    conditions.push("date >= ?");
    params.push(options.from);
  }
  if (options.to) {
    conditions.push("date <= ?");
    params.push(options.to);
  }
  const rows = db
    .prepare(`SELECT * FROM bookings WHERE ${conditions.join(" AND ")} ORDER BY date, start_time, id`)
    .all(...params) as Row[];
  const bookings = rows.map((row) => withoutToken(mapBooking(row)));
  return options.withRequests === false ? bookings : attachRequests(db, bookings);
}

function staffAvailabilityError(
  business: Business,
  date: string,
  now: Date,
): { reason: AvailabilityResult["reason"]; allowed: false } | { allowed: true; diffDays: number; nowMinutes: number } {
  if (!isValidISODate(date)) return { reason: "invalid", allowed: false };
  const zoned = nowInTimeZone(business.timezone, now);
  const diffDays = diffDaysISO(zoned.date, date);
  if (diffDays < 0) return { reason: "past", allowed: false };
  if (diffDays > business.maxAdvanceDays) return { reason: "too_far", allowed: false };
  if (getClosedDates(business.id).some((closed) => closed.date === date)) {
    return { reason: "closed", allowed: false };
  }
  const hours = getBusinessHours(business.id).find((entry) => entry.dayOfWeek === dayOfWeekISO(date));
  if (!hours || hours.isClosed) return { reason: "closed", allowed: false };
  return { allowed: true, diffDays, nowMinutes: zoned.minutes };
}

function blockedIntervalsForStaff(
  db: DatabaseSync,
  staff: Staff,
  date: string,
  excludeBookingId?: number,
): { fullDay: boolean; intervals: Interval[] } {
  const day = dayOfWeekISO(date);
  const intervals: Interval[] = [];
  for (const brk of staff.breaks) {
    if (brk.dayOfWeek === day) {
      intervals.push({ start: timeToMinutes(brk.startTime), end: timeToMinutes(brk.endTime) });
    }
  }
  for (const off of staff.timeOff) {
    if (off.date !== date) continue;
    if (!off.startTime || !off.endTime) return { fullDay: true, intervals };
    intervals.push({ start: timeToMinutes(off.startTime), end: timeToMinutes(off.endTime) });
  }
  const params: (string | number)[] = [staff.id, date];
  let excludeSql = "";
  if (excludeBookingId) {
    excludeSql = "AND id != ?";
    params.push(excludeBookingId);
  }
  const bookingRows = db
    .prepare(
      `SELECT start_time, end_time FROM bookings
       WHERE staff_id = ? AND date = ? AND status IN ${ACTIVE_SQL} ${excludeSql}`,
    )
    .all(...params) as Row[];
  for (const row of bookingRows) {
    intervals.push({ start: timeToMinutes(String(row.start_time)), end: timeToMinutes(String(row.end_time)) });
  }
  return { fullDay: false, intervals };
}

function computeSlots(
  business: Business,
  service: Service,
  date: string,
  staffId: number | null | undefined,
  excludeBookingId: number | undefined,
  now: Date,
): AvailabilityResult {
  const gate = staffAvailabilityError(business, date, now);
  if (!gate.allowed) return { date, slots: [], reason: gate.reason };

  const db = getDb();
  const hours = getBusinessHours(business.id).find((entry) => entry.dayOfWeek === dayOfWeekISO(date))!;
  let eligible = getStaffForService(business.id, service.id);
  if (staffId != null) eligible = eligible.filter((member) => member.id === staffId);
  if (eligible.length === 0) return { date, slots: [], reason: "unavailable" };

  const duration = service.durationMinutes;
  const step = Math.max(5, business.slotIntervalMinutes);
  const openBoundary = timeToMinutes(hours.openTime);
  const closeBoundary = timeToMinutes(hours.closeTime);
  const noticeCutoff = gate.diffDays * 1440 + gate.nowMinutes + business.minNoticeHours * 60;
  const slotMap = new Map<number, Set<number>>();

  for (const member of eligible) {
    const working = member.hours.find((entry) => entry.dayOfWeek === dayOfWeekISO(date));
    if (!working) continue;
    const windowStart = Math.max(openBoundary, timeToMinutes(working.startTime));
    const windowEnd = Math.min(closeBoundary, timeToMinutes(working.endTime));
    if (windowEnd - windowStart < duration) continue;

    const blocked = blockedIntervalsForStaff(db, member, date, excludeBookingId);
    if (blocked.fullDay) continue;

    for (let start = windowStart; start + duration <= windowEnd; start += step) {
      const absolute = gate.diffDays * 1440 + start;
      if (absolute < noticeCutoff) continue;
      const candidate: Interval = { start, end: start + duration };
      if (blocked.intervals.some((interval) => overlaps(candidate, interval))) continue;
      const set = slotMap.get(start) ?? new Set<number>();
      set.add(member.id);
      slotMap.set(start, set);
    }
  }

  const slots: AvailabilitySlot[] = Array.from(slotMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([start, ids]) => ({
      time: minutesToTime(start),
      endTime: minutesToTime(start + duration),
      staffIds: Array.from(ids),
    }));
  return { date, slots };
}

export function getPublicAvailability(
  business: Business,
  serviceId: number,
  date: string,
  staffId?: number | null,
  now: Date = new Date(),
): AvailabilityResult {
  const service = getServiceById(business.id, serviceId);
  if (!service || !service.isActive) {
    throw new BookingError(404, "SERVICE_NOT_FOUND", "That service is not available.");
  }
  let normalizedStaffId: number | null = null;
  if (staffId != null) {
    normalizedStaffId = toInt(staffId, NaN);
    if (!Number.isInteger(normalizedStaffId) || normalizedStaffId <= 0) {
      throw new BookingError(400, "INVALID_STAFF", "Please choose a valid specialist.");
    }
  }
  return computeSlots(business, service, date, normalizedStaffId, undefined, now);
}

function isStaffFreeForSlot(
  db: DatabaseSync,
  member: Staff,
  business: Business,
  businessOpen: number,
  businessClose: number,
  date: string,
  startTime: string,
  durationMinutes: number,
  excludeBookingId?: number,
): boolean {
  const day = dayOfWeekISO(date);
  const working = member.hours.find((entry) => entry.dayOfWeek === day);
  if (!working) return false;
  const start = timeToMinutes(startTime);
  const end = start + durationMinutes;
  if (end > 24 * 60) return false;
  const windowStart = Math.max(businessOpen, timeToMinutes(working.startTime));
  const windowEnd = Math.min(businessClose, timeToMinutes(working.endTime));
  if (start < windowStart || end > windowEnd) return false;
  const blocked = blockedIntervalsForStaff(db, member, date, excludeBookingId);
  if (blocked.fullDay) return false;
  return !blocked.intervals.some((interval) => overlaps({ start, end }, interval));
}

interface SlotLookupInput {
  business: Business;
  service: Service | null;
  date: string;
  startTime: string;
  durationMinutes: number;
  staffId?: number | null;
  excludeBookingId?: number;
  now?: Date;
}

function findAvailableStaffForSlot(
  db: DatabaseSync,
  input: SlotLookupInput,
): { staff: Staff; endTime: string } | null {
  const now = input.now ?? new Date();
  if (!isValidISODate(input.date) || !isValidTime(input.startTime)) return null;
  const gate = staffAvailabilityError(input.business, input.date, now);
  if (!gate.allowed) return null;
  const hours = getBusinessHours(input.business.id).find((entry) => entry.dayOfWeek === dayOfWeekISO(input.date));
  if (!hours) return null;

  const start = timeToMinutes(input.startTime);
  if (gate.diffDays * 1440 + start < gate.nowMinutes + input.business.minNoticeHours * 60) return null;

  let eligible = input.service
    ? getStaffForService(input.business.id, input.service.id)
    : getStaff(input.business.id, { activeOnly: true });
  if (input.staffId != null) eligible = eligible.filter((member) => member.id === input.staffId);

  for (const member of eligible) {
    if (
      isStaffFreeForSlot(
        db,
        member,
        input.business,
        timeToMinutes(hours.openTime),
        timeToMinutes(hours.closeTime),
        input.date,
        input.startTime,
        input.durationMinutes,
        input.excludeBookingId,
      )
    ) {
      return { staff: member, endTime: minutesToTime(start + input.durationMinutes) };
    }
  }
  return null;
}

function validateBookingDetails(payload: Record<string, unknown>) {
  const errors: Record<string, string> = {};
  const customerName = cleanText(payload.customerName, 100);
  const customerPhone = cleanText(payload.customerPhone, 30);
  const customerEmail = cleanText(payload.customerEmail, 254).toLowerCase();
  const note = cleanMultiline(payload.note, 500);
  const date = cleanText(payload.date, 10);
  const startTime = cleanText(payload.startTime, 5);

  if (customerName.length < 2) errors.customerName = "Please enter your full name.";
  if (!isValidPhone(customerPhone)) errors.customerPhone = "Enter a valid phone number, e.g. +383 44 123 456.";
  if (!isEmail(customerEmail)) errors.customerEmail = "Enter a valid email address.";
  if (!isValidISODate(date)) errors.date = "Please choose a valid date.";
  if (!isValidTime(startTime)) errors.startTime = "Please choose a time.";

  return { errors, customerName, customerPhone, customerEmail, note, date, startTime };
}

function insertBooking(
  db: DatabaseSync,
  args: {
    business: Business;
    service: Service;
    staff: Staff;
    date: string;
    startTime: string;
    endTime: string;
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    note: string;
    status: "pending" | "confirmed";
    source: "online" | "admin";
    now: Date;
  },
): PublicBookingResult {
  const nowISO = args.now.toISOString();
  const manageToken = randomToken(24);
  const reference = uniqueReference(db, referencePrefix(args.business));
  const result = db
    .prepare(
      `INSERT INTO bookings (
        business_id, reference, manage_token, service_id, staff_id, service_name, staff_name,
        date, start_time, end_time, duration_minutes, price_cents,
        customer_name, customer_phone, customer_email, note, admin_note,
        status, source, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, 0, ?, ?)`,
    )
    .run(
      args.business.id,
      reference,
      manageToken,
      args.service.id,
      args.staff.id,
      args.service.name,
      args.staff.name,
      args.date,
      args.startTime,
      args.endTime,
      args.service.durationMinutes,
      args.service.priceCents,
      args.customerName,
      args.customerPhone,
      args.customerEmail,
      args.note,
      args.status,
      args.source,
      nowISO,
      nowISO,
    );
  const row = db.prepare("SELECT * FROM bookings WHERE id = ?").get(Number(result.lastInsertRowid)) as Row;
  return { booking: withoutToken(mapBooking(row)), manageToken };
}

export function createPublicBooking(
  slug: string,
  payload: unknown,
  now: Date = new Date(),
): PublicBookingResult {
  if (!isRecord(payload)) throw new BookingError(400, "INVALID_INPUT", "Please check the booking details.");
  const business = getBusinessBySlug(slug);
  if (!business) throw new BookingError(404, "BUSINESS_NOT_FOUND", "We could not find that business.");

  const serviceId = toInt(payload.serviceId, NaN);
  const service = Number.isInteger(serviceId) && serviceId > 0 ? getServiceById(business.id, serviceId) : null;
  if (!service || !service.isActive) {
    throw new BookingError(400, "VALIDATION", "Please choose a service.", {
      serviceId: "Please choose a service.",
    });
  }

  const details = validateBookingDetails(payload);
  const errors = { ...details.errors };

  let staffId: number | null = null;
  const rawStaff = payload.staffId;
  if (rawStaff !== null && rawStaff !== undefined && rawStaff !== "" && rawStaff !== "any") {
    staffId = toInt(rawStaff, NaN);
    const eligible = getStaffForService(business.id, service.id);
    if (!Number.isInteger(staffId) || !eligible.some((member) => member.id === staffId)) {
      errors.staffId = "That specialist is not available for this service.";
    }
  }
  if (Object.keys(errors).length > 0) {
    throw new BookingError(400, "VALIDATION", "Please check the highlighted fields.", errors);
  }

  const db = getDb();
  try {
    return withTransaction(db, () => {
      const match = findAvailableStaffForSlot(db, {
        business,
        service,
        date: details.date,
        startTime: details.startTime,
        durationMinutes: service.durationMinutes,
        staffId,
        now,
      });
      if (!match) {
        throw new BookingError(
          409,
          "SLOT_UNAVAILABLE",
          "Sorry, that time was just taken or is no longer available. Please choose another time.",
        );
      }
      return insertBooking(db, {
        business,
        service,
        staff: match.staff,
        date: details.date,
        startTime: details.startTime,
        endTime: match.endTime,
        customerName: details.customerName,
        customerPhone: details.customerPhone,
        customerEmail: details.customerEmail,
        note: details.note,
        status: business.autoConfirm ? "confirmed" : "pending",
        source: "online",
        now,
      });
    });
  } catch (error) {
    if (error instanceof BookingError) throw error;
    if (String((error as Error).message).includes("UNIQUE")) {
      throw new BookingError(
        409,
        "SLOT_UNAVAILABLE",
        "Sorry, that time was just taken. Please choose another time slot.",
      );
    }
    throw error;
  }
}

export function lookupBookingForCustomer(
  slug: string,
  payload: unknown,
): { booking: Booking; manageUrl: string } {
  if (!isRecord(payload)) throw new BookingError(400, "INVALID_INPUT", "Please check the form.");
  const business = getBusinessBySlug(slug);
  if (!business) throw new BookingError(404, "BUSINESS_NOT_FOUND", "We could not find that business.");
  const reference = cleanText(payload.reference, 40).toUpperCase();
  const email = cleanText(payload.email, 254).toLowerCase();
  const errors: Record<string, string> = {};
  if (reference.length < 4) errors.reference = "Enter the booking reference from your confirmation.";
  if (!isEmail(email)) errors.email = "Enter the email address used for the booking.";
  if (Object.keys(errors).length > 0) {
    throw new BookingError(400, "VALIDATION", "Please check the highlighted fields.", errors);
  }
  const row = getDb()
    .prepare(
      `SELECT id, manage_token FROM bookings
       WHERE business_id = ? AND upper(reference) = ? AND lower(customer_email) = ?`,
    )
    .get(business.id, reference, email) as Row | undefined;
  if (!row) {
    throw new BookingError(
      404,
      "BOOKING_NOT_FOUND",
      "We could not find a booking with that reference and email. Please check the details and try again.",
    );
  }
  const booking = getBookingById(business.id, Number(row.id))!;
  return { booking, manageUrl: `/b/${business.slug}/booking/${String(row.manage_token)}` };
}

function getActiveBookingByToken(db: DatabaseSync, slug: string, token: string): { business: Business; booking: Booking } {
  const business = getBusinessBySlug(slug);
  if (!business) throw new BookingError(404, "BUSINESS_NOT_FOUND", "We could not find that business.");
  if (!/^[a-f0-9]{32,96}$/i.test(token)) throw new BookingError(404, "BOOKING_NOT_FOUND", "Booking not found.");
  const row = db
    .prepare("SELECT * FROM bookings WHERE business_id = ? AND manage_token = ?")
    .get(business.id, token) as Row | undefined;
  if (!row) throw new BookingError(404, "BOOKING_NOT_FOUND", "Booking not found.");
  return { business, booking: mapBooking(row) };
}

export function cancelBookingByToken(slug: string, token: string, now: Date = new Date()): Booking {
  const db = getDb();
  const nowISO = now.toISOString();
  return withTransaction(db, () => {
    const { business, booking } = getActiveBookingByToken(db, slug, token);
    if (booking.status === "cancelled") {
      throw new BookingError(409, "ALREADY_CANCELLED", "This appointment is already cancelled.");
    }
    if (booking.status === "completed") {
      throw new BookingError(409, "CANNOT_CANCEL", "Completed appointments cannot be cancelled online.");
    }
    db.prepare(
      `UPDATE bookings SET status = 'cancelled', cancelled_at = ?, cancelled_by = 'customer', updated_at = ?
       WHERE id = ? AND business_id = ?`,
    ).run(nowISO, nowISO, booking.id, business.id);
    db.prepare(
      "UPDATE reschedule_requests SET status = 'withdrawn', resolved_at = ? WHERE booking_id = ? AND status = 'open'",
    ).run(nowISO, booking.id);
    return getBookingById(business.id, booking.id)!;
  });
}

export function requestRescheduleByToken(
  slug: string,
  token: string,
  payload: unknown,
  now: Date = new Date(),
): RescheduleRequest {
  if (!isRecord(payload)) throw new BookingError(400, "INVALID_INPUT", "Please check the form.");
  const db = getDb();
  const nowISO = now.toISOString();
  return withTransaction(db, () => {
    const { business, booking } = getActiveBookingByToken(db, slug, token);
    if (booking.status === "cancelled") {
      throw new BookingError(409, "BOOKING_CANCELLED", "This appointment has been cancelled.");
    }
    if (booking.status === "completed") {
      throw new BookingError(409, "BOOKING_COMPLETED", "Completed appointments cannot be rescheduled.");
    }
    const errors: Record<string, string> = {};
    const date = cleanText(payload.date, 10);
    const time = cleanText(payload.time, 5);
    const message = cleanMultiline(payload.message, 400);
    const zoned = nowInTimeZone(business.timezone, now);
    if (!isValidISODate(date)) {
      errors.date = "Please choose a valid date.";
    } else {
      const diff = diffDaysISO(zoned.date, date);
      if (diff < 0) errors.date = "Please choose a date in the future.";
      if (diff > business.maxAdvanceDays) {
        errors.date = `Please choose a date within the next ${business.maxAdvanceDays} days.`;
      }
    }
    if (!isValidTime(time)) errors.time = "Please choose a preferred time.";
    if (date === booking.date && time === booking.startTime) {
      errors.time = "Please choose a different date or time than your current appointment.";
    }
    if (Object.keys(errors).length > 0) {
      throw new BookingError(400, "VALIDATION", "Please check the highlighted fields.", errors);
    }
    const existing = db
      .prepare("SELECT id FROM reschedule_requests WHERE booking_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1")
      .get(booking.id) as { id: number } | undefined;
    let requestId: number;
    if (existing) {
      db.prepare(
        `UPDATE reschedule_requests
         SET requested_date = ?, requested_time = ?, requested_staff_id = ?, message = ?, created_at = ?
         WHERE id = ?`,
      ).run(date, time, booking.staffId, message, nowISO, existing.id);
      requestId = existing.id;
    } else {
      requestId = Number(
        db
          .prepare(
            `INSERT INTO reschedule_requests (booking_id, requested_date, requested_time, requested_staff_id, message, status, created_at)
             VALUES (?, ?, ?, ?, ?, 'open', ?)`,
          )
          .run(booking.id, date, time, booking.staffId, message, nowISO).lastInsertRowid,
      );
    }
    const row = db
      .prepare(
        `SELECT r.*, s.name AS requested_staff_name FROM reschedule_requests r
         LEFT JOIN staff s ON s.id = r.requested_staff_id WHERE r.id = ?`,
      )
      .get(requestId) as Row;
    return mapRescheduleRequest(row);
  });
}

function rescheduleBookingRow(
  db: DatabaseSync,
  business: Business,
  booking: Booking,
  target: { date: string; startTime: string; staffId?: number | null },
  now: Date,
): { booking: Booking; requestToApply?: number } {
  if (booking.status !== "pending" && booking.status !== "confirmed") {
    throw new BookingError(409, "INVALID_STATUS", "Only pending or confirmed appointments can be rescheduled.");
  }
  if (!isValidISODate(target.date) || !isValidTime(target.startTime)) {
    throw new BookingError(400, "VALIDATION", "Please choose a valid date and time.");
  }
  const service = booking.serviceId ? getServiceById(business.id, booking.serviceId) : null;
  const match = findAvailableStaffForSlot(db, {
    business,
    service,
    date: target.date,
    startTime: target.startTime,
    durationMinutes: booking.durationMinutes,
    staffId: target.staffId ?? null,
    excludeBookingId: booking.id,
    now,
  });
  if (!match) {
    throw new BookingError(
      409,
      "SLOT_UNAVAILABLE",
      "That specialist is not available for the selected time. Choose another time or specialist.",
    );
  }
  const nowISO = now.toISOString();
  db.prepare(
    `UPDATE bookings
     SET date = ?, start_time = ?, end_time = ?, staff_id = ?, staff_name = ?, status = 'confirmed', updated_at = ?
     WHERE id = ? AND business_id = ?`,
  ).run(target.date, target.startTime, match.endTime, match.staff.id, match.staff.name, nowISO, booking.id, business.id);
  db.prepare(
    "UPDATE reschedule_requests SET status = 'withdrawn', resolved_at = ? WHERE booking_id = ? AND status = 'open'",
  ).run(nowISO, booking.id);
  return { booking: getBookingById(business.id, booking.id)! };
}

export function adminRescheduleBooking(
  businessId: number,
  bookingId: number,
  payload: unknown,
  now: Date = new Date(),
): Booking {
  if (!isRecord(payload)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const db = getDb();
  return withTransaction(db, () => {
    const businessRow = getDb()
      .prepare("SELECT * FROM businesses WHERE id = ?")
      .get(businessId) as Row | undefined;
    if (!businessRow) throw new BookingError(404, "BUSINESS_NOT_FOUND", "Business not found.");
    const business = mapBusiness(businessRow);
    const booking = getBookingById(businessId, bookingId);
    if (!booking) throw new BookingError(404, "BOOKING_NOT_FOUND", "Appointment not found.");
    let staffId: number | null = null;
    if (payload.staffId !== null && payload.staffId !== undefined && payload.staffId !== "" && payload.staffId !== "any") {
      staffId = toInt(payload.staffId, NaN);
      if (!Number.isInteger(staffId) || staffId <= 0) {
        throw new BookingError(400, "VALIDATION", "Please choose a valid specialist.");
      }
    }
    const date = cleanText(payload.date, 10);
    const startTime = cleanText(payload.startTime, 5);
    const { booking: updated } = rescheduleBookingRow(db, business, booking, { date, startTime, staffId }, now);
    return updated;
  });
}

export function resolveRescheduleRequest(
  businessId: number,
  requestId: number,
  action: "approve" | "decline",
  now: Date = new Date(),
): Booking {
  if (action !== "approve" && action !== "decline") {
    throw new BookingError(400, "INVALID_ACTION", "Unknown action.");
  }
  const db = getDb();
  return withTransaction(db, () => {
    const row = db
      .prepare(
        `SELECT r.*, b.business_id AS booking_business_id
         FROM reschedule_requests r
         JOIN bookings b ON b.id = r.booking_id
         WHERE r.id = ? AND b.business_id = ?`,
      )
      .get(requestId, businessId) as Row | undefined;
    if (!row) throw new BookingError(404, "REQUEST_NOT_FOUND", "Reschedule request not found.");
    const request = mapRescheduleRequest(row);
    if (request.status !== "open") {
      throw new BookingError(409, "ALREADY_HANDLED", "This request has already been handled.");
    }
    const nowISO = now.toISOString();
    const booking = getBookingById(businessId, request.bookingId);
    if (!booking) throw new BookingError(404, "BOOKING_NOT_FOUND", "Appointment not found.");

    if (action === "decline") {
      db.prepare("UPDATE reschedule_requests SET status = 'declined', resolved_at = ? WHERE id = ?").run(
        nowISO,
        requestId,
      );
      return getBookingById(businessId, booking.id)!;
    }

    const businessRow = db.prepare("SELECT * FROM businesses WHERE id = ?").get(businessId) as Row;
    const business = mapBusiness(businessRow);
    if (!booking.serviceId || !getServiceById(businessId, booking.serviceId)) {
      throw new BookingError(
        409,
        "SERVICE_UNAVAILABLE",
        "The original service no longer exists. Reschedule the appointment manually or decline the request.",
      );
    }
    if (booking.status !== "pending" && booking.status !== "confirmed") {
      throw new BookingError(409, "INVALID_STATUS", "Only pending or confirmed appointments can be rescheduled.");
    }
    const preferredStaff = request.requestedStaffId ?? booking.staffId;
    let result: Booking;
    try {
      result = rescheduleBookingRow(
        db,
        business,
        booking,
        { date: request.requestedDate, startTime: request.requestedTime, staffId: preferredStaff },
        now,
      ).booking;
    } catch (error) {
      if (error instanceof BookingError && error.code === "SLOT_UNAVAILABLE") {
        throw new BookingError(
          409,
          "SLOT_UNAVAILABLE",
          "The requested time is no longer available. Decline the request or reschedule the appointment manually.",
        );
      }
      throw error;
    }
    db.prepare("UPDATE reschedule_requests SET status = 'applied', resolved_at = ? WHERE id = ?").run(nowISO, requestId);
    // rescheduleBookingRow's snapshot still carries the request as "withdrawn"; re-read after marking it applied.
    return getBookingById(businessId, result.id)!;
  });
}

const ALLOWED_TRANSITIONS: Record<string, { from: string[]; to: "confirmed" | "cancelled" | "completed" }> = {
  confirm: { from: ["pending"], to: "confirmed" },
  reject: { from: ["pending"], to: "cancelled" },
  cancel: { from: ["pending", "confirmed"], to: "cancelled" },
  complete: { from: ["confirmed"], to: "completed" },
};

export function updateBookingStatusAdmin(
  businessId: number,
  bookingId: number,
  action: string,
  now: Date = new Date(),
): Booking {
  const transition = ALLOWED_TRANSITIONS[action];
  if (!transition) throw new BookingError(400, "INVALID_ACTION", "Unknown appointment action.");
  const db = getDb();
  return withTransaction(db, () => {
    const booking = getBookingById(businessId, bookingId);
    if (!booking) throw new BookingError(404, "BOOKING_NOT_FOUND", "Appointment not found.");
    if (!transition.from.includes(booking.status)) {
      throw new BookingError(
        409,
        "INVALID_TRANSITION",
        `This appointment is ${booking.status} and cannot be ${action === "confirm" ? "confirmed" : action === "reject" ? "rejected" : action === "complete" ? "completed" : "cancelled"}.`,
      );
    }
    const nowISO = now.toISOString();
    if (transition.to === "cancelled") {
      db.prepare(
        `UPDATE bookings SET status = 'cancelled', cancelled_at = ?, cancelled_by = 'admin', updated_at = ?
         WHERE id = ? AND business_id = ?`,
      ).run(nowISO, nowISO, bookingId, businessId);
      db.prepare(
        "UPDATE reschedule_requests SET status = 'withdrawn', resolved_at = ? WHERE booking_id = ? AND status = 'open'",
      ).run(nowISO, bookingId);
    } else {
      db.prepare("UPDATE bookings SET status = ?, updated_at = ? WHERE id = ? AND business_id = ?").run(
        transition.to,
        nowISO,
        bookingId,
        businessId,
      );
    }
    return getBookingById(businessId, bookingId)!;
  });
}

export interface RecentCustomer {
  name: string;
  email: string;
  phone: string;
  bookingsCount: number;
  lastBookingAt: string;
  lastDate: string;
  lastStatus: Booking["status"];
  isDemo: boolean;
}

export interface DashboardSummary {
  today: string;
  todaysAppointments: Booking[];
  upcomingAppointments: Booking[];
  totalBookings: number;
  pendingCount: number;
  confirmedCount: number;
  completedCount: number;
  cancelledCount: number;
  openRequests: { request: RescheduleRequest; booking: Booking }[];
  recentCustomers: RecentCustomer[];
  weekCount: number;
}

export function getDashboardSummary(business: Business, now: Date = new Date()): DashboardSummary {
  const zoned = nowInTimeZone(business.timezone, now);
  const today = zoned.date;
  const all = getBookingsForBusiness(business.id, { withRequests: true });
  const isLive = (booking: Booking) =>
    booking.status === "pending" || booking.status === "confirmed";

  const activeSorted = all
    .filter(isLive)
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));

  const todaysAppointments = all
    .filter((booking) => booking.date === today && booking.status !== "cancelled")
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const upcomingAppointments = activeSorted
    .filter((booking) => booking.date > today || (booking.date === today && booking.endTime > minutesToTime(zoned.minutes)))
    .slice(0, 8);

  const openRequests = all.flatMap((booking) =>
    (booking.requests ?? [])
      .filter((request) => request.status === "open")
      .map((request) => ({ request, booking })),
  );

  const customerMap = new Map<string, RecentCustomer>();
  const sortedByCreated = [...all].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const booking of sortedByCreated) {
    const key = booking.customerEmail.toLowerCase() || booking.customerPhone;
    const existing = customerMap.get(key);
    if (existing) {
      existing.bookingsCount += 1;
      continue;
    }
    const count = all.filter(
      (other) => (other.customerEmail.toLowerCase() || other.customerPhone) === key,
    ).length;
    customerMap.set(key, {
      name: booking.customerName,
      email: booking.customerEmail,
      phone: booking.customerPhone,
      bookingsCount: count,
      lastBookingAt: booking.createdAt,
      lastDate: booking.date,
      lastStatus: booking.status,
      isDemo: booking.isDemo,
    });
  }
  const recentCustomers = Array.from(customerMap.values()).slice(0, 5);

  const weekEnd = addDaysISO(today, 7);
  const weekCount = activeSorted.filter((booking) => booking.date >= today && booking.date < weekEnd).length;

  return {
    today,
    todaysAppointments,
    upcomingAppointments,
    totalBookings: all.length,
    pendingCount: activeSorted.filter((booking) => booking.status === "pending").length,
    confirmedCount: activeSorted.filter((booking) => booking.status === "confirmed").length,
    completedCount: all.filter((booking) => booking.status === "completed").length,
    cancelledCount: all.filter((booking) => booking.status === "cancelled").length,
    openRequests,
    recentCustomers,
    weekCount,
  };
}

export function formatRequestSummary(request: RescheduleRequest): string {
  return `${formatDateMedium(request.requestedDate)} at ${request.requestedTime}`;
}
