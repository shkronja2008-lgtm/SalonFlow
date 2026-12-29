export type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled";
export type BookingSource = "online" | "admin" | "demo";

export interface Business {
  id: number;
  slug: string;
  name: string;
  businessType: string;
  tagline: string;
  heroEyebrow: string;
  heroTitle: string;
  intro: string;
  aboutTitle: string;
  aboutText: string;
  philosophy: string;
  experienceText: string;
  logoImage: string;
  heroImage: string;
  aboutImage: string;
  currency: string;
  timezone: string;
  email: string;
  phone: string;
  whatsapp: string;
  address: string;
  city: string;
  mapsUrl: string;
  locationLat: number | null;
  locationLng: number | null;
  locationImage: string;
  locationNotes: string;
  privateParking: boolean;
  privateParkingSpaces: number | null;
  privateParkingNotes: string;
  instagram: string;
  facebook: string;
  tiktok: string;
  themePrimary: string;
  themeAccent: string;
  themeBackground: string;
  themeSurface: string;
  themeText: string;
  themeMuted: string;
  slotIntervalMinutes: number;
  autoConfirm: boolean;
  maxAdvanceDays: number;
  minNoticeHours: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessHours {
  id?: number;
  dayOfWeek: number;
  isClosed: boolean;
  openTime: string;
  closeTime: string;
}

export interface ClosedDate {
  id: number;
  date: string;
  reason: string;
}

export interface Category {
  id: number;
  businessId: number;
  name: string;
  slug: string;
  sortOrder: number;
  serviceCount?: number;
}

export interface Service {
  id: number;
  businessId: number;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkingHour {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface StaffBreak {
  id?: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  label: string;
}

export interface StaffTimeOff {
  id?: number;
  date: string;
  startTime: string | null;
  endTime: string | null;
  reason: string;
}

export interface Staff {
  id: number;
  businessId: number;
  name: string;
  role: string;
  bio: string;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  serviceIds: number[];
  hours: WorkingHour[];
  breaks: StaffBreak[];
  timeOff: StaffTimeOff[];
}

export interface GalleryItem {
  id: number;
  businessId: number;
  title: string;
  category: string;
  imageUrl: string;
  isDemo: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface Testimonial {
  id: number;
  businessId: number;
  authorName: string;
  context: string;
  quote: string;
  rating: number;
  isActive: boolean;
  isDemo: boolean;
  sortOrder: number;
}

export interface ParkingLocation {
  id: number;
  businessId: number;
  name: string;
  address: string;
  description: string;
  lat: number;
  lng: number;
  priceInfo: string;
  isFree: boolean;
  availability: string;
  restrictions: string;
  imageUrl: string;
  isDemo: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface RescheduleRequest {
  id: number;
  bookingId: number;
  requestedDate: string;
  requestedTime: string;
  requestedStaffId: number | null;
  requestedStaffName: string | null;
  message: string;
  status: "open" | "applied" | "declined" | "withdrawn";
  createdAt: string;
  resolvedAt: string | null;
}

export interface Booking {
  id: number;
  businessId: number;
  reference: string;
  manageToken?: string;
  serviceId: number | null;
  staffId: number | null;
  serviceName: string;
  staffName: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  priceCents: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  note: string;
  adminNote: string;
  status: BookingStatus;
  source: BookingSource;
  isDemo: boolean;
  cancelledAt: string | null;
  cancelledBy: string | null;
  createdAt: string;
  updatedAt: string;
  requests?: RescheduleRequest[];
}

export interface AdminUser {
  id: number;
  businessId: number;
  email: string;
  name: string;
  role: string;
}

export interface AdminSession {
  user: AdminUser;
  business: Business;
}

export interface AvailabilitySlot {
  time: string;
  endTime: string;
  staffIds: number[];
}

export interface AvailabilityResult {
  date: string;
  slots: AvailabilitySlot[];
  reason?: string;
}

export interface PublicBookingResult {
  booking: Booking;
  manageToken: string;
}

export const GALLERY_CATEGORIES = [
  "Nails",
  "Haircuts",
  "Hair Coloring",
  "Styling",
  "Treatments",
] as const;

export const GALLERY_CATEGORY_LABELS: Record<string, string> = {
  Nails: "Nails",
  Haircuts: "Haircuts",
  "Hair Coloring": "Hair Coloring",
  Styling: "Styling",
  Treatments: "Treatments",
  Facials: "Facials",
  Massage: "Massage",
  Makeup: "Makeup",
};

export const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};
