import type {
  AdminUser,
  Booking,
  BookingSource,
  BookingStatus,
  Business,
  BusinessHours,
  Category,
  ClosedDate,
  GalleryItem,
  ParkingLocation,
  RescheduleRequest,
  Service,
  Staff,
  StaffBreak,
  StaffTimeOff,
  Testimonial,
  WorkingHour,
} from "./types.ts";

type Row = Record<string, unknown>;

const str = (value: unknown, fallback = ""): string => (value == null ? fallback : String(value));
const num = (value: unknown, fallback = 0): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const bool = (value: unknown): boolean => num(value) === 1;
const nullableNum = (value: unknown): number | null => (value == null ? null : Number(value));
const nullableStr = (value: unknown): string | null => (value == null ? null : String(value));

export function mapBusiness(row: Row): Business {
  return {
    id: num(row.id),
    slug: str(row.slug),
    name: str(row.name),
    businessType: str(row.business_type),
    tagline: str(row.tagline),
    heroEyebrow: str(row.hero_eyebrow),
    heroTitle: str(row.hero_title),
    intro: str(row.intro),
    aboutTitle: str(row.about_title),
    aboutText: str(row.about_text),
    philosophy: str(row.philosophy),
    experienceText: str(row.experience_text),
    logoImage: str(row.logo_image),
    heroImage: str(row.hero_image),
    aboutImage: str(row.about_image),
    currency: str(row.currency, "EUR"),
    timezone: str(row.timezone, "Europe/Belgrade"),
    email: str(row.email),
    phone: str(row.phone),
    whatsapp: str(row.whatsapp),
    address: str(row.address),
    city: str(row.city),
    mapsUrl: str(row.maps_url),
    locationLat: row.location_lat == null ? null : num(row.location_lat),
    locationLng: row.location_lng == null ? null : num(row.location_lng),
    locationImage: str(row.location_image),
    locationNotes: str(row.location_notes),
    privateParking: bool(row.private_parking),
    privateParkingSpaces: nullableNum(row.private_parking_spaces),
    privateParkingNotes: str(row.private_parking_notes),
    instagram: str(row.instagram),
    facebook: str(row.facebook),
    tiktok: str(row.tiktok),
    themePrimary: str(row.theme_primary, "#5b4636"),
    themeAccent: str(row.theme_accent, "#c8a27a"),
    themeBackground: str(row.theme_background, "#f6f1ea"),
    themeSurface: str(row.theme_surface, "#fffdfa"),
    themeText: str(row.theme_text, "#2c2926"),
    themeMuted: str(row.theme_muted, "#766d65"),
    slotIntervalMinutes: num(row.slot_interval_minutes, 30),
    autoConfirm: bool(row.auto_confirm),
    maxAdvanceDays: num(row.max_advance_days, 45),
    minNoticeHours: num(row.min_notice_hours, 2),
    isDemo: bool(row.is_demo),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

export function mapBusinessHours(row: Row): BusinessHours {
  return {
    id: num(row.id),
    dayOfWeek: num(row.day_of_week),
    isClosed: bool(row.is_closed),
    openTime: str(row.open_time, "09:00"),
    closeTime: str(row.close_time, "19:00"),
  };
}

export function mapClosedDate(row: Row): ClosedDate {
  return { id: num(row.id), date: str(row.date), reason: str(row.reason) };
}

export function mapCategory(row: Row): Category {
  return {
    id: num(row.id),
    businessId: num(row.business_id),
    name: str(row.name),
    slug: str(row.slug),
    sortOrder: num(row.sort_order),
    serviceCount: row.service_count == null ? undefined : num(row.service_count),
  };
}

export function mapService(row: Row): Service {
  return {
    id: num(row.id),
    businessId: num(row.business_id),
    categoryId: num(row.category_id),
    categoryName: str(row.category_name),
    categorySlug: str(row.category_slug),
    name: str(row.name),
    description: str(row.description),
    priceCents: num(row.price_cents),
    durationMinutes: num(row.duration_minutes),
    imageUrl: str(row.image_url),
    isActive: bool(row.is_active),
    sortOrder: num(row.sort_order),
    isDemo: bool(row.is_demo),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

export function mapStaff(row: Row): Staff {
  return {
    id: num(row.id),
    businessId: num(row.business_id),
    name: str(row.name),
    role: str(row.role),
    bio: str(row.bio),
    imageUrl: str(row.image_url),
    isActive: bool(row.is_active),
    sortOrder: num(row.sort_order),
    serviceIds: [],
    hours: [],
    breaks: [],
    timeOff: [],
  };
}

export function mapWorkingHour(row: Row): WorkingHour {
  return {
    dayOfWeek: num(row.day_of_week),
    startTime: str(row.start_time),
    endTime: str(row.end_time),
  };
}

export function mapStaffBreak(row: Row): StaffBreak {
  return {
    id: num(row.id),
    dayOfWeek: num(row.day_of_week),
    startTime: str(row.start_time),
    endTime: str(row.end_time),
    label: str(row.label),
  };
}

export function mapStaffTimeOff(row: Row): StaffTimeOff {
  return {
    id: num(row.id),
    date: str(row.date),
    startTime: nullableStr(row.start_time),
    endTime: nullableStr(row.end_time),
    reason: str(row.reason),
  };
}

export function mapGalleryItem(row: Row): GalleryItem {
  return {
    id: num(row.id),
    businessId: num(row.business_id),
    title: str(row.title),
    category: str(row.category),
    imageUrl: str(row.image_url),
    isDemo: bool(row.is_demo),
    sortOrder: num(row.sort_order),
    createdAt: str(row.created_at),
  };
}

export function mapTestimonial(row: Row): Testimonial {
  return {
    id: num(row.id),
    businessId: num(row.business_id),
    authorName: str(row.author_name),
    context: str(row.context),
    quote: str(row.quote),
    rating: num(row.rating, 5),
    isActive: bool(row.is_active),
    isDemo: bool(row.is_demo),
    sortOrder: num(row.sort_order),
  };
}

export function mapParkingLocation(row: Row): ParkingLocation {
  return {
    id: num(row.id),
    businessId: num(row.business_id),
    name: str(row.name),
    address: str(row.address),
    description: str(row.description),
    lat: num(row.lat),
    lng: num(row.lng),
    priceInfo: str(row.price_info),
    isFree: bool(row.is_free),
    availability: str(row.availability),
    restrictions: str(row.restrictions),
    imageUrl: str(row.image_url),
    isDemo: bool(row.is_demo),
    sortOrder: num(row.sort_order),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

export function mapRescheduleRequest(row: Row): RescheduleRequest {
  return {
    id: num(row.id),
    bookingId: num(row.booking_id),
    requestedDate: str(row.requested_date),
    requestedTime: str(row.requested_time),
    requestedStaffId: nullableNum(row.requested_staff_id),
    requestedStaffName: nullableStr(row.requested_staff_name),
    message: str(row.message),
    status: str(row.status, "open") as RescheduleRequest["status"],
    createdAt: str(row.created_at),
    resolvedAt: nullableStr(row.resolved_at),
  };
}

export function mapBooking(row: Row): Booking {
  return {
    id: num(row.id),
    businessId: num(row.business_id),
    reference: str(row.reference),
    manageToken: row.manage_token == null ? undefined : str(row.manage_token),
    serviceId: nullableNum(row.service_id),
    staffId: nullableNum(row.staff_id),
    serviceName: str(row.service_name),
    staffName: str(row.staff_name),
    date: str(row.date),
    startTime: str(row.start_time),
    endTime: str(row.end_time),
    durationMinutes: num(row.duration_minutes),
    priceCents: num(row.price_cents),
    customerName: str(row.customer_name),
    customerPhone: str(row.customer_phone),
    customerEmail: str(row.customer_email),
    note: str(row.note),
    adminNote: str(row.admin_note),
    status: str(row.status, "pending") as BookingStatus,
    source: str(row.source, "online") as BookingSource,
    isDemo: bool(row.is_demo),
    cancelledAt: nullableStr(row.cancelled_at),
    cancelledBy: nullableStr(row.cancelled_by),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

export function mapAdminUser(row: Row): AdminUser {
  return {
    id: num(row.id),
    businessId: num(row.business_id),
    email: str(row.email),
    name: str(row.name),
    role: str(row.role, "owner"),
  };
}
