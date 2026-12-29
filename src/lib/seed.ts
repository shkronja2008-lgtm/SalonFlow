import type { DatabaseSync } from "node:sqlite";
import { addDaysISO, dayOfWeekISO, minutesToTime, nowInTimeZone, timeToMinutes } from "./format.ts";
import { generateReference, randomToken } from "./ids.ts";
import { hashPasswordSync } from "./password.ts";
import { SEED_BUSINESSES, type SeedBusinessConfig, type SeedStaff } from "./seed-data.ts";

export interface SeedSummary {
  businesses: { slug: string; id: number; services: number; staff: number; bookings: number }[];
}

function staffCanWorkSlot(
  staff: SeedStaff,
  businessHours: SeedBusinessConfig["hours"],
  iso: string,
  startTime: string,
  durationMinutes: number,
): boolean {
  const day = dayOfWeekISO(iso);
  const bh = businessHours.find((h) => h.dayOfWeek === day);
  if (!bh || bh.isClosed) return false;
  const sh = staff.hours.find((h) => h.dayOfWeek === day);
  if (!sh) return false;
  const start = timeToMinutes(startTime);
  const end = start + durationMinutes;
  const open = Math.max(timeToMinutes(bh.openTime), timeToMinutes(sh.startTime));
  const close = Math.min(timeToMinutes(bh.closeTime), timeToMinutes(sh.endTime));
  if (start < open || end > close) return false;
  for (const brk of staff.breaks) {
    if (brk.dayOfWeek !== day) continue;
    if (start < timeToMinutes(brk.endTime) && end > timeToMinutes(brk.startTime)) return false;
  }
  return true;
}

function resolveSeedDate(
  today: string,
  dayOffset: number,
  works: (iso: string) => boolean,
): string {
  if (dayOffset > 0) {
    for (let d = dayOffset; d <= dayOffset + 14; d += 1) {
      const iso = addDaysISO(today, d);
      if (works(iso)) return iso;
    }
  } else if (dayOffset < 0) {
    for (let d = dayOffset; d >= dayOffset - 14; d -= 1) {
      const iso = addDaysISO(today, d);
      if (works(iso)) return iso;
    }
  } else if (works(today)) {
    return today;
  } else {
    for (let d = 1; d <= 14; d += 1) {
      const forward = addDaysISO(today, d);
      if (works(forward)) return forward;
      const backward = addDaysISO(today, -d);
      if (works(backward)) return backward;
    }
  }
  return addDaysISO(today, dayOffset);
}

function uniqueReference(db: DatabaseSync, prefix: string): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const reference = generateReference(prefix);
    const exists = db.prepare("SELECT 1 AS found FROM bookings WHERE reference = ?").get(reference);
    if (!exists) return reference;
  }
  return `${prefix.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
}

export function createBusinessFromConfig(
  db: DatabaseSync,
  config: SeedBusinessConfig,
  options: { now?: Date } = {},
): { id: number; services: number; staff: number; bookings: number; requests: number } {
  const nowDate = options.now ?? new Date();
  const now = nowDate.toISOString();
  const today = nowInTimeZone(config.timezone, nowDate).date;

  db.exec("BEGIN IMMEDIATE");
  try {
    const businessResult = db
      .prepare(
        `INSERT INTO businesses (
          slug, name, business_type, tagline, hero_eyebrow, hero_title, intro,
          about_title, about_text, philosophy, experience_text,
          logo_image, hero_image, about_image, currency, timezone,
          email, phone, whatsapp, address, city, maps_url,
          location_lat, location_lng, location_image, location_notes,
          private_parking, private_parking_spaces, private_parking_notes,
          instagram, facebook, tiktok,
          theme_primary, theme_accent, theme_background, theme_surface, theme_text, theme_muted,
          slot_interval_minutes, auto_confirm, max_advance_days, min_notice_hours, is_demo,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        config.slug,
        config.name,
        config.businessType,
        config.tagline,
        config.heroEyebrow,
        config.heroTitle,
        config.intro,
        config.aboutTitle,
        config.aboutText,
        config.philosophy,
        config.experienceText,
        config.logoImage,
        config.heroImage,
        config.aboutImage,
        config.currency,
        config.timezone,
        config.email,
        config.phone,
        config.whatsapp,
        config.address,
        config.city,
        config.mapsUrl,
        config.location.lat,
        config.location.lng,
        config.location.image,
        config.location.notes,
        config.location.privateParking ? 1 : 0,
        config.location.privateParkingSpaces,
        config.location.privateParkingNotes,
        config.instagram,
        config.facebook,
        config.tiktok,
        config.themePrimary,
        config.themeAccent,
        config.themeBackground,
        config.themeSurface,
        config.themeText,
        config.themeMuted,
        config.slotIntervalMinutes,
        config.autoConfirm ? 1 : 0,
        config.maxAdvanceDays,
        config.minNoticeHours,
        config.isDemo ? 1 : 0,
        now,
        now,
      );
    const businessId = Number(businessResult.lastInsertRowid);

    const insertHours = db.prepare(
      "INSERT INTO business_hours (business_id, day_of_week, is_closed, open_time, close_time) VALUES (?, ?, ?, ?, ?)",
    );
    for (const h of config.hours) {
      insertHours.run(businessId, h.dayOfWeek, h.isClosed ? 1 : 0, h.openTime, h.closeTime);
    }

    const insertClosed = db.prepare(
      "INSERT OR IGNORE INTO business_closed_dates (business_id, date, reason) VALUES (?, ?, ?)",
    );
    for (const closed of config.closedDates) {
      insertClosed.run(businessId, addDaysISO(today, closed.dayOffset), closed.reason);
    }

    db.prepare(
      "INSERT INTO users (business_id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, 'owner', ?)",
    ).run(businessId, config.admin.email.toLowerCase(), config.admin.name, hashPasswordSync(config.admin.password), now);

    const insertCategory = db.prepare(
      "INSERT INTO service_categories (business_id, name, slug, sort_order) VALUES (?, ?, ?, ?)",
    );
    const insertService = db.prepare(
      `INSERT INTO services (
        business_id, category_id, name, description, price_cents, duration_minutes, image_url,
        is_active, sort_order, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
    );

    const serviceKeyToRow = new Map<string, { id: number; durationMinutes: number; name: string; priceCents: number }>();
    const staffLinks: { staffKey: string; serviceId: number }[] = [];
    let serviceSort = 0;
    config.categories.forEach((category, categoryIndex) => {
      const categoryId = Number(
        insertCategory.run(businessId, category.name, category.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), categoryIndex).lastInsertRowid,
      );
      for (const service of category.services) {
        const serviceId = Number(
          insertService.run(
            businessId,
            categoryId,
            service.name,
            service.description,
            service.priceCents,
            service.durationMinutes,
            service.imageUrl,
            serviceSort,
            config.isDemo ? 1 : 0,
            now,
            now,
          ).lastInsertRowid,
        );
        serviceSort += 1;
        serviceKeyToRow.set(service.key, {
          id: serviceId,
          durationMinutes: service.durationMinutes,
          name: service.name,
          priceCents: service.priceCents,
        });
        for (const staffKey of service.staffKeys) staffLinks.push({ staffKey, serviceId });
      }
    });

    const insertStaff = db.prepare(
      `INSERT INTO staff (business_id, name, role, bio, image_url, is_active, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`,
    );
    const insertWorking = db.prepare(
      "INSERT INTO staff_working_hours (staff_id, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?)",
    );
    const insertBreak = db.prepare(
      "INSERT INTO staff_breaks (staff_id, day_of_week, start_time, end_time, label) VALUES (?, ?, ?, ?, ?)",
    );
    const insertTimeOff = db.prepare(
      "INSERT INTO staff_time_off (staff_id, date, start_time, end_time, reason) VALUES (?, ?, ?, ?, ?)",
    );

    const staffKeyToRow = new Map<
      string,
      { id: number; name: string; config: SeedStaff; timeOffDates: Set<string> }
    >();
    config.staff.forEach((member, index) => {
      const staffId = Number(
        insertStaff.run(businessId, member.name, member.role, member.bio, member.imageUrl, index, now, now).lastInsertRowid,
      );
      for (const wh of member.hours) {
        insertWorking.run(staffId, wh.dayOfWeek, wh.startTime, wh.endTime);
      }
      for (const brk of member.breaks) {
        insertBreak.run(staffId, brk.dayOfWeek, brk.startTime, brk.endTime, brk.label);
      }
      const timeOffDates = new Set<string>();
      for (const off of member.timeOff) {
        const offDate = addDaysISO(today, off.dayOffset);
        timeOffDates.add(offDate);
        insertTimeOff.run(staffId, offDate, off.startTime ?? null, off.endTime ?? null, off.reason);
      }
      staffKeyToRow.set(member.key, { id: staffId, name: member.name, config: member, timeOffDates });
    });

    const insertStaffLink = db.prepare("INSERT OR IGNORE INTO staff_services (staff_id, service_id) VALUES (?, ?)");
    for (const link of staffLinks) {
      const staffRow = staffKeyToRow.get(link.staffKey);
      if (staffRow) insertStaffLink.run(staffRow.id, link.serviceId);
    }

    const insertGallery = db.prepare(
      "INSERT INTO gallery_items (business_id, title, category, image_url, is_demo, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    );
    config.gallery.forEach((item, index) => {
      insertGallery.run(businessId, item.title, item.category, item.imageUrl, config.isDemo ? 1 : 0, index, now);
    });

    const insertTestimonial = db.prepare(
      `INSERT INTO testimonials (business_id, author_name, context, quote, rating, is_active, is_demo, sort_order)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
    );
    config.testimonials.forEach((item, index) => {
      insertTestimonial.run(
        businessId,
        item.authorName,
        item.context,
        item.quote,
        item.rating,
        config.isDemo ? 1 : 0,
        index,
      );
    });

    const insertParking = db.prepare(
      `INSERT INTO parking_locations (
        business_id, name, address, description, lat, lng, price_info, is_free,
        availability, restrictions, image_url, is_demo, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    config.location.parking.forEach((spot, index) => {
      insertParking.run(
        businessId,
        spot.name,
        spot.address,
        spot.description,
        spot.lat,
        spot.lng,
        spot.priceInfo,
        spot.isFree ? 1 : 0,
        spot.availability,
        spot.restrictions,
        spot.imageUrl ?? "",
        config.isDemo ? 1 : 0,
        index,
        now,
        now,
      );
    });

    const insertBooking = db.prepare(
      `INSERT INTO bookings (
        business_id, reference, manage_token, service_id, staff_id, service_name, staff_name,
        date, start_time, end_time, duration_minutes, price_cents,
        customer_name, customer_phone, customer_email, note, admin_note,
        status, source, is_demo, cancelled_at, cancelled_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?)`,
    );
    const findOverlap = db.prepare(
      `SELECT 1 AS found FROM bookings
       WHERE staff_id = ? AND date = ? AND status IN ('pending', 'confirmed', 'completed')
         AND start_time < ? AND end_time > ? LIMIT 1`,
    );
    const insertRequest = db.prepare(
      `INSERT INTO reschedule_requests (booking_id, requested_date, requested_time, requested_staff_id, message, status, created_at)
       VALUES (?, ?, ?, NULL, ?, 'open', ?)`,
    );

    let bookings = 0;
    let requests = 0;
    for (const appt of config.appointments) {
      const service = serviceKeyToRow.get(appt.serviceKey);
      const staff = staffKeyToRow.get(appt.staffKey);
      if (!service || !staff) continue;
      const fits = (iso: string) =>
        !staff.timeOffDates.has(iso) &&
        staffCanWorkSlot(staff.config, config.hours, iso, appt.startTime, service.durationMinutes);

      let date = resolveSeedDate(today, appt.dayOffset, fits);
      const startMin = timeToMinutes(appt.startTime);
      const endTime = minutesToTime(startMin + service.durationMinutes);
      // Avoid clashes between seeded rows that resolved onto the same day.
      for (let guard = 0; guard < 10; guard += 1) {
        const conflict = findOverlap.get(staff.id, date, endTime, appt.startTime);
        if (!conflict) break;
        date = resolveSeedDate(addDaysISO(date, 1), 1, fits);
      }
      const cancelledAt = appt.status === "cancelled" ? now : null;
      const bookingId = Number(
        insertBooking.run(
          businessId,
          uniqueReference(db, config.referencePrefix),
          randomToken(24),
          service.id,
          staff.id,
          service.name,
          staff.name,
          date,
          appt.startTime,
          endTime,
          service.durationMinutes,
          service.priceCents,
          appt.customerName,
          appt.customerPhone,
          appt.customerEmail,
          appt.note ?? "",
          appt.status,
          "demo",
          config.isDemo ? 1 : 0,
          cancelledAt,
          appt.status === "cancelled" ? "customer" : null,
          now,
          now,
        ).lastInsertRowid,
      );
      bookings += 1;

      if (appt.rescheduleRequest && appt.status !== "cancelled") {
        const requestDate = resolveSeedDate(today, appt.rescheduleRequest.dayOffset, (iso) =>
          staffCanWorkSlot(staff.config, config.hours, iso, appt.rescheduleRequest!.time, service.durationMinutes),
        );
        insertRequest.run(bookingId, requestDate, appt.rescheduleRequest.time, appt.rescheduleRequest.message, now);
        requests += 1;
      }
    }

    db.exec("COMMIT");
    return {
      id: businessId,
      services: serviceKeyToRow.size,
      staff: staffKeyToRow.size,
      bookings,
      requests,
    };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function seedDatabase(
  db: DatabaseSync,
  configs: SeedBusinessConfig[] = SEED_BUSINESSES,
  options: { now?: Date } = {},
): SeedSummary {
  const existing = db.prepare("SELECT COUNT(*) AS count FROM businesses").get() as { count: number };
  if (existing.count > 0) {
    return { businesses: [] };
  }
  const summary: SeedSummary = { businesses: [] };
  for (const config of configs) {
    const created = createBusinessFromConfig(db, config, options);
    summary.businesses.push({
      slug: config.slug,
      id: created.id,
      services: created.services,
      staff: created.staff,
      bookings: created.bookings,
    });
  }
  return summary;
}

/**
 * Upgrades databases seeded before the Location & Parking tables existed:
 * demo businesses that match a seed config get their seed coordinates, notes and
 * parking rows. Real (non-demo) businesses and owner-edited fields are never touched.
 */
export function backfillSeedLocations(db: DatabaseSync): void {
  const now = new Date().toISOString();
  const findBusiness = db.prepare("SELECT id, is_demo, location_lat FROM businesses WHERE slug = ?");
  const updateLocation = db.prepare(
    `UPDATE businesses SET
       location_lat = ?, location_lng = ?, location_image = ?, location_notes = ?,
       private_parking = ?, private_parking_spaces = ?, private_parking_notes = ?, updated_at = ?
     WHERE id = ?`,
  );
  const countParking = db.prepare("SELECT COUNT(*) AS count FROM parking_locations WHERE business_id = ?");
  const insertParking = db.prepare(
    `INSERT INTO parking_locations (
      business_id, name, address, description, lat, lng, price_info, is_free,
      availability, restrictions, image_url, is_demo, sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  db.exec("BEGIN IMMEDIATE");
  try {
    for (const config of SEED_BUSINESSES) {
      if (!config.isDemo) continue;
      const row = findBusiness.get(config.slug) as { id: number; is_demo: number; location_lat: number | null } | undefined;
      if (!row || row.is_demo !== 1) continue;
      if (row.location_lat === null) {
        updateLocation.run(
          config.location.lat,
          config.location.lng,
          config.location.image,
          config.location.notes,
          config.location.privateParking ? 1 : 0,
          config.location.privateParkingSpaces,
          config.location.privateParkingNotes,
          now,
          row.id,
        );
      }
      const existingParking = countParking.get(row.id) as { count: number };
      if (existingParking.count === 0) {
        config.location.parking.forEach((spot, index) => {
          insertParking.run(
            row.id,
            spot.name,
            spot.address,
            spot.description,
            spot.lat,
            spot.lng,
            spot.priceInfo,
            spot.isFree ? 1 : 0,
            spot.availability,
            spot.restrictions,
            spot.imageUrl ?? "",
            1,
            index,
            now,
            now,
          );
        });
      }
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
