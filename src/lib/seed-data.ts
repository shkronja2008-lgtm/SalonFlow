import type { BookingStatus, BusinessHours, StaffBreak, WorkingHour } from "./types.ts";

export interface SeedService {
  key: string;
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
  imageUrl: string;
  staffKeys: string[];
}

export interface SeedCategory {
  name: string;
  services: SeedService[];
}

export interface SeedStaff {
  key: string;
  name: string;
  role: string;
  bio: string;
  imageUrl: string;
  hours: WorkingHour[];
  breaks: StaffBreak[];
  timeOff: { dayOffset: number; startTime?: string; endTime?: string; reason: string }[];
}

export interface SeedGalleryItem {
  title: string;
  category: string;
  imageUrl: string;
}

export interface SeedTestimonial {
  authorName: string;
  context: string;
  quote: string;
  rating: number;
}

export interface SeedAppointment {
  dayOffset: number;
  startTime: string;
  serviceKey: string;
  staffKey: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  status: BookingStatus;
  note?: string;
  rescheduleRequest?: { dayOffset: number; time: string; message: string };
}

export interface SeedParkingLocation {
  name: string;
  address: string;
  description: string;
  lat: number;
  lng: number;
  priceInfo: string;
  isFree: boolean;
  availability: string;
  restrictions: string;
  imageUrl?: string;
}

export interface SeedLocation {
  lat: number;
  lng: number;
  image: string;
  notes: string;
  privateParking: boolean;
  privateParkingSpaces: number | null;
  privateParkingNotes: string;
  parking: SeedParkingLocation[];
}

export interface SeedBusinessConfig {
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
  referencePrefix: string;
  admin: { name: string; email: string; password: string };
  location: SeedLocation;
  hours: BusinessHours[];
  closedDates: { dayOffset: number; reason: string }[];
  categories: SeedCategory[];
  staff: SeedStaff[];
  gallery: SeedGalleryItem[];
  testimonials: SeedTestimonial[];
  appointments: SeedAppointment[];
}

const week = (value: number) => value;

const STUDIO_HOURS: BusinessHours[] = [
  { dayOfWeek: week(1), isClosed: false, openTime: "09:00", closeTime: "19:00" },
  { dayOfWeek: week(2), isClosed: false, openTime: "09:00", closeTime: "19:00" },
  { dayOfWeek: week(3), isClosed: false, openTime: "09:00", closeTime: "19:00" },
  { dayOfWeek: week(4), isClosed: false, openTime: "09:00", closeTime: "19:00" },
  { dayOfWeek: week(5), isClosed: false, openTime: "09:00", closeTime: "19:00" },
  { dayOfWeek: week(6), isClosed: false, openTime: "09:00", closeTime: "17:00" },
  { dayOfWeek: week(0), isClosed: false, openTime: "10:00", closeTime: "15:00" },
];

const LUMIERE_HOURS: BusinessHours[] = [
  { dayOfWeek: week(1), isClosed: false, openTime: "10:00", closeTime: "19:00" },
  { dayOfWeek: week(2), isClosed: false, openTime: "10:00", closeTime: "19:00" },
  { dayOfWeek: week(3), isClosed: false, openTime: "10:00", closeTime: "19:00" },
  { dayOfWeek: week(4), isClosed: false, openTime: "10:00", closeTime: "19:00" },
  { dayOfWeek: week(5), isClosed: false, openTime: "10:00", closeTime: "19:00" },
  { dayOfWeek: week(6), isClosed: false, openTime: "10:00", closeTime: "16:00" },
  { dayOfWeek: week(0), isClosed: true, openTime: "10:00", closeTime: "16:00" },
];

const hours = (days: number[], startTime: string, endTime: string): WorkingHour[] =>
  days.map((dayOfWeek) => ({ dayOfWeek, startTime, endTime }));

const studioBelle: SeedBusinessConfig = {
  slug: "studio-belle",
  name: "Studio Belle",
  businessType: "Nail & Hair Studio",
  tagline: "Nail & Hair Studio · Prishtina",
  heroEyebrow: "Nail & Hair Studio · Prishtina",
  heroTitle: "Thoughtful beauty, crafted around you.",
  intro:
    "Studio Belle is a calm, light-filled nail and hair studio in the heart of Prishtina. We take the time to listen first, then create nails and hair that feel effortlessly like you — never rushed, always personal.",
  aboutTitle: "A small studio with a big obsession for detail.",
  aboutText:
    "Studio Belle opened with a simple idea: that a salon visit should feel like a pause, not a production line. Our team of nail artists and hair stylists works by appointment, so every guest gets our full attention from the moment they walk in.\n\nFrom a fresh, low-maintenance manicure to a full balayage transformation, we focus on healthy nails, healthy hair and results that still look beautiful weeks later.",
  philosophy:
    "We believe in listening before recommending, in using products we trust, and in beauty that enhances what you already have. No trends pushed for the sake of it — only what suits your lifestyle, your hair and your hands.",
  experienceText:
    "Our specialists bring years of hands-on training in gel nails, precision cutting and modern colour work. We keep our skills current with continued education and treat every appointment as a chance to do our best work.",
  logoImage: "",
  heroImage: "/images/hero-studio-belle.webp",
  aboutImage: "/images/about-studio-belle.webp",
  currency: "EUR",
  timezone: "Europe/Belgrade",
  email: "hello@studiobelle.demo",
  phone: "+383 49 100 200",
  whatsapp: "+383 49 100 200",
  address: "Rr. Garibaldi 24",
  city: "Prishtina, Kosovo",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Garibaldi+Prishtina+Kosovo",
  instagram: "https://instagram.com/",
  facebook: "https://facebook.com/",
  tiktok: "",
  themePrimary: "#5b4636",
  themeAccent: "#c39a6b",
  themeBackground: "#f5f0e8",
  themeSurface: "#fffdf9",
  themeText: "#2b2825",
  themeMuted: "#756c63",
  slotIntervalMinutes: 30,
  autoConfirm: false,
  maxAdvanceDays: 45,
  minNoticeHours: 2,
  isDemo: true,
  referencePrefix: "SB",
  admin: {
    name: "Arta Krasniqi",
    email: process.env.SEED_STUDIO_BELLE_EMAIL || "owner@studiobelle.demo",
    password: process.env.SEED_STUDIO_BELLE_PASSWORD || "StudioBelle2026!",
  },
  // Coordinates are the OpenStreetMap geocode of Rr. Garibaldi, Prishtina; the
  // parking spots below are real facilities mapped in OpenStreetMap near it.
  location: {
    lat: 42.6594417,
    lng: 21.1591727,
    image: "/images/location-studio-belle.webp",
    notes:
      "You will find us on the ground floor of Rr. Garibaldi 24 — look for the large studio window and the warm wall lights. The entrance is step-free.",
    privateParking: false,
    privateParkingSpaces: null,
    privateParkingNotes: "",
    parking: [
      {
        name: "Garibaldi street parking",
        address: "Rr. Garibaldi, in front of the studio",
        description: "Marked street-side bays on Rr. Garibaldi, a few steps from the studio door.",
        lat: 42.6594771,
        lng: 21.1593844,
        priceInfo: "Paid · on-street bays",
        isFree: false,
        availability: "Street-side bays along Rr. Garibaldi",
        restrictions: "Public parking — check the posted signs and payment point on arrival.",
      },
      {
        name: "038 Parking Center",
        address: "Prishtina city centre (underground garage)",
        description: "Large underground public garage with 705 spaces, a short walk from the studio.",
        lat: 42.6565413,
        lng: 21.1605923,
        priceInfo: "Paid · underground garage",
        isFree: false,
        availability: "Underground garage · 705 spaces",
        restrictions: "Public garage — take a ticket at the barrier and pay before exiting.",
      },
      {
        name: "Parking Bleri",
        address: "Rr. Garibaldi area, Prishtinë",
        description: "Surface car park within a five-minute walk of the studio.",
        lat: 42.6567927,
        lng: 21.1579384,
        priceInfo: "Paid · surface car park",
        isFree: false,
        availability: "Surface car park · public access",
        restrictions: "Public parking — observe posted signage.",
      },
      {
        name: "City centre surface parking",
        address: "Prishtina city centre, west of Rr. Garibaldi",
        description: "Low-cost city surface parking about six minutes on foot from the studio.",
        lat: 42.6613495,
        lng: 21.1553216,
        priceInfo: "Paid · from €0.50",
        isFree: false,
        availability: "Surface car park · public access",
        restrictions: "Public parking — pay at the attendant or the machine.",
      },
    ],
  },
  hours: STUDIO_HOURS,
  closedDates: [{ dayOffset: 21, reason: "Team training day" }],
  categories: [
    {
      name: "Nails",
      services: [
        {
          key: "classic-manicure",
          name: "Classic Manicure",
          description:
            "A meticulous dry-and-water manicure with cuticle care, shaping and a polished natural finish.",
          priceCents: 2200,
          durationMinutes: 45,
          imageUrl: "/images/service-classic-manicure.webp",
          staffKeys: ["arta"],
        },
        {
          key: "gel-manicure",
          name: "Gel Manicure",
          description:
            "Long-lasting gel colour with full prep and cuticle care. Chip-resistant, glossy and ready for anything.",
          priceCents: 3200,
          durationMinutes: 60,
          imageUrl: "/images/service-gel-manicure.webp",
          staffKeys: ["arta"],
        },
        {
          key: "nail-art",
          name: "Nail Art & Design",
          description:
            "A fully personal set: builder gel, chrome, French, hand-painted details or a mix of your favourite ideas.",
          priceCents: 4500,
          durationMinutes: 90,
          imageUrl: "/images/service-nail-art.webp",
          staffKeys: ["arta"],
        },
        {
          key: "gel-extensions",
          name: "Builder Gel Extensions",
          description:
            "Lightweight, sculpted extensions built for everyday wear, with a shape and length chosen together.",
          priceCents: 5500,
          durationMinutes: 105,
          imageUrl: "/images/service-gel-extensions.webp",
          staffKeys: ["arta"],
        },
      ],
    },
    {
      name: "Hair",
      services: [
        {
          key: "precision-haircut",
          name: "Precision Haircut & Finish",
          description:
            "A consultation-led cut shaped to your hair texture and routine, finished with a soft, wearable blow-dry.",
          priceCents: 3500,
          durationMinutes: 60,
          imageUrl: "/images/service-precision-haircut.webp",
          staffKeys: ["elira", "blerina"],
        },
        {
          key: "balayage",
          name: "Balayage & Gloss",
          description:
            "Hand-painted, lived-in colour with a custom toner gloss for dimension that grows out beautifully.",
          priceCents: 12000,
          durationMinutes: 180,
          imageUrl: "/images/service-balayage.webp",
          staffKeys: ["elira"],
        },
        {
          key: "root-colour",
          name: "Root Colour & Blow-dry",
          description:
            "Seamless root coverage or a full colour refresh, finished with a bouncy, salon-fresh blow-dry.",
          priceCents: 6500,
          durationMinutes: 120,
          imageUrl: "/images/service-root-colour.webp",
          staffKeys: ["elira", "blerina"],
        },
        {
          key: "event-styling",
          name: "Event Styling",
          description:
            "Soft waves, a polished updo or a sleek finish for weddings, dinners and every occasion in between.",
          priceCents: 4500,
          durationMinutes: 60,
          imageUrl: "/images/service-event-styling.webp",
          staffKeys: ["elira", "blerina"],
        },
        {
          key: "hair-ritual",
          name: "Deep Repair Hair Ritual",
          description:
            "A restoring salon treatment with a relaxing scalp massage, tailored to dry, coloured or stressed hair.",
          priceCents: 5000,
          durationMinutes: 45,
          imageUrl: "/images/service-hair-ritual.webp",
          staffKeys: ["blerina"],
        },
      ],
    },
  ],
  staff: [
    {
      key: "arta",
      name: "Arta Krasniqi",
      role: "Nail Artist & Founder",
      bio: "Arta founded Studio Belle around a love of clean, detailed nail work. She specialises in gel manicures, builder gel and subtle, wearable nail art.",
      imageUrl: "/images/staff-arta.webp",
      hours: [
        ...hours([1, 2, 3, 4, 5], "09:00", "17:00"),
        ...hours([6], "09:00", "15:00"),
      ],
      breaks: [
        { dayOfWeek: 1, startTime: "13:00", endTime: "13:30", label: "Lunch" },
        { dayOfWeek: 2, startTime: "13:00", endTime: "13:30", label: "Lunch" },
        { dayOfWeek: 3, startTime: "13:00", endTime: "13:30", label: "Lunch" },
        { dayOfWeek: 4, startTime: "13:00", endTime: "13:30", label: "Lunch" },
        { dayOfWeek: 5, startTime: "13:00", endTime: "13:30", label: "Lunch" },
        { dayOfWeek: 6, startTime: "12:00", endTime: "12:30", label: "Break" },
      ],
      timeOff: [{ dayOffset: 13, reason: "Personal day" }],
    },
    {
      key: "elira",
      name: "Elira Berisha",
      role: "Senior Hair Stylist & Colourist",
      bio: "Elira is our colour specialist, known for dimensional balayage, rich glosses and cuts that work with natural texture. She loves a proper before-and-after.",
      imageUrl: "/images/staff-elira.webp",
      hours: hours([2, 3, 4, 5, 6], "10:00", "18:00"),
      breaks: [2, 3, 4, 5, 6].map((dayOfWeek) => ({
        dayOfWeek,
        startTime: "14:00",
        endTime: "14:30",
        label: "Lunch",
      })),
      timeOff: [{ dayOffset: 14, startTime: "12:00", endTime: "16:00", reason: "Colour masterclass" }],
    },
    {
      key: "blerina",
      name: "Blerina Gashi",
      role: "Hair Stylist & Treatment Specialist",
      bio: "Blerina looks after precision cuts, event styling and our restorative hair rituals. Calm, precise and brilliant with tricky hair textures.",
      imageUrl: "/images/staff-blerina.webp",
      hours: [
        ...hours([2, 3, 4, 5], "11:00", "19:00"),
        ...hours([6], "10:00", "17:00"),
        ...hours([0], "10:00", "15:00"),
      ],
      breaks: [
        ...[2, 3, 4, 5].map((dayOfWeek) => ({
          dayOfWeek,
          startTime: "15:00",
          endTime: "15:30",
          label: "Break",
        })),
        { dayOfWeek: 6, startTime: "12:30", endTime: "13:00", label: "Break" },
        { dayOfWeek: 0, startTime: "12:30", endTime: "13:00", label: "Break" },
      ],
      timeOff: [{ dayOffset: 15, reason: "Day off" }],
    },
  ],
  gallery: [
    { title: "Crimson gel set", category: "Nails", imageUrl: "/images/gallery-nails-crimson.webp" },
    { title: "Espresso chrome manicure", category: "Nails", imageUrl: "/images/gallery-nails-espresso.webp" },
    { title: "Pastel shimmer", category: "Nails", imageUrl: "/images/gallery-nails-pastel.webp" },
    { title: "Soft blush extensions", category: "Nails", imageUrl: "/images/gallery-nails-blush.webp" },
    { title: "Builder gel in progress", category: "Nails", imageUrl: "/images/gallery-nails-builder.webp" },
    { title: "Soft layered cut", category: "Haircuts", imageUrl: "/images/gallery-haircut-layers.webp" },
    { title: "Face-framing fringe", category: "Haircuts", imageUrl: "/images/gallery-haircut-fringe.webp" },
    { title: "Copper gloss", category: "Hair Coloring", imageUrl: "/images/gallery-colour-copper.webp" },
    { title: "Lilac balayage", category: "Hair Coloring", imageUrl: "/images/gallery-colour-lilac.webp" },
    { title: "Rich auburn", category: "Hair Coloring", imageUrl: "/images/gallery-colour-auburn.webp" },
    { title: "Sculpted waves", category: "Styling", imageUrl: "/images/gallery-styling-waves.webp" },
    { title: "Textured updo", category: "Styling", imageUrl: "/images/gallery-styling-updo.webp" },
    { title: "Scalp ritual", category: "Treatments", imageUrl: "/images/gallery-treatment-ritual.webp" },
    { title: "Calm corner", category: "Treatments", imageUrl: "/images/gallery-treatment-calm.webp" },
  ],
  testimonials: [
    {
      authorName: "Rina Hoxha",
      context: "Gel manicure",
      quote:
        "The most careful manicure I have had in Prishtina. Arta really listens, and my gel still looked fresh three weeks later.",
      rating: 5,
    },
    {
      authorName: "Blerta Krasniqi",
      context: "Balayage & gloss",
      quote:
        "Elira understood exactly what I meant by 'lived-in blonde'. The studio is calm, never crowded, and I left feeling like myself.",
      rating: 5,
    },
    {
      authorName: "Vesa Gashi",
      context: "Event styling",
      quote:
        "Booked online in two minutes and got a confirmation straight away. My waves lasted through a long wedding day and night.",
      rating: 5,
    },
  ],
  appointments: [
    {
      dayOffset: -6,
      startTime: "10:00",
      serviceKey: "gel-manicure",
      staffKey: "arta",
      customerName: "Elira Bytyqi",
      customerPhone: "+383 44 210 118",
      customerEmail: "elira.bytyqi@example.com",
      status: "completed",
    },
    {
      dayOffset: -4,
      startTime: "10:00",
      serviceKey: "balayage",
      staffKey: "elira",
      customerName: "Drita Mjeku",
      customerPhone: "+383 44 301 772",
      customerEmail: "drita.mjeku@example.com",
      status: "completed",
      note: "Warm beige tones, no orange.",
    },
    {
      dayOffset: -2,
      startTime: "15:00",
      serviceKey: "precision-haircut",
      staffKey: "blerina",
      customerName: "Lira Shala",
      customerPhone: "+383 49 220 415",
      customerEmail: "lira.shala@example.com",
      status: "completed",
    },
    {
      dayOffset: -1,
      startTime: "11:00",
      serviceKey: "nail-art",
      staffKey: "arta",
      customerName: "Sara Dema",
      customerPhone: "+383 45 610 923",
      customerEmail: "sara.dema@example.com",
      status: "completed",
      note: "Milky base with fine chrome French tips.",
    },
    {
      dayOffset: 0,
      startTime: "11:00",
      serviceKey: "precision-haircut",
      staffKey: "blerina",
      customerName: "Rina Hoxha",
      customerPhone: "+383 44 512 330",
      customerEmail: "rina.hoxha@example.com",
      status: "confirmed",
      note: "Shoulder-length, wants easy morning styling.",
    },
    {
      dayOffset: 0,
      startTime: "13:00",
      serviceKey: "hair-ritual",
      staffKey: "blerina",
      customerName: "Vesa Krasniqi",
      customerPhone: "+383 49 840 210",
      customerEmail: "vesa.krasniqi@example.com",
      status: "pending",
      note: "Hair feels dry after summer.",
    },
    {
      dayOffset: 1,
      startTime: "10:00",
      serviceKey: "gel-manicure",
      staffKey: "arta",
      customerName: "Blerta Gashi",
      customerPhone: "+383 44 733 901",
      customerEmail: "blerta.gashi@example.com",
      status: "confirmed",
    },
    {
      dayOffset: 2,
      startTime: "10:00",
      serviceKey: "balayage",
      staffKey: "elira",
      customerName: "Drita Mjeku",
      customerPhone: "+383 44 301 772",
      customerEmail: "drita.mjeku@example.com",
      status: "confirmed",
      note: "Root shadow + gloss.",
    },
    {
      dayOffset: 3,
      startTime: "15:00",
      serviceKey: "event-styling",
      staffKey: "blerina",
      customerName: "Anisa Rama",
      customerPhone: "+383 45 285 640",
      customerEmail: "anisa.rama@example.com",
      status: "pending",
      note: "Evening wedding, soft Hollywood waves.",
    },
    {
      dayOffset: 4,
      startTime: "14:00",
      serviceKey: "nail-art",
      staffKey: "arta",
      customerName: "Sara Dema",
      customerPhone: "+383 45 610 923",
      customerEmail: "sara.dema@example.com",
      status: "confirmed",
      note: "Builder gel infill + autumn palette.",
      rescheduleRequest: {
        dayOffset: 6,
        time: "14:00",
        message: "Could we move this two days later, same time? Thank you!",
      },
    },
    {
      dayOffset: 6,
      startTime: "10:00",
      serviceKey: "root-colour",
      staffKey: "elira",
      customerName: "Elira Bytyqi",
      customerPhone: "+383 44 210 118",
      customerEmail: "elira.bytyqi@example.com",
      status: "pending",
    },
    {
      dayOffset: 8,
      startTime: "12:00",
      serviceKey: "hair-ritual",
      staffKey: "blerina",
      customerName: "Lira Shala",
      customerPhone: "+383 49 220 415",
      customerEmail: "lira.shala@example.com",
      status: "confirmed",
    },
    {
      dayOffset: 9,
      startTime: "11:00",
      serviceKey: "classic-manicure",
      staffKey: "arta",
      customerName: "Anisa Rama",
      customerPhone: "+383 45 285 640",
      customerEmail: "anisa.rama@example.com",
      status: "pending",
    },
    {
      dayOffset: 5,
      startTime: "12:00",
      serviceKey: "event-styling",
      staffKey: "elira",
      customerName: "Mira Kastrati",
      customerPhone: "+383 44 915 600",
      customerEmail: "mira.kastrati@example.com",
      status: "cancelled",
      note: "Customer cancelled — found a morning slot elsewhere.",
    },
  ],
};

const lumiere: SeedBusinessConfig = {
  slug: "lumiere-beauty",
  name: "Lumière Beauty Atelier",
  businessType: "Beauty & Skin Studio",
  tagline: "Beauty & Skin Studio · Prishtina",
  heroEyebrow: "Beauty & Skin Studio · Prishtina",
  heroTitle: "Skin that glows. Moments that feel like yours.",
  intro:
    "Lumière is an intimate beauty atelier dedicated to skin, touch and quiet indulgence. Every treatment is paced to you, in a warm, low-lit space designed for switching off.",
  aboutTitle: "A quieter kind of beauty studio.",
  aboutText:
    "Lumière was created for guests who want results without the rush. We combine results-driven facials with slow, restorative rituals, and keep our schedule generous so no appointment ever feels hurried.\n\nWhether you are preparing for a celebration or simply need an hour to reset, you will find a considered treatment, honest advice and a genuinely warm welcome.",
  philosophy:
    "Beauty should feel restorative, not corrective. We recommend only what your skin truly needs, explain every step, and never oversell. If the best advice is to come back in six weeks, that is exactly what we will tell you.",
  experienceText:
    "Our therapists hold advanced training in facial massage, skin analysis and professional product protocols. We continually update our skills so that every treatment is both deeply relaxing and genuinely effective.",
  logoImage: "",
  heroImage: "/images/hero-lumiere.webp",
  aboutImage: "/images/about-lumiere.webp",
  currency: "EUR",
  timezone: "Europe/Belgrade",
  email: "hello@lumiere.demo",
  phone: "+383 49 300 400",
  whatsapp: "+383 49 300 400",
  address: "Rr. Lidhja e Prizrenit 18",
  city: "Prishtina, Kosovo",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Lidhja+e+Prizrenit+Prishtina",
  instagram: "https://instagram.com/",
  facebook: "",
  tiktok: "",
  themePrimary: "#3f4a3c",
  themeAccent: "#b88d5f",
  themeBackground: "#f4f1ec",
  themeSurface: "#fffefb",
  themeText: "#252621",
  themeMuted: "#6c6a61",
  slotIntervalMinutes: 30,
  autoConfirm: true,
  maxAdvanceDays: 40,
  minNoticeHours: 4,
  isDemo: true,
  referencePrefix: "LB",
  admin: {
    name: "Nora Kelmendi",
    email: process.env.SEED_LUMIERE_EMAIL || "owner@lumiere.demo",
    password: process.env.SEED_LUMIERE_PASSWORD || "Lumiere2026!",
  },
  // Coordinates are the OpenStreetMap geocode of Rr. Lidhja e Prizrenit, Prishtina.
  location: {
    lat: 42.6666439,
    lng: 21.1583238,
    image: "/images/location-lumiere.webp",
    notes:
      "The entrance is on the courtyard side of the building at Rr. Lidhja e Prizrenit 18. Ring the Lumière buzzer and take the stairs to the first floor.",
    privateParking: true,
    privateParkingSpaces: 3,
    privateParkingNotes: "Three guest bays in the courtyard behind the building — free for clients during appointments. Mention your booking at reception.",
    parking: [
      {
        name: "Tophane underground garage",
        address: "Tophane, Prishtinë (underground entrance)",
        description: "Underground public parking about four minutes on foot from the atelier.",
        lat: 42.6648449,
        lng: 21.1594563,
        priceInfo: "Paid · underground garage",
        isFree: false,
        availability: "Underground garage · public access",
        restrictions: "Public garage — check rates at the entrance.",
      },
      {
        name: "Lidhja e Prizrenit surface lot",
        address: "Rr. Lidhja e Prizrenit, Tophane",
        description: "Small paid surface lot on the same street as the atelier.",
        lat: 42.6630721,
        lng: 21.1580173,
        priceInfo: "Paid · surface lot",
        isFree: false,
        availability: "Surface lot · 16 spaces",
        restrictions: "Public parking — observe posted signage.",
      },
      {
        name: "Parking Bleri (Tophane)",
        address: "Tophane, Prishtinë",
        description: "Surface car park on the Tophane side of the neighbourhood.",
        lat: 42.66494,
        lng: 21.1654659,
        priceInfo: "Paid · surface car park",
        isFree: false,
        availability: "Surface car park · public access",
        restrictions: "Public parking — observe posted signage.",
      },
    ],
  },
  hours: LUMIERE_HOURS,
  closedDates: [{ dayOffset: 20, reason: "Studio deep-clean day" }],
  categories: [
    {
      name: "Skin & Facials",
      services: [
        {
          key: "glow-facial",
          name: "Signature Glow Facial",
          description:
            "A customised facial with double cleanse, gentle exfoliation, massage and a treatment mask for immediate freshness.",
          priceCents: 4500,
          durationMinutes: 60,
          imageUrl: "/images/service-glow-facial.webp",
          staffKeys: ["nora"],
        },
        {
          key: "deep-facial",
          name: "Deep Hydration Facial",
          description:
            "An intensive moisture ritual for tired, dehydrated skin, with layered serums, lymphatic massage and a cooling finish.",
          priceCents: 6000,
          durationMinutes: 75,
          imageUrl: "/images/service-deep-facial.webp",
          staffKeys: ["nora"],
        },
      ],
    },
    {
      name: "Body & Beauty",
      services: [
        {
          key: "aroma-ritual",
          name: "Aroma Back Ritual",
          description:
            "Warm oils, slow massage and a tension-melting back, neck and shoulder treatment. An hour that resets everything.",
          priceCents: 5000,
          durationMinutes: 60,
          imageUrl: "/images/service-aroma-ritual.webp",
          staffKeys: ["nora"],
        },
        {
          key: "soft-glam",
          name: "Soft Glam Makeup",
          description:
            "A luminous, skin-first makeup application for events, dinners or photos — always refined, never heavy.",
          priceCents: 5500,
          durationMinutes: 60,
          imageUrl: "/images/service-soft-glam.webp",
          staffKeys: ["lena"],
        },
      ],
    },
  ],
  staff: [
    {
      key: "nora",
      name: "Nora Kelmendi",
      role: "Lead Skin Therapist & Founder",
      bio: "Nora is a licensed aesthetician with a gentle, methodical approach to skin. She loves building simple routines that actually work.",
      imageUrl: "/images/staff-nora.webp",
      hours: [
        ...hours([1, 2, 3, 4, 5], "10:00", "18:00"),
        ...hours([6], "10:00", "16:00"),
      ],
      breaks: [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
        dayOfWeek,
        startTime: "13:30",
        endTime: "14:00",
        label: "Break",
      })),
      timeOff: [{ dayOffset: 13, reason: "Personal day" }],
    },
    {
      key: "lena",
      name: "Lena Morina",
      role: "Makeup Artist & Beauty Therapist",
      bio: "Lena creates soft, polished makeup that still looks like you — and is the person to see for a natural, lifted glow.",
      imageUrl: "/images/staff-lena.webp",
      hours: [
        ...hours([2, 3, 4, 5], "11:00", "19:00"),
        ...hours([6], "11:00", "16:00"),
      ],
      breaks: [
        ...[2, 3, 4, 5].map((dayOfWeek) => ({
          dayOfWeek,
          startTime: "15:00",
          endTime: "15:30",
          label: "Break",
        })),
        { dayOfWeek: 6, startTime: "14:00", endTime: "14:30", label: "Break" },
      ],
      timeOff: [{ dayOffset: 14, startTime: "11:00", endTime: "15:00", reason: "Bridal trial" }],
    },
  ],
  gallery: [
    { title: "Glow facial ritual", category: "Facials", imageUrl: "/images/gallery-lumiere-glow.webp" },
    { title: "Warm stone massage", category: "Massage", imageUrl: "/images/gallery-lumiere-aroma.webp" },
    { title: "Deep hydration in progress", category: "Facials", imageUrl: "/images/gallery-lumiere-facial.webp" },
    { title: "Ritual room details", category: "Studio", imageUrl: "/images/gallery-lumiere-ritual.webp" },
    { title: "Soft glam palette", category: "Makeup", imageUrl: "/images/gallery-lumiere-glam.webp" },
    { title: "Inside the atelier", category: "Studio", imageUrl: "/images/gallery-lumiere-studio.webp" },
  ],
  testimonials: [
    {
      authorName: "Elira Morina",
      context: "Signature Glow Facial",
      quote:
        "My skin looked brighter straight away, but what I loved most was how unhurried the whole appointment felt. I have already rebooked.",
      rating: 5,
    },
    {
      authorName: "Drita Kelmendi",
      context: "Aroma Back Ritual",
      quote:
        "A proper hour of calm in the middle of a busy week. Nora found every knot without making it painful. I left floating.",
      rating: 5,
    },
    {
      authorName: "Sara Hoxha",
      context: "Soft Glam Makeup",
      quote:
        "Lena understood 'natural but polished' immediately. The makeup photographed beautifully and lasted all evening.",
      rating: 5,
    },
  ],
  appointments: [
    {
      dayOffset: -5,
      startTime: "11:00",
      serviceKey: "glow-facial",
      staffKey: "nora",
      customerName: "Drita Kelmendi",
      customerPhone: "+383 44 620 310",
      customerEmail: "drita.kelmendi@example.com",
      status: "completed",
    },
    {
      dayOffset: -3,
      startTime: "12:00",
      serviceKey: "soft-glam",
      staffKey: "lena",
      customerName: "Sara Hoxha",
      customerPhone: "+383 45 208 714",
      customerEmail: "sara.hoxha@example.com",
      status: "completed",
    },
    {
      dayOffset: 1,
      startTime: "11:00",
      serviceKey: "glow-facial",
      staffKey: "nora",
      customerName: "Elira Morina",
      customerPhone: "+383 49 515 802",
      customerEmail: "elira.morina@example.com",
      status: "confirmed",
      note: "Sensitive skin — avoid strong fragrance.",
    },
    {
      dayOffset: 2,
      startTime: "14:00",
      serviceKey: "soft-glam",
      staffKey: "lena",
      customerName: "Anisa Berisha",
      customerPhone: "+383 44 800 127",
      customerEmail: "anisa.berisha@example.com",
      status: "pending",
      note: "Engagement dinner, soft neutral eye.",
    },
    {
      dayOffset: 4,
      startTime: "12:00",
      serviceKey: "deep-facial",
      staffKey: "nora",
      customerName: "Drita Kelmendi",
      customerPhone: "+383 44 620 310",
      customerEmail: "drita.kelmendi@example.com",
      status: "confirmed",
    },
    {
      dayOffset: 6,
      startTime: "11:00",
      serviceKey: "aroma-ritual",
      staffKey: "nora",
      customerName: "Mira Gashi",
      customerPhone: "+383 45 390 552",
      customerEmail: "mira.gashi@example.com",
      status: "pending",
    },
    {
      dayOffset: 8,
      startTime: "13:00",
      serviceKey: "glow-facial",
      staffKey: "nora",
      customerName: "Elira Morina",
      customerPhone: "+383 49 515 802",
      customerEmail: "elira.morina@example.com",
      status: "confirmed",
    },
  ],
};

export const SEED_BUSINESSES: SeedBusinessConfig[] = [studioBelle, lumiere];
