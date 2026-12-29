import type { DatabaseSync } from "node:sqlite";
import { getDb, nowISO, withTransaction } from "./db.ts";
import { getBusinessById, getBusinessHours, getClosedDates, getServiceById, getStaff } from "./businesses.ts";
import { mapCategory, mapGalleryItem, mapParkingLocation, mapTestimonial } from "./mappers.ts";
import { BookingError } from "./bookings.ts";
import { isValidISODate, isValidTime, nowInTimeZone, slugify, timeToMinutes } from "./format.ts";
import {
  cleanMultiline,
  cleanText,
  isAllowedImageUrl,
  isEmail,
  isHexColor,
  isRecord,
  isSafeHttpUrl,
  toInt,
} from "./validation.ts";
import type {
  Business,
  BusinessHours,
  Category,
  GalleryItem,
  ParkingLocation,
  Service,
  Staff,
  Testimonial,
} from "./types.ts";

type Row = Record<string, unknown>;

function fail(errors: Record<string, string>): never {
  throw new BookingError(400, "VALIDATION", "Please check the highlighted fields.", errors);
}

function readBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function readIntInRange(value: unknown, fallback: number, min: number, max: number): number | null {
  if (value === undefined) return fallback;
  const parsed = toInt(value, NaN);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

type CoordinateResult = { ok: true; value: number | null } | { ok: false };

const COORDINATE_PATTERN = /^[+-]?\d{1,3}(\.\d+)?$/;

/** Parses an optional latitude/longitude coming from JSON as a number or a string. */
function readCoordinate(value: unknown, limit: number): CoordinateResult {
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value === "number") {
    return Number.isFinite(value) && Math.abs(value) <= limit ? { ok: true, value } : { ok: false };
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return { ok: true, value: null };
    if (!COORDINATE_PATTERN.test(trimmed)) return { ok: false };
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && Math.abs(parsed) <= limit ? { ok: true, value: parsed } : { ok: false };
  }
  return { ok: false };
}

// ---------------------------------------------------------------------------
// Business profile / customization
// ---------------------------------------------------------------------------

export function saveBusinessProfile(businessId: number, raw: unknown): Business {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const existing = getBusinessById(businessId);
  if (!existing) throw new BookingError(404, "BUSINESS_NOT_FOUND", "Business not found.");

  const txt = (key: string, fallback: string, max: number, multiline = false) =>
    key in raw ? (multiline ? cleanMultiline(raw[key], max) : cleanText(raw[key], max)) : fallback;

  const values = {
    name: txt("name", existing.name, 80),
    businessType: txt("businessType", existing.businessType, 80),
    tagline: txt("tagline", existing.tagline, 160),
    heroEyebrow: txt("heroEyebrow", existing.heroEyebrow, 120),
    heroTitle: txt("heroTitle", existing.heroTitle, 140),
    intro: txt("intro", existing.intro, 800, true),
    aboutTitle: txt("aboutTitle", existing.aboutTitle, 160),
    aboutText: txt("aboutText", existing.aboutText, 5000, true),
    philosophy: txt("philosophy", existing.philosophy, 2500, true),
    experienceText: txt("experienceText", existing.experienceText, 2500, true),
    logoImage: txt("logoImage", existing.logoImage, 300),
    heroImage: txt("heroImage", existing.heroImage, 300),
    aboutImage: txt("aboutImage", existing.aboutImage, 300),
    email: txt("email", existing.email, 160),
    phone: txt("phone", existing.phone, 40),
    whatsapp: txt("whatsapp", existing.whatsapp, 40),
    address: txt("address", existing.address, 160),
    city: txt("city", existing.city, 100),
    mapsUrl: txt("mapsUrl", existing.mapsUrl, 500),
    locationImage: txt("locationImage", existing.locationImage, 300),
    locationNotes: txt("locationNotes", existing.locationNotes, 1000, true),
    privateParking: "privateParking" in raw ? readBool(raw.privateParking, existing.privateParking) : existing.privateParking,
    privateParkingNotes: txt("privateParkingNotes", existing.privateParkingNotes, 600, true),
    instagram: txt("instagram", existing.instagram, 300),
    facebook: txt("facebook", existing.facebook, 300),
    tiktok: txt("tiktok", existing.tiktok, 300),
    themePrimary: txt("themePrimary", existing.themePrimary, 7),
    themeAccent: txt("themeAccent", existing.themeAccent, 7),
    themeBackground: txt("themeBackground", existing.themeBackground, 7),
    themeSurface: txt("themeSurface", existing.themeSurface, 7),
    themeText: txt("themeText", existing.themeText, 7),
    themeMuted: txt("themeMuted", existing.themeMuted, 7),
  };

  const errors: Record<string, string> = {};
  if (values.name.length < 2) errors.name = "Business name must be at least 2 characters.";
  if (values.heroTitle.length > 0 && values.heroTitle.length < 4) errors.heroTitle = "Headline is too short.";
  if (values.email && !isEmail(values.email)) errors.email = "Enter a valid email address.";

  const latResult: CoordinateResult = "locationLat" in raw ? readCoordinate(raw.locationLat, 90) : { ok: true, value: existing.locationLat };
  const lngResult: CoordinateResult = "locationLng" in raw ? readCoordinate(raw.locationLng, 180) : { ok: true, value: existing.locationLng };
  let locationLat = existing.locationLat;
  let locationLng = existing.locationLng;
  if (latResult.ok) locationLat = latResult.value;
  else errors.locationLat = "Enter a valid latitude between -90 and 90.";
  if (lngResult.ok) locationLng = lngResult.value;
  else errors.locationLng = "Enter a valid longitude between -180 and 180.";
  if (latResult.ok && lngResult.ok && (locationLat === null) !== (locationLng === null)) {
    const message = "Enter both latitude and longitude, or leave both empty.";
    if (locationLat === null) errors.locationLat = message;
    else errors.locationLng = message;
  }

  let privateParkingSpaces = existing.privateParkingSpaces;
  if ("privateParkingSpaces" in raw) {
    const rawSpaces = raw.privateParkingSpaces;
    if (rawSpaces === null || rawSpaces === undefined || (typeof rawSpaces === "string" && rawSpaces.trim() === "")) {
      privateParkingSpaces = null;
    } else {
      const parsed = toInt(rawSpaces, NaN);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 500) privateParkingSpaces = parsed;
      else errors.privateParkingSpaces = "Number of parking spaces must be between 0 and 500.";
    }
  }

  for (const [key, label] of [
    ["mapsUrl", "Map link"],
    ["instagram", "Instagram link"],
    ["facebook", "Facebook link"],
    ["tiktok", "TikTok link"],
  ] as const) {
    if (values[key] && !isSafeHttpUrl(values[key])) errors[key] = `${label} must start with https:// or http://.`;
  }
  for (const [key, label] of [
    ["logoImage", "Logo"],
    ["heroImage", "Hero image"],
    ["aboutImage", "About image"],
    ["locationImage", "Shop exterior photo"],
  ] as const) {
    if (!isAllowedImageUrl(values[key])) errors[key] = `${label} must be an uploaded image.`;
  }
  for (const [key, label] of [
    ["themePrimary", "Primary colour"],
    ["themeAccent", "Accent colour"],
    ["themeBackground", "Background colour"],
    ["themeSurface", "Surface colour"],
    ["themeText", "Text colour"],
    ["themeMuted", "Muted text colour"],
  ] as const) {
    if (!isHexColor(values[key])) errors[key] = `${label} must be a 6-digit hex colour (e.g. #5b4636).`;
  }
  if (Object.keys(errors).length > 0) fail(errors);

  const now = nowISO();
  getDb()
    .prepare(
      `UPDATE businesses SET
        name = ?, business_type = ?, tagline = ?, hero_eyebrow = ?, hero_title = ?, intro = ?,
        about_title = ?, about_text = ?, philosophy = ?, experience_text = ?,
        logo_image = ?, hero_image = ?, about_image = ?,
        email = ?, phone = ?, whatsapp = ?, address = ?, city = ?, maps_url = ?,
        location_lat = ?, location_lng = ?, location_image = ?, location_notes = ?,
        private_parking = ?, private_parking_spaces = ?, private_parking_notes = ?,
        instagram = ?, facebook = ?, tiktok = ?,
        theme_primary = ?, theme_accent = ?, theme_background = ?, theme_surface = ?, theme_text = ?, theme_muted = ?,
        updated_at = ?
       WHERE id = ?`,
    )
    .run(
      values.name,
      values.businessType,
      values.tagline,
      values.heroEyebrow,
      values.heroTitle,
      values.intro,
      values.aboutTitle,
      values.aboutText,
      values.philosophy,
      values.experienceText,
      values.logoImage,
      values.heroImage,
      values.aboutImage,
      values.email,
      values.phone,
      values.whatsapp,
      values.address,
      values.city,
      values.mapsUrl,
      locationLat,
      locationLng,
      values.locationImage,
      values.locationNotes,
      values.privateParking ? 1 : 0,
      privateParkingSpaces,
      values.privateParkingNotes,
      values.instagram,
      values.facebook,
      values.tiktok,
      values.themePrimary,
      values.themeAccent,
      values.themeBackground,
      values.themeSurface,
      values.themeText,
      values.themeMuted,
      now,
      businessId,
    );
  return getBusinessById(businessId)!;
}

export function saveBusinessHoursAndRules(businessId: number, raw: unknown): Business {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const existing = getBusinessById(businessId);
  if (!existing) throw new BookingError(404, "BUSINESS_NOT_FOUND", "Business not found.");
  const existingHours = getBusinessHours(businessId);
  const existingClosed = getClosedDates(businessId);
  const errors: Record<string, string> = {};

  const incomingHours = Array.isArray(raw.hours) ? raw.hours : null;
  const normalizedHours: BusinessHours[] = [];
  for (let day = 0; day < 7; day += 1) {
    const previous =
      existingHours.find((entry) => entry.dayOfWeek === day) ??
      ({ dayOfWeek: day, isClosed: day === 0, openTime: "09:00", closeTime: "19:00" } as BusinessHours);
    let entry = previous;
    if (incomingHours) {
      const found = incomingHours.find((item) => isRecord(item) && toInt(item.dayOfWeek, -1) === day);
      if (found && isRecord(found)) {
        entry = {
          dayOfWeek: day,
          isClosed: readBool(found.isClosed, previous.isClosed),
          openTime: cleanText(found.openTime, 5) || previous.openTime,
          closeTime: cleanText(found.closeTime, 5) || previous.closeTime,
        };
      }
    }
    if (!isValidTime(entry.openTime) || !isValidTime(entry.closeTime)) {
      errors.hours = "Opening and closing times must use HH:MM.";
    } else if (!entry.isClosed && timeToMinutes(entry.openTime) >= timeToMinutes(entry.closeTime)) {
      errors.hours = "Closing time must be later than opening time on every open day.";
    }
    normalizedHours.push(entry);
  }

  let normalizedClosed: { date: string; reason: string }[] = existingClosed.map(({ date, reason }) => ({
    date,
    reason,
  }));
  if (Array.isArray(raw.closedDates)) {
    const seen = new Set<string>();
    normalizedClosed = [];
    for (const item of raw.closedDates) {
      if (!isRecord(item)) continue;
      const date = cleanText(item.date, 10);
      const reason = cleanText(item.reason, 100);
      if (!isValidISODate(date)) {
        errors.closedDates = "Each closed date must be a valid date.";
        continue;
      }
      if (seen.has(date)) continue;
      seen.add(date);
      normalizedClosed.push({ date, reason });
      if (normalizedClosed.length > 80) {
        errors.closedDates = "You can add up to 80 closed dates.";
        break;
      }
    }
  }

  const slotInterval = readIntInRange(raw.slotIntervalMinutes, existing.slotIntervalMinutes, 5, 120);
  const maxAdvance = readIntInRange(raw.maxAdvanceDays, existing.maxAdvanceDays, 1, 365);
  const minNotice = readIntInRange(raw.minNoticeHours, existing.minNoticeHours, 0, 72);
  if (slotInterval == null) errors.slotIntervalMinutes = "Slot interval must be between 5 and 120 minutes.";
  if (maxAdvance == null) errors.maxAdvanceDays = "Advance booking window must be between 1 and 365 days.";
  if (minNotice == null) errors.minNoticeHours = "Minimum notice must be between 0 and 72 hours.";
  if (Object.keys(errors).length > 0) fail(errors);

  const autoConfirm = readBool(raw.autoConfirm, existing.autoConfirm);
  const db = getDb();
  withTransaction(db, () => {
    const upsertHour = db.prepare(
      `INSERT INTO business_hours (business_id, day_of_week, is_closed, open_time, close_time)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (business_id, day_of_week)
       DO UPDATE SET is_closed = excluded.is_closed, open_time = excluded.open_time, close_time = excluded.close_time`,
    );
    for (const entry of normalizedHours) {
      upsertHour.run(businessId, entry.dayOfWeek, entry.isClosed ? 1 : 0, entry.openTime, entry.closeTime);
    }
    db.prepare("DELETE FROM business_closed_dates WHERE business_id = ?").run(businessId);
    const insertClosed = db.prepare(
      "INSERT INTO business_closed_dates (business_id, date, reason) VALUES (?, ?, ?)",
    );
    for (const closed of normalizedClosed) insertClosed.run(businessId, closed.date, closed.reason);
    db.prepare(
      `UPDATE businesses SET slot_interval_minutes = ?, auto_confirm = ?, max_advance_days = ?, min_notice_hours = ?, updated_at = ?
       WHERE id = ?`,
    ).run(slotInterval, autoConfirm ? 1 : 0, maxAdvance, minNotice, nowISO(), businessId);
  });
  return getBusinessById(businessId)!;
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export function createCategory(businessId: number, raw: unknown): Category {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const name = cleanText(raw.name, 50);
  if (name.length < 2) fail({ name: "Category name must be at least 2 characters." });
  const db = getDb();
  const slug = slugify(name) || `category-${Date.now()}`;
  const duplicate = db
    .prepare("SELECT id FROM service_categories WHERE business_id = ? AND (lower(name) = lower(?) OR slug = ?)")
    .get(businessId, name, slug);
  if (duplicate) fail({ name: "A category with this name already exists." });
  const next = db
    .prepare("SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM service_categories WHERE business_id = ?")
    .get(businessId) as { next: number };
  const result = db
    .prepare("INSERT INTO service_categories (business_id, name, slug, sort_order) VALUES (?, ?, ?, ?)")
    .run(businessId, name, slug, next.next);
  const row = db.prepare("SELECT * FROM service_categories WHERE id = ?").get(Number(result.lastInsertRowid)) as Row;
  return mapCategory(row);
}

export function updateCategory(businessId: number, categoryId: number, raw: unknown): Category {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM service_categories WHERE id = ? AND business_id = ?")
    .get(categoryId, businessId) as Row | undefined;
  if (!existing) throw new BookingError(404, "CATEGORY_NOT_FOUND", "Category not found.");
  const name = "name" in raw ? cleanText(raw.name, 50) : String(existing.name);
  if (name.length < 2) fail({ name: "Category name must be at least 2 characters." });
  const slug = slugify(name) || String(existing.slug);
  const sortOrder = "sortOrder" in raw ? toInt(raw.sortOrder, Number(existing.sort_order)) : Number(existing.sort_order);
  const duplicate = db
    .prepare("SELECT id FROM service_categories WHERE business_id = ? AND id != ? AND (lower(name) = lower(?) OR slug = ?)")
    .get(businessId, categoryId, name, slug);
  if (duplicate) fail({ name: "A category with this name already exists." });
  db.prepare("UPDATE service_categories SET name = ?, slug = ?, sort_order = ? WHERE id = ? AND business_id = ?").run(
    name,
    slug,
    sortOrder,
    categoryId,
    businessId,
  );
  const row = db.prepare("SELECT * FROM service_categories WHERE id = ?").get(categoryId) as Row;
  return mapCategory(row);
}

export function deleteCategory(businessId: number, categoryId: number): void {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM service_categories WHERE id = ? AND business_id = ?")
    .get(categoryId, businessId);
  if (!existing) throw new BookingError(404, "CATEGORY_NOT_FOUND", "Category not found.");
  const count = db
    .prepare("SELECT COUNT(*) AS count FROM services WHERE category_id = ? AND business_id = ?")
    .get(categoryId, businessId) as { count: number };
  if (count.count > 0) {
    throw new BookingError(
      409,
      "CATEGORY_IN_USE",
      "This category still has services. Move or delete those services first.",
    );
  }
  db.prepare("DELETE FROM service_categories WHERE id = ? AND business_id = ?").run(categoryId, businessId);
}

// ---------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------

function validateServicePayload(
  businessId: number,
  raw: Record<string, unknown>,
  existing: Service | null,
): {
  name: string;
  categoryId: number;
  description: string;
  priceCents: number;
  durationMinutes: number;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  staffIds: number[] | null;
} {
  const errors: Record<string, string> = {};
  const db = getDb();
  const name = "name" in raw ? cleanText(raw.name, 100) : existing?.name ?? "";
  if (name.length < 2) errors.name = "Service name must be at least 2 characters.";

  let categoryId = existing?.categoryId ?? 0;
  if ("categoryId" in raw) categoryId = toInt(raw.categoryId, NaN);
  const category = Number.isInteger(categoryId)
    ? db
        .prepare("SELECT id FROM service_categories WHERE id = ? AND business_id = ?")
        .get(categoryId, businessId)
    : undefined;
  if (!category) errors.categoryId = "Please choose a category.";

  const description = "description" in raw ? cleanMultiline(raw.description, 1000) : existing?.description ?? "";
  const priceCents = "priceCents" in raw ? toInt(raw.priceCents, NaN) : existing?.priceCents ?? NaN;
  if (!Number.isInteger(priceCents) || priceCents < 0 || priceCents > 10_000_000) {
    errors.priceCents = "Enter a valid price (0 or more).";
  }
  const durationMinutes = "durationMinutes" in raw ? toInt(raw.durationMinutes, NaN) : existing?.durationMinutes ?? NaN;
  if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 600) {
    errors.durationMinutes = "Duration must be between 5 and 600 minutes.";
  }
  const imageUrl = "imageUrl" in raw ? cleanText(raw.imageUrl, 300) : existing?.imageUrl ?? "";
  if (!isAllowedImageUrl(imageUrl)) errors.imageUrl = "Please upload a JPG, PNG or WebP image.";

  const isActive = "isActive" in raw ? readBool(raw.isActive, existing?.isActive ?? true) : existing?.isActive ?? true;
  const sortOrder = "sortOrder" in raw ? toInt(raw.sortOrder, existing?.sortOrder ?? 0) : existing?.sortOrder ?? 0;

  let staffIds: number[] | null = null;
  if ("staffIds" in raw) {
    if (!Array.isArray(raw.staffIds)) {
      errors.staffIds = "Invalid staff selection.";
    } else {
      const parsed = raw.staffIds.map((value) => toInt(value, NaN));
      const validIds = new Set(
        (db.prepare("SELECT id FROM staff WHERE business_id = ?").all(businessId) as Row[]).map((row) =>
          Number(row.id),
        ),
      );
      if (parsed.some((id) => !validIds.has(id))) {
        errors.staffIds = "One of the selected specialists does not belong to this business.";
      } else {
        staffIds = Array.from(new Set(parsed));
      }
    }
  }

  if (Object.keys(errors).length > 0) fail(errors);
  return {
    name,
    categoryId,
    description,
    priceCents,
    durationMinutes,
    imageUrl,
    isActive,
    sortOrder,
    staffIds,
  };
}

function replaceServiceStaff(db: DatabaseSync, serviceId: number, staffIds: number[]) {
  db.prepare("DELETE FROM staff_services WHERE service_id = ?").run(serviceId);
  const insert = db.prepare("INSERT OR IGNORE INTO staff_services (staff_id, service_id) VALUES (?, ?)");
  for (const staffId of staffIds) insert.run(staffId, serviceId);
}

export function createService(businessId: number, raw: unknown): Service {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const db = getDb();
  const data = validateServicePayload(businessId, raw, null);
  const defaultStaffIds = (db.prepare("SELECT id FROM staff WHERE business_id = ? AND is_active = 1").all(businessId) as Row[]).map(
    (row) => Number(row.id),
  );
  const staffIds = data.staffIds ?? defaultStaffIds;
  const now = nowISO();
  const serviceId = withTransaction(db, () => {
    const next = db
      .prepare("SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM services WHERE business_id = ?")
      .get(businessId) as { next: number };
    const hasExplicitSort = "sortOrder" in raw;
    const result = db
      .prepare(
        `INSERT INTO services (business_id, category_id, name, description, price_cents, duration_minutes, image_url, is_active, sort_order, is_demo, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      )
      .run(
        businessId,
        data.categoryId,
        data.name,
        data.description,
        data.priceCents,
        data.durationMinutes,
        data.imageUrl,
        data.isActive ? 1 : 0,
        hasExplicitSort ? data.sortOrder : next.next,
        now,
        now,
      );
    const id = Number(result.lastInsertRowid);
    replaceServiceStaff(db, id, staffIds);
    return id;
  });
  return getServiceById(businessId, serviceId)!;
}

export function updateService(businessId: number, serviceId: number, raw: unknown): Service {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const existing = getServiceById(businessId, serviceId);
  if (!existing) throw new BookingError(404, "SERVICE_NOT_FOUND", "Service not found.");
  const db = getDb();
  const data = validateServicePayload(businessId, raw, existing);
  withTransaction(db, () => {
    db.prepare(
      `UPDATE services SET category_id = ?, name = ?, description = ?, price_cents = ?, duration_minutes = ?, image_url = ?, is_active = ?, sort_order = ?, updated_at = ?
       WHERE id = ? AND business_id = ?`,
    ).run(
      data.categoryId,
      data.name,
      data.description,
      data.priceCents,
      data.durationMinutes,
      data.imageUrl,
      data.isActive ? 1 : 0,
      data.sortOrder,
      nowISO(),
      serviceId,
      businessId,
    );
    if (data.staffIds !== null) replaceServiceStaff(db, serviceId, data.staffIds);
  });
  return getServiceById(businessId, serviceId)!;
}

export function deleteService(businessId: number, serviceId: number): void {
  const db = getDb();
  const existing = getServiceById(businessId, serviceId);
  if (!existing) throw new BookingError(404, "SERVICE_NOT_FOUND", "Service not found.");
  const business = getBusinessById(businessId)!;
  const today = nowInTimeZone(business.timezone).date;
  const upcoming = db
    .prepare(
      `SELECT COUNT(*) AS count FROM bookings
       WHERE business_id = ? AND service_id = ? AND status IN ('pending', 'confirmed') AND date >= ?`,
    )
    .get(businessId, serviceId, today) as { count: number };
  if (upcoming.count > 0) {
    throw new BookingError(
      409,
      "SERVICE_HAS_BOOKINGS",
      "This service has upcoming appointments. Deactivate it instead, or cancel/reschedule those appointments first.",
    );
  }
  db.prepare("DELETE FROM services WHERE id = ? AND business_id = ?").run(serviceId, businessId);
}

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------

interface NormalizedStaffInput {
  name: string;
  role: string;
  bio: string;
  imageUrl: string;
  isActive: boolean;
  serviceIds: number[];
  hours: { dayOfWeek: number; startTime: string; endTime: string }[];
  breaks: { dayOfWeek: number; startTime: string; endTime: string; label: string }[];
  timeOff: { date: string; startTime: string | null; endTime: string | null; reason: string }[];
}

function validateStaffPayload(businessId: number, raw: Record<string, unknown>, existing: Staff | null): NormalizedStaffInput {
  const db = getDb();
  const errors: Record<string, string> = {};

  const name = "name" in raw ? cleanText(raw.name, 80) : existing?.name ?? "";
  if (name.length < 2) errors.name = "Name must be at least 2 characters.";
  const role = "role" in raw ? cleanText(raw.role, 80) : existing?.role ?? "";
  const bio = "bio" in raw ? cleanMultiline(raw.bio, 1000) : existing?.bio ?? "";
  const imageUrl = "imageUrl" in raw ? cleanText(raw.imageUrl, 300) : existing?.imageUrl ?? "";
  if (!isAllowedImageUrl(imageUrl)) errors.imageUrl = "Please upload a JPG, PNG or WebP photo.";
  const isActive = "isActive" in raw ? readBool(raw.isActive, existing?.isActive ?? true) : existing?.isActive ?? true;

  let serviceIds = existing?.serviceIds ?? [];
  if ("serviceIds" in raw) {
    if (!Array.isArray(raw.serviceIds)) {
      errors.serviceIds = "Invalid services selection.";
    } else {
      const parsed = raw.serviceIds.map((value) => toInt(value, NaN));
      const valid = new Set(
        (db.prepare("SELECT id FROM services WHERE business_id = ?").all(businessId) as Row[]).map((row) => Number(row.id)),
      );
      if (parsed.some((id) => !valid.has(id))) errors.serviceIds = "Invalid services selection.";
      else serviceIds = Array.from(new Set(parsed));
    }
  }

  let hours = existing?.hours.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })) ?? [];
  if ("hours" in raw) {
    if (!Array.isArray(raw.hours)) {
      errors.hours = "Invalid working hours.";
    } else {
      hours = [];
      const seen = new Set<number>();
      for (const item of raw.hours) {
        if (!isRecord(item)) continue;
        const dayOfWeek = toInt(item.dayOfWeek, -1);
        const startTime = cleanText(item.startTime, 5);
        const endTime = cleanText(item.endTime, 5);
        if (dayOfWeek < 0 || dayOfWeek > 6 || seen.has(dayOfWeek)) {
          errors.hours = "Each weekday can only have one working interval.";
          continue;
        }
        if (!isValidTime(startTime) || !isValidTime(endTime) || timeToMinutes(startTime) >= timeToMinutes(endTime)) {
          errors.hours = "Working hours must use valid HH:MM times, with the end after the start.";
          continue;
        }
        seen.add(dayOfWeek);
        hours.push({ dayOfWeek, startTime, endTime });
      }
    }
  }

  let breaks = existing?.breaks.map(({ dayOfWeek, startTime, endTime, label }) => ({
    dayOfWeek,
    startTime,
    endTime,
    label,
  })) ?? [];
  if ("breaks" in raw) {
    if (!Array.isArray(raw.breaks)) {
      errors.breaks = "Invalid breaks.";
    } else {
      breaks = [];
      for (const item of raw.breaks) {
        if (!isRecord(item)) continue;
        const dayOfWeek = toInt(item.dayOfWeek, -1);
        const startTime = cleanText(item.startTime, 5);
        const endTime = cleanText(item.endTime, 5);
        const label = cleanText(item.label, 50);
        if (dayOfWeek < 0 || dayOfWeek > 6 || !isValidTime(startTime) || !isValidTime(endTime) || timeToMinutes(startTime) >= timeToMinutes(endTime)) {
          errors.breaks = "Each break needs a weekday and valid times (end after start).";
          continue;
        }
        breaks.push({ dayOfWeek, startTime, endTime, label });
        if (breaks.length > 40) {
          errors.breaks = "A maximum of 40 recurring breaks is allowed.";
          break;
        }
      }
    }
  }

  let timeOff = existing?.timeOff.map(({ date, startTime, endTime, reason }) => ({
    date,
    startTime,
    endTime,
    reason,
  })) ?? [];
  if ("timeOff" in raw) {
    if (!Array.isArray(raw.timeOff)) {
      errors.timeOff = "Invalid days off.";
    } else {
      timeOff = [];
      for (const item of raw.timeOff) {
        if (!isRecord(item)) continue;
        const date = cleanText(item.date, 10);
        const startRaw = cleanText(item.startTime, 5);
        const endRaw = cleanText(item.endTime, 5);
        const reason = cleanText(item.reason, 100);
        if (!isValidISODate(date)) {
          errors.timeOff = "Each day off needs a valid date.";
          continue;
        }
        if ((startRaw && !endRaw) || (!startRaw && endRaw)) {
          errors.timeOff = "For a partial day off, enter both a start and end time (or leave both empty for the full day).";
          continue;
        }
        if (startRaw && endRaw && (!isValidTime(startRaw) || !isValidTime(endRaw) || timeToMinutes(startRaw) >= timeToMinutes(endRaw))) {
          errors.timeOff = "Time-off hours must be valid, with the end after the start.";
          continue;
        }
        timeOff.push({ date, startTime: startRaw || null, endTime: endRaw || null, reason });
        if (timeOff.length > 100) {
          errors.timeOff = "A maximum of 100 time-off entries is allowed.";
          break;
        }
      }
    }
  }

  if (Object.keys(errors).length > 0) fail(errors);
  return { name, role, bio, imageUrl, isActive, serviceIds, hours, breaks, timeOff };
}

function replaceStaffRelations(db: DatabaseSync, staffId: number, businessId: number, data: NormalizedStaffInput) {
  db.prepare("DELETE FROM staff_services WHERE staff_id = ?").run(staffId);
  const link = db.prepare("INSERT OR IGNORE INTO staff_services (staff_id, service_id) VALUES (?, ?)");
  for (const serviceId of data.serviceIds) {
    const owns = db.prepare("SELECT 1 AS ok FROM services WHERE id = ? AND business_id = ?").get(serviceId, businessId);
    if (owns) link.run(staffId, serviceId);
  }
  db.prepare("DELETE FROM staff_working_hours WHERE staff_id = ?").run(staffId);
  const insertHour = db.prepare(
    "INSERT INTO staff_working_hours (staff_id, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?)",
  );
  for (const wh of data.hours) insertHour.run(staffId, wh.dayOfWeek, wh.startTime, wh.endTime);
  db.prepare("DELETE FROM staff_breaks WHERE staff_id = ?").run(staffId);
  const insertBreak = db.prepare(
    "INSERT INTO staff_breaks (staff_id, day_of_week, start_time, end_time, label) VALUES (?, ?, ?, ?, ?)",
  );
  for (const brk of data.breaks) insertBreak.run(staffId, brk.dayOfWeek, brk.startTime, brk.endTime, brk.label);
  db.prepare("DELETE FROM staff_time_off WHERE staff_id = ?").run(staffId);
  const insertOff = db.prepare(
    "INSERT INTO staff_time_off (staff_id, date, start_time, end_time, reason) VALUES (?, ?, ?, ?, ?)",
  );
  for (const off of data.timeOff) insertOff.run(staffId, off.date, off.startTime, off.endTime, off.reason);
}

export function createStaff(businessId: number, raw: unknown): Staff {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const data = validateStaffPayload(businessId, raw, null);
  const db = getDb();
  const now = nowISO();
  const staffId = withTransaction(db, () => {
    const next = db
      .prepare("SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM staff WHERE business_id = ?")
      .get(businessId) as { next: number };
    const result = db
      .prepare(
        `INSERT INTO staff (business_id, name, role, bio, image_url, is_active, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(businessId, data.name, data.role, data.bio, data.imageUrl, data.isActive ? 1 : 0, next.next, now, now);
    const id = Number(result.lastInsertRowid);
    replaceStaffRelations(db, id, businessId, data);
    return id;
  });
  return getStaff(businessId).find((member) => member.id === staffId)!;
}

export function updateStaff(businessId: number, staffId: number, raw: unknown): Staff {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const existing = getStaff(businessId).find((member) => member.id === staffId);
  if (!existing) throw new BookingError(404, "STAFF_NOT_FOUND", "Team member not found.");
  const data = validateStaffPayload(businessId, raw, existing);
  const db = getDb();
  withTransaction(db, () => {
    db.prepare(
      `UPDATE staff SET name = ?, role = ?, bio = ?, image_url = ?, is_active = ?, updated_at = ?
       WHERE id = ? AND business_id = ?`,
    ).run(data.name, data.role, data.bio, data.imageUrl, data.isActive ? 1 : 0, nowISO(), staffId, businessId);
    replaceStaffRelations(db, staffId, businessId, data);
  });
  return getStaff(businessId).find((member) => member.id === staffId)!;
}

export function deleteStaff(businessId: number, staffId: number): void {
  const db = getDb();
  const existing = getStaff(businessId).find((member) => member.id === staffId);
  if (!existing) throw new BookingError(404, "STAFF_NOT_FOUND", "Team member not found.");
  const count = db
    .prepare("SELECT COUNT(*) AS count FROM bookings WHERE business_id = ? AND staff_id = ?")
    .get(businessId, staffId) as { count: number };
  if (count.count > 0) {
    throw new BookingError(
      409,
      "STAFF_HAS_BOOKINGS",
      "This team member has appointment history. Turn off “Active” instead to keep their records.",
    );
  }
  db.prepare("DELETE FROM staff WHERE id = ? AND business_id = ?").run(staffId, businessId);
}

// ---------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------

export function createGalleryItem(businessId: number, raw: unknown): GalleryItem {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const errors: Record<string, string> = {};
  const title = cleanText(raw.title, 100);
  const category = cleanText(raw.category, 40);
  const imageUrl = cleanText(raw.imageUrl, 300);
  if (title.length < 2) errors.title = "Give this photo a short title.";
  if (category.length < 2) errors.category = "Choose or enter a category.";
  if (!imageUrl || !isAllowedImageUrl(imageUrl)) errors.imageUrl = "Please upload a JPG, PNG or WebP image.";
  if (Object.keys(errors).length > 0) fail(errors);
  const db = getDb();
  const next = db
    .prepare("SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM gallery_items WHERE business_id = ?")
    .get(businessId) as { next: number };
  const result = db
    .prepare(
      "INSERT INTO gallery_items (business_id, title, category, image_url, is_demo, sort_order, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)",
    )
    .run(businessId, title, category, imageUrl, next.next, nowISO());
  const row = db.prepare("SELECT * FROM gallery_items WHERE id = ?").get(Number(result.lastInsertRowid)) as Row;
  return mapGalleryItem(row);
}

export function updateGalleryItem(businessId: number, itemId: number, raw: unknown): GalleryItem {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const db = getDb();
  const existingRow = db
    .prepare("SELECT * FROM gallery_items WHERE id = ? AND business_id = ?")
    .get(itemId, businessId) as Row | undefined;
  if (!existingRow) throw new BookingError(404, "GALLERY_NOT_FOUND", "Gallery item not found.");
  const existing = mapGalleryItem(existingRow);
  const errors: Record<string, string> = {};
  const title = "title" in raw ? cleanText(raw.title, 100) : existing.title;
  const category = "category" in raw ? cleanText(raw.category, 40) : existing.category;
  const imageUrl = "imageUrl" in raw ? cleanText(raw.imageUrl, 300) : existing.imageUrl;
  if (title.length < 2) errors.title = "Give this photo a short title.";
  if (category.length < 2) errors.category = "Choose or enter a category.";
  if (!imageUrl || !isAllowedImageUrl(imageUrl)) errors.imageUrl = "Please upload a JPG, PNG or WebP image.";
  if (Object.keys(errors).length > 0) fail(errors);
  const sortOrder = "sortOrder" in raw ? toInt(raw.sortOrder, existing.sortOrder) : existing.sortOrder;
  db.prepare("UPDATE gallery_items SET title = ?, category = ?, image_url = ?, sort_order = ? WHERE id = ? AND business_id = ?").run(
    title,
    category,
    imageUrl,
    sortOrder,
    itemId,
    businessId,
  );
  const row = db.prepare("SELECT * FROM gallery_items WHERE id = ?").get(itemId) as Row;
  return mapGalleryItem(row);
}

export function deleteGalleryItem(businessId: number, itemId: number): void {
  const db = getDb();
  const existing = db.prepare("SELECT id FROM gallery_items WHERE id = ? AND business_id = ?").get(itemId, businessId);
  if (!existing) throw new BookingError(404, "GALLERY_NOT_FOUND", "Gallery item not found.");
  db.prepare("DELETE FROM gallery_items WHERE id = ? AND business_id = ?").run(itemId, businessId);
}

// ---------------------------------------------------------------------------
// Testimonials
// ---------------------------------------------------------------------------

function validateTestimonialPayload(raw: Record<string, unknown>, existing: Testimonial | null) {
  const errors: Record<string, string> = {};
  const authorName = "authorName" in raw ? cleanText(raw.authorName, 80) : existing?.authorName ?? "";
  const context = "context" in raw ? cleanText(raw.context, 80) : existing?.context ?? "";
  const quote = "quote" in raw ? cleanMultiline(raw.quote, 600) : existing?.quote ?? "";
  const rating = "rating" in raw ? toInt(raw.rating, NaN) : existing?.rating ?? 5;
  const isActive = "isActive" in raw ? readBool(raw.isActive, existing?.isActive ?? true) : existing?.isActive ?? true;
  if (authorName.length < 2) errors.authorName = "Enter the customer's name.";
  if (quote.length < 10) errors.quote = "Testimonial must be at least 10 characters.";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = "Rating must be between 1 and 5.";
  if (Object.keys(errors).length > 0) fail(errors);
  return { authorName, context, quote, rating, isActive };
}

export function createTestimonial(businessId: number, raw: unknown): Testimonial {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const data = validateTestimonialPayload(raw, null);
  const db = getDb();
  const next = db
    .prepare("SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM testimonials WHERE business_id = ?")
    .get(businessId) as { next: number };
  const result = db
    .prepare(
      `INSERT INTO testimonials (business_id, author_name, context, quote, rating, is_active, is_demo, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
    )
    .run(businessId, data.authorName, data.context, data.quote, data.rating, data.isActive ? 1 : 0, next.next);
  const row = db.prepare("SELECT * FROM testimonials WHERE id = ?").get(Number(result.lastInsertRowid)) as Row;
  return mapTestimonial(row);
}

export function updateTestimonial(businessId: number, testimonialId: number, raw: unknown): Testimonial {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const db = getDb();
  const exists = db
    .prepare("SELECT * FROM testimonials WHERE id = ? AND business_id = ?")
    .get(testimonialId, businessId) as Row | undefined;
  if (!exists) throw new BookingError(404, "TESTIMONIAL_NOT_FOUND", "Testimonial not found.");
  const existing = mapTestimonial(exists);
  const data = validateTestimonialPayload(raw, existing);
  const sortOrder = "sortOrder" in raw ? toInt(raw.sortOrder, existing.sortOrder) : existing.sortOrder;
  db.prepare(
    "UPDATE testimonials SET author_name = ?, context = ?, quote = ?, rating = ?, is_active = ?, sort_order = ? WHERE id = ? AND business_id = ?",
  ).run(
    data.authorName,
    data.context,
    data.quote,
    data.rating,
    data.isActive ? 1 : 0,
    sortOrder,
    testimonialId,
    businessId,
  );
  const row = db.prepare("SELECT * FROM testimonials WHERE id = ?").get(testimonialId) as Row;
  return mapTestimonial(row);
}

export function deleteTestimonial(businessId: number, testimonialId: number): void {
  const db = getDb();
  const exists = db
    .prepare("SELECT id FROM testimonials WHERE id = ? AND business_id = ?")
    .get(testimonialId, businessId);
  if (!exists) throw new BookingError(404, "TESTIMONIAL_NOT_FOUND", "Testimonial not found.");
  db.prepare("DELETE FROM testimonials WHERE id = ? AND business_id = ?").run(testimonialId, businessId);
}

// ---------------------------------------------------------------------------
// Parking locations
// ---------------------------------------------------------------------------

function validateParkingPayload(raw: Record<string, unknown>, existing: ParkingLocation | null) {
  const errors: Record<string, string> = {};
  const name = "name" in raw ? cleanText(raw.name, 100) : existing?.name ?? "";
  const address = "address" in raw ? cleanText(raw.address, 160) : existing?.address ?? "";
  const description = "description" in raw ? cleanMultiline(raw.description, 600) : existing?.description ?? "";
  const priceInfo = "priceInfo" in raw ? cleanText(raw.priceInfo, 120) : existing?.priceInfo ?? "";
  const isFree = "isFree" in raw ? readBool(raw.isFree, existing?.isFree ?? false) : existing?.isFree ?? false;
  const availability = "availability" in raw ? cleanText(raw.availability, 160) : existing?.availability ?? "";
  const restrictions = "restrictions" in raw ? cleanMultiline(raw.restrictions, 400) : existing?.restrictions ?? "";
  const imageUrl = "imageUrl" in raw ? cleanText(raw.imageUrl, 300) : existing?.imageUrl ?? "";

  const latResult: CoordinateResult = readCoordinate("lat" in raw ? raw.lat : existing?.lat ?? null, 90);
  const lngResult: CoordinateResult = readCoordinate("lng" in raw ? raw.lng : existing?.lng ?? null, 180);
  if (name.length < 2) errors.name = "Enter a name for this parking location.";
  if (!latResult.ok || latResult.value === null) errors.lat = "Enter a valid latitude between -90 and 90.";
  if (!lngResult.ok || lngResult.value === null) errors.lng = "Enter a valid longitude between -180 and 180.";
  if (!isAllowedImageUrl(imageUrl)) errors.imageUrl = "Parking photo must be an uploaded image.";
  if (Object.keys(errors).length > 0) fail(errors);

  return {
    name,
    address,
    description,
    lat: latResult.ok && latResult.value !== null ? latResult.value : 0,
    lng: lngResult.ok && lngResult.value !== null ? lngResult.value : 0,
    priceInfo,
    isFree,
    availability,
    restrictions,
    imageUrl,
  };
}

export function createParkingLocation(businessId: number, raw: unknown): ParkingLocation {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const business = getBusinessById(businessId);
  if (!business) throw new BookingError(404, "BUSINESS_NOT_FOUND", "Business not found.");
  const data = validateParkingPayload(raw, null);
  const db = getDb();
  const next = db
    .prepare("SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM parking_locations WHERE business_id = ?")
    .get(businessId) as { next: number };
  const now = nowISO();
  const result = db
    .prepare(
      `INSERT INTO parking_locations (
        business_id, name, address, description, lat, lng, price_info, is_free,
        availability, restrictions, image_url, is_demo, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    )
    .run(
      businessId,
      data.name,
      data.address,
      data.description,
      data.lat,
      data.lng,
      data.priceInfo,
      data.isFree ? 1 : 0,
      data.availability,
      data.restrictions,
      data.imageUrl,
      next.next,
      now,
      now,
    );
  const row = db.prepare("SELECT * FROM parking_locations WHERE id = ?").get(Number(result.lastInsertRowid)) as Row;
  return mapParkingLocation(row);
}

export function updateParkingLocation(businessId: number, parkingId: number, raw: unknown): ParkingLocation {
  if (!isRecord(raw)) throw new BookingError(400, "INVALID_INPUT", "Invalid request.");
  const db = getDb();
  const existingRow = db
    .prepare("SELECT * FROM parking_locations WHERE id = ? AND business_id = ?")
    .get(parkingId, businessId) as Row | undefined;
  if (!existingRow) throw new BookingError(404, "PARKING_NOT_FOUND", "Parking location not found.");
  const existing = mapParkingLocation(existingRow);
  const data = validateParkingPayload(raw, existing);
  const sortOrder = "sortOrder" in raw ? toInt(raw.sortOrder, existing.sortOrder) : existing.sortOrder;
  db.prepare(
    `UPDATE parking_locations SET
       name = ?, address = ?, description = ?, lat = ?, lng = ?, price_info = ?, is_free = ?,
       availability = ?, restrictions = ?, image_url = ?, sort_order = ?, updated_at = ?
     WHERE id = ? AND business_id = ?`,
  ).run(
    data.name,
    data.address,
    data.description,
    data.lat,
    data.lng,
    data.priceInfo,
    data.isFree ? 1 : 0,
    data.availability,
    data.restrictions,
    data.imageUrl,
    sortOrder,
    nowISO(),
    parkingId,
    businessId,
  );
  const row = db.prepare("SELECT * FROM parking_locations WHERE id = ?").get(parkingId) as Row;
  return mapParkingLocation(row);
}

export function deleteParkingLocation(businessId: number, parkingId: number): void {
  const db = getDb();
  const exists = db
    .prepare("SELECT id FROM parking_locations WHERE id = ? AND business_id = ?")
    .get(parkingId, businessId);
  if (!exists) throw new BookingError(404, "PARKING_NOT_FOUND", "Parking location not found.");
  db.prepare("DELETE FROM parking_locations WHERE id = ? AND business_id = ?").run(parkingId, businessId);
}
