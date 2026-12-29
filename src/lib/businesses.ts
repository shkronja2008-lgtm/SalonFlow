import { getDb } from "./db.ts";
import {
  mapBusiness,
  mapBusinessHours,
  mapCategory,
  mapClosedDate,
  mapGalleryItem,
  mapParkingLocation,
  mapService,
  mapStaff,
  mapStaffBreak,
  mapStaffTimeOff,
  mapTestimonial,
  mapWorkingHour,
} from "./mappers.ts";
import type {
  Business,
  BusinessHours,
  Category,
  ClosedDate,
  GalleryItem,
  ParkingLocation,
  Service,
  Staff,
  Testimonial,
} from "./types.ts";

type Row = Record<string, unknown>;

const dayOrder = (day: number) => (day === 0 ? 7 : day);

export function listBusinesses(): Business[] {
  const rows = getDb().prepare("SELECT * FROM businesses ORDER BY id").all() as Row[];
  return rows.map(mapBusiness);
}

export function getBusinessBySlug(slug: string): Business | null {
  const row = getDb().prepare("SELECT * FROM businesses WHERE slug = ?").get(slug) as Row | undefined;
  return row ? mapBusiness(row) : null;
}

export function getBusinessById(id: number): Business | null {
  const row = getDb().prepare("SELECT * FROM businesses WHERE id = ?").get(id) as Row | undefined;
  return row ? mapBusiness(row) : null;
}

export function getBusinessHours(businessId: number): BusinessHours[] {
  const rows = getDb()
    .prepare("SELECT * FROM business_hours WHERE business_id = ?")
    .all(businessId) as Row[];
  return rows.map(mapBusinessHours).sort((a, b) => dayOrder(a.dayOfWeek) - dayOrder(b.dayOfWeek));
}

export function getClosedDates(businessId: number): ClosedDate[] {
  const rows = getDb()
    .prepare("SELECT * FROM business_closed_dates WHERE business_id = ? ORDER BY date")
    .all(businessId) as Row[];
  return rows.map(mapClosedDate);
}

export function getCategories(businessId: number): Category[] {
  const rows = getDb()
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM services s WHERE s.category_id = c.id AND s.business_id = c.business_id) AS service_count
       FROM service_categories c
       WHERE c.business_id = ?
       ORDER BY c.sort_order, c.id`,
    )
    .all(businessId) as Row[];
  return rows.map(mapCategory);
}

export function getServices(businessId: number, options: { activeOnly?: boolean } = {}): Service[] {
  const filter = options.activeOnly ? "AND s.is_active = 1" : "";
  const rows = getDb()
    .prepare(
      `SELECT s.*, c.name AS category_name, c.slug AS category_slug
       FROM services s
       JOIN service_categories c ON c.id = s.category_id AND c.business_id = s.business_id
       WHERE s.business_id = ? ${filter}
       ORDER BY c.sort_order, c.id, s.sort_order, s.id`,
    )
    .all(businessId) as Row[];
  return rows.map(mapService);
}

export function getServiceById(businessId: number, serviceId: number): Service | null {
  const row = getDb()
    .prepare(
      `SELECT s.*, c.name AS category_name, c.slug AS category_slug
       FROM services s
       JOIN service_categories c ON c.id = s.category_id AND c.business_id = s.business_id
       WHERE s.business_id = ? AND s.id = ?`,
    )
    .get(businessId, serviceId) as Row | undefined;
  return row ? mapService(row) : null;
}

export function getStaff(businessId: number, options: { activeOnly?: boolean } = {}): Staff[] {
  const db = getDb();
  const filter = options.activeOnly ? "AND is_active = 1" : "";
  const staffRows = db
    .prepare(`SELECT * FROM staff WHERE business_id = ? ${filter} ORDER BY sort_order, id`)
    .all(businessId) as Row[];
  if (staffRows.length === 0) return [];
  const staff = staffRows.map(mapStaff);
  const byId = new Map(staff.map((member) => [member.id, member]));

  const serviceLinks = db
    .prepare(
      `SELECT ss.staff_id, ss.service_id
       FROM staff_services ss
       JOIN staff s ON s.id = ss.staff_id AND s.business_id = ?
       ORDER BY ss.service_id`,
    )
    .all(businessId) as Row[];
  for (const link of serviceLinks) {
    byId.get(Number(link.staff_id))?.serviceIds.push(Number(link.service_id));
  }

  const workingRows = db
    .prepare(
      `SELECT wh.* FROM staff_working_hours wh
       JOIN staff s ON s.id = wh.staff_id AND s.business_id = ?
       ORDER BY wh.day_of_week, wh.start_time`,
    )
    .all(businessId) as Row[];
  for (const row of workingRows) {
    const parsed = mapWorkingHour(row);
    byId.get(Number(row.staff_id))?.hours.push(parsed);
  }
  for (const member of staff) {
    member.hours.sort((a, b) => dayOrder(a.dayOfWeek) - dayOrder(b.dayOfWeek));
  }

  const breakRows = db
    .prepare(
      `SELECT b.* FROM staff_breaks b
       JOIN staff s ON s.id = b.staff_id AND s.business_id = ?
       ORDER BY b.day_of_week, b.start_time`,
    )
    .all(businessId) as Row[];
  for (const row of breakRows) {
    const parsed = mapStaffBreak(row);
    byId.get(Number(row.staff_id))?.breaks.push(parsed);
  }

  const timeOffRows = db
    .prepare(
      `SELECT t.* FROM staff_time_off t
       JOIN staff s ON s.id = t.staff_id AND s.business_id = ?
       ORDER BY t.date, t.start_time`,
    )
    .all(businessId) as Row[];
  for (const row of timeOffRows) {
    const parsed = mapStaffTimeOff(row);
    byId.get(Number(row.staff_id))?.timeOff.push(parsed);
  }

  return staff;
}

export function getStaffForService(businessId: number, serviceId: number): Staff[] {
  return getStaff(businessId, { activeOnly: true }).filter((member) => member.serviceIds.includes(serviceId));
}

export function getGalleryItems(businessId: number): GalleryItem[] {
  const rows = getDb()
    .prepare("SELECT * FROM gallery_items WHERE business_id = ? ORDER BY sort_order, id")
    .all(businessId) as Row[];
  return rows.map(mapGalleryItem);
}

export function getTestimonials(businessId: number, options: { activeOnly?: boolean } = {}): Testimonial[] {
  const filter = options.activeOnly ? "AND is_active = 1" : "";
  const rows = getDb()
    .prepare(`SELECT * FROM testimonials WHERE business_id = ? ${filter} ORDER BY sort_order, id`)
    .all(businessId) as Row[];
  return rows.map(mapTestimonial);
}

export function getParkingLocations(businessId: number): ParkingLocation[] {
  const rows = getDb()
    .prepare("SELECT * FROM parking_locations WHERE business_id = ? ORDER BY sort_order, id")
    .all(businessId) as Row[];
  return rows.map(mapParkingLocation);
}

export function getParkingLocationById(businessId: number, parkingId: number): ParkingLocation | null {
  const row = getDb()
    .prepare("SELECT * FROM parking_locations WHERE id = ? AND business_id = ?")
    .get(parkingId, businessId) as Row | undefined;
  return row ? mapParkingLocation(row) : null;
}
