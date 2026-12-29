# SalonFlow

A complete, working prototype of a **multi-business salon booking website and admin platform**. One installation serves any number of nail salons, hair salons and beauty studios — each with its own public website at `/b/<slug>`, its own real-time booking flow, its own brand colours and content, and its own private owner dashboard. Everything is stored in a real database; nothing is hard-coded per business.

Two demo businesses are seeded out of the box:

| Business | Type | Public site |
| --- | --- | --- |
| **Studio Belle** | Nail & Hair Studio · Prishtina, Kosovo · EUR | `/b/studio-belle` |
| **Lumière Beauty Atelier** | Beauty & Skin Studio · Prishtina, Kosovo · EUR | `/b/lumiere-beauty` |

The landing page at `/` lists both demo websites and explains the platform.

---

## Quick start

**Requirements:** Node.js **24 or newer** (the app uses the built-in `node:sqlite` driver, and the seed/test scripts import the TypeScript library modules directly using Node's built-in type stripping). No database server, no external services and no API keys are needed.

```bash
npm install
npm run db:reset     # creates data/salonflow.db with schema + demo businesses
npm run dev          # http://localhost:3000
```

The database is also created and seeded automatically the first time the app (or a script) opens it, so `npm run dev` alone is enough on a fresh checkout.

Production build:

```bash
npm run build
npm run start        # http://localhost:3000 (set PORT to change)
```

### Deploying to Vercel (demo mode)

Vercel's serverless functions have a read-only filesystem, so the default `data/salonflow.db` cannot be created there. When the `VERCEL` environment variable is present (Vercel sets it automatically), the app stores its SQLite database at `/tmp/salonflow.db` and seeds it on first use; `package.json` pins Node 24 (`engines.node`) because the app uses the built-in `node:sqlite` module. No environment variables are required — import the repo and deploy.

- **Ephemeral data:** `/tmp` is per-instance and wiped on cold starts, so bookings, admin edits and sign-in sessions made on the deployed demo are not permanent and are not shared between concurrent instances (you may be asked to sign in again when a request hits another instance). It is fine for showing the demo, not for real customer data.
- For persistent data on Vercel, move storage to a hosted database (see *Database & the "Supabase or equivalent" requirement* below); or deploy to a host with a persistent disk (Railway, Render, Fly.io, a VPS), where the app runs unchanged against `data/salonflow.db`.

### Demo administrator accounts

| Business | Email | Password |
| --- | --- | --- |
| Studio Belle | `owner@studiobelle.demo` | `StudioBelle2026!` |
| Lumière Beauty Atelier | `owner@lumiere.demo` | `Lumiere2026!` |

These credentials exist only in `.env.example` / this README and in the seed script that creates the database. They are **never** embedded in frontend code or exposed by any page (the end-to-end suite checks that `/admin/login` and the public pages do not contain them). Before seeding a real deployment, copy `.env.example` to `.env` and change the `SEED_*_EMAIL` / `SEED_*_PASSWORD` values — the seed script hashes whatever passwords you provide.

---

## What you can do

### Customer side (per business, `/b/<slug>`)

| Page | URL | What it does |
| --- | --- | --- |
| Homepage | `/b/studio-belle` | Hero, studio story, featured services, selected gallery work, reviews, opening hours, contact info, CTA |
| Services & prices | `/b/studio-belle/services` | Full catalogue grouped by category, searchable and filterable, "Book now" per service |
| Our work | `/b/studio-belle/gallery` | Filterable photo gallery with a lightbox (keyboard + prev/next) |
| About & team | `/b/studio-belle/about` | Story, philosophy, team members with their specialties |
| Location & parking | `/b/studio-belle/location` | Full address (click to copy) + Google/Apple/OpenStreetMap links, "Get directions", shop exterior photo and entrance notes, interactive OpenStreetMap map with the studio pin and nearby parking markers, private parking status and spaces, and a card per public parking spot (price, availability, restrictions, walking distance, "Navigate to parking" and "Show route") |
| Book appointment | `/b/studio-belle/book` | 6-step booking wizard: Service → Specialist → Date → Time → Details → Review |
| Manage a booking | `/b/studio-belle/manage` | Look up a booking with the reference + email used to book |
| Private booking page | `/b/studio-belle/booking/<token>` | View details, cancel, or request a new date/time |

The booking wizard automatically adds the service duration to the start time, shows only genuinely bookable slots, prevents double bookings (including overlapping starts), and gives the customer a booking reference plus a private management link (`/b/<slug>/booking/<token>`). No account or payment is needed; payment is taken at the studio.

### Booking rules enforced by the engine (`src/lib/bookings.ts`)

- **Opening hours** per weekday for the business, plus one-off **closed dates** (e.g. team training day).
- **Staff availability**: each specialist has their own weekly working hours, recurring **breaks**, and **days off** (full day or a partial time window).
- **Slot grid**: candidate start times follow `slotIntervalMinutes` (default 30, configurable 5–120). A service blocks its whole duration, so a 45-minute service started at 10:00 also hides 10:30.
- **Booking window**: customers can book at most `maxAdvanceDays` ahead and at least `minNoticeHours` before the start (both configurable in the dashboard).
- **"First available" specialist**: the engine tries every eligible specialist and assigns the best available one; the customer can also pick a named specialist.
- **Double-booking protection**: availability is re-checked inside an immediate SQLite transaction at the moment of booking, so two customers racing for the same slot cannot both succeed (the second gets `409 SLOT_UNAVAILABLE`).
- **Manual or automatic confirmation**: each business chooses whether new bookings arrive as **Pending** (owner confirms or rejects) or are **Confirmed** immediately (`autoConfirm`).
- **Statuses**: `Pending → Confirmed → Completed`, with `Cancelled` reachable from pending/confirmed (by the customer or the owner) and `Pending → Cancelled` via reject. Invalid transitions return `409 INVALID_TRANSITION`.
- **Customer reschedule requests**: a customer can request a different date/time from their private link; the owner approves (the booking moves only if the new slot is really free, otherwise the request stays open and the API returns `409 SLOT_UNAVAILABLE`) or declines.
- **Owner rescheduling**: the owner can move any pending/confirmed appointment to another date, time or specialist from the appointment modal.
- **Cancellation**: customers can cancel pending/confirmed bookings from their link; cancelled slots become bookable again immediately.

### Owner dashboard (`/admin`)

Every business has its own private workspace; the signed-in account only ever sees and changes its own business's data.

- **Overview** — today's schedule, next 7 days, awaiting confirmation, all-time counts, open reschedule requests (approve/decline inline), upcoming appointments, needs-confirmation queue, recent customers, quick actions.
- **Appointments** — calendar in **Day**, **Week** and **Month** views with status and specialist filters; click any appointment to open the detail modal and confirm, reject, cancel, complete, reschedule, or approve/decline reschedule requests.
- **Services & catalogue** — create, edit, delete categories and services (name, description, price, duration, image upload, assigned specialists, active/hidden toggle). Validates prices, durations and images; refuses to delete services that still have upcoming bookings or categories that still contain services.
- **Team** — staff members with role, bio, photo, assigned services, weekly working hours, recurring breaks and days off. Refuses to delete a member who still has bookings.
- **Gallery** — upload photos (JPG/PNG/WebP up to 4 MB), edit title and category, delete; the public gallery filters by category and opens a lightbox.
- **Website** — no-code customisation in six tabs:
  - *Brand & theme*: business name, studio type, logo, homepage hero photo, about page photo, and six colour tokens (`Primary`, `Accent`, `Background`, `Surface`, `Text`, `Muted`) with six preset palettes (Warm beige, Olive garden, Blush rose, Terracotta, Midnight gold, Ocean calm), a custom colour picker and a live preview.
  - *Homepage*: hero eyebrow line, main headline, tagline, homepage introduction.
  - *About page*: page heading, main story, philosophy, experience & team text.
  - *Contact & social*: email, phone, WhatsApp, city, street address, Google Maps link, Instagram, Facebook, TikTok.
  - *Location & parking*: street address and city, map latitude/longitude (validated, both-or-neither), shop exterior/entrance photo, "finding the entrance" notes, private parking on/off with number of spaces and notes, and the list of nearby public parking spots — add, edit or remove spots with name, address, coordinates, price info, free-parking flag, availability, restrictions and photo. The public location page and map update as soon as changes are saved.
  - *Hours & booking*: opening hours per weekday, closed dates, time slot interval, maximum advance days, minimum notice, automatically confirm online bookings.
  
  Changes go live on the public website as soon as they are saved.
- **Reviews** — manage customer testimonials (author, context, quote, rating, order, visibility).

### Page map

| URL | Purpose |
| --- | --- |
| `/` | Platform landing page with links to both demo businesses and the admin sign-in |
| `/b/<slug>`, `/b/<slug>/services`, `/b/<slug>/gallery`, `/b/<slug>/about`, `/b/<slug>/location`, `/b/<slug>/book`, `/b/<slug>/manage` | Public website for a business |
| `/b/<slug>/booking/<token>` | Private customer booking page (view / cancel / request reschedule) |
| `/admin/login` | Owner sign-in |
| `/admin`, `/admin/appointments`, `/admin/services`, `/admin/staff`, `/admin/gallery`, `/admin/website`, `/admin/testimonials` | Private dashboard |

### Languages (Albanian & English)

The whole interface is bilingual and **Albanian (`sq`) is the default language** — both the public websites and the admin dashboard (including the sign-in page, forms, validation messages and API errors). A compact **SQ / EN** switcher appears in the site header, the 404 page, the admin sign-in page and the admin sidebar/header; choosing a language stores it in the `sf_lang` cookie (`sq` or `en`, 1 year, `SameSite=Lax`) and reloads the page, so the choice follows the visitor across the public site and the dashboard.

- Server components read the cookie through `getI18n()` (`src/lib/i18n-server.ts`); client components use `useT()` / `useLang()` from `src/components/LangProvider.tsx`. Translations are colocated with the UI as `t("Shqip", "English")` pairs, and API error messages are translated on the server (`src/lib/api.ts`, `src/lib/i18n-messages.ts`) so they arrive already localised.
- Dates, weekdays, durations and prices are formatted for the active language in `src/lib/format.ts`.
- Seeded demo *business content* (business names/descriptions, service names, staff names/bios, review quotes) is stored in the database in English because owners edit it per business in the dashboard; it is translated only if the owner rewrites it. Interface chrome around it follows the selected language.

---

## How multi-business isolation works

- **Public side** is always addressed by business slug: `/b/<slug>/...`. Public APIs are `/api/businesses/<slug>/availability`, `/api/businesses/<slug>/bookings`, `/api/businesses/<slug>/bookings/lookup`, `/api/businesses/<slug>/bookings/<token>/cancel` and `/api/businesses/<slug>/bookings/<token>/reschedule`. Every query is filtered by the business that owns the slug — a service, staff member or booking token belonging to another business is reported as not found (the confirmation page for a foreign token shows a neutral "Booking link not found" panel with no data leak).
- **Admin side** is bound to the session, not to a URL parameter. `requireAdmin()` resolves the signed-in user's `business_id` from the session and every admin query/mutation is scoped to it. Sending another business's record IDs to any admin API returns `404` and leaves the other tenant untouched.
- **Every business has its own branding** (six CSS theme variables applied by `src/app/b/[slug]/layout.tsx`), services, prices, team, schedule, gallery, reviews and contact details.

### Adding a new business

A business is just a `SeedBusinessConfig` record (`src/lib/seed-data.ts`) or the same fields filled in the admin. To provision a new one from code:

1. Put the business photos in `public/images/` (or leave them empty and upload from **Admin → Website → Brand & theme** later).
2. Describe the business with the `SeedBusinessConfig` shape — see the two examples in `src/lib/seed-data.ts` for all fields: slug, name, copy, contact, theme colours, booking rules, opening hours, closed dates, categories → services (with assigned staff), staff (with hours, breaks, days off), gallery, reviews, demo appointments and the owner login (`admin: { name, email, password }`).
3. Register it by calling `createBusinessFromConfig` from a small script (Node 24 runs `.ts` imports directly):

```js
// scripts/add-business.mjs — one-off provisioning script
import { DatabaseSync } from "node:sqlite";
import { SCHEMA_SQL } from "../src/lib/schema.ts";
import { createBusinessFromConfig } from "../src/lib/seed.ts";

const db = new DatabaseSync(process.env.SALONFLOW_DB_PATH || "data/salonflow.db");
db.exec("PRAGMA foreign_keys = ON;");
db.exec(SCHEMA_SQL);
const result = createBusinessFromConfig(db, myBusinessConfig); // myBusinessConfig: SeedBusinessConfig
console.log(result); // { id, services, staff, bookings, requests }
db.close();
```

Alternatively add the config to `SEED_BUSINESSES` in `src/lib/seed-data.ts` before running `npm run db:reset`.

The new business's website is live at `/b/<slug>`, its owner signs in at `/admin/login` with the configured email/password, and its data is automatically separated from every other business.

---

## Data: demo vs real

The brief asks to clearly distinguish sample content from real customer data. SalonFlow does this at three levels:

1. **Database flags.** Rows created by the seed script carry `is_demo = 1` — the two businesses, their services, staff, gallery items, reviews, parking locations and the sample appointments/reschedule request. Anything created afterwards gets `is_demo = 0`: bookings made by visitors through the website, and every record the owner adds or edits in the dashboard. (Editing a seeded record keeps its demo flag so the sample content remains recognisable; it still replaces the demo copy on the public site.)
2. **API responses.** Each object exposes `isDemo` (`true`/`false`), so it can be filtered or exported separately.
3. **UI labels.** Demo businesses show a "Demo website · sample content" badge in the public footer; demo gallery/testimonial records are marked "Demo data" in the dashboard and seeded parking spots carry a "Demo" chip on the public location page; demo appointments show a "Demo data" / "Demo seed" badge and an explicit notice in the appointment modal. The overview page also carries a permanent "Demo workspace" note in the sidebar.

To start a real business cleanly, create it without demo bookings (or set its `isDemo: false`) — the public site then renders without the demo badge.

---

## Tech stack & project structure

- **Next.js 16.5** (App Router, Server Components, Route Handlers) · **React 19** · **TypeScript** (strict)
- **Tailwind CSS 4** via `@tailwindcss/turbopack`, plus CSS variables for the per-business theme
- **SQLite** through Node's built-in `node:sqlite` (`DatabaseSync`) — a single file at `data/salonflow.db`, WAL mode, foreign keys on
- **Leaflet 1.9** (bundled npm package, lazy-loaded on the location page) with **OpenStreetMap** raster tiles and the public **OSRM** foot-routing service for the walking route — no API keys or accounts. Icons are inline SVG components.

```
scripts/
  seed.mjs               npm run db:reset / db:seed — creates schema + demo data
  test.mjs               npm test — booking engine, admin module and isolation tests (temp DB)
  e2e.mjs                HTTP end-to-end suite against a running server
src/
  app/
    page.tsx             platform landing page
    b/[slug]/            public website: layout (theme vars), home, services, gallery, about, location, book, manage, booking/[token]
    admin/login/         owner sign-in page
    admin/(dashboard)/   overview, appointments, services, staff, gallery, website, testimonials
    api/businesses/[slug]/   public availability + booking + lookup + cancel + reschedule
    api/admin/           authenticated dashboard APIs (bookings, reschedule requests, profile, schedule, categories, services, staff, gallery, testimonials, parking, media, login, logout)
    api/media/[id]       serves uploaded images stored in the database
  components/
    site/                SiteHeader, SiteFooter, ServiceCatalog, GalleryGrid, LocationExplorer, LocationMap, BookingWizard, BookingManager, ManageLookup
    admin/               AdminShell, OverviewClient, AppointmentsClient, AppointmentModal, ServicesClient, StaffClient, GalleryClient, WebsiteClient, TestimonialsClient, LoginForm, ui
    LangProvider.tsx, LangSwitcher.tsx   client language context (useT / useLang) and the SQ / EN switcher
  lib/
    schema.ts            SQL schema (businesses, users, sessions, business_hours, closed_dates, categories, services, staff, staff_hours, staff_breaks, staff_time_off, staff_services, gallery, testimonials, parking_locations, bookings, reschedule_requests, media)
    db.ts                getDb(), transactions, auto schema + first-run seed
    bookings.ts          availability + booking engine, reschedule/cancel/status rules
    admin.ts             validated admin mutations for all content (including location, private parking and parking spots)
    auth.ts, password.ts scrypt hashing, sessions, cookies, rate limiting, requireAdmin
    api.ts               JSON response helpers and error mapping
    media.ts             image upload validation (magic bytes, size) + storage
    geo.ts               haversine distance, walking estimates, Google/Apple/OpenStreetMap link builders
    businesses.ts, mappers.ts, types.ts, theme.ts, validation.ts, format.ts, ids.ts
    i18n.ts, i18n-server.ts, i18n-messages.ts   Albanian/English dictionary, cookie-based language resolution, server error translations
    seed.ts, seed-data.ts demo businesses and createBusinessFromConfig()
  public/images/         demo photography (webp) used by seed data
  data/salonflow.db      SQLite database (git-ignored; recreated with npm run db:reset)
```

### Database & the "Supabase or equivalent" requirement

The brief allowed Supabase **or an equivalent database solution** for persistent storage and authentication. SalonFlow uses a real, persistent relational database (SQLite via `node:sqlite`) with server-side authentication and session management implemented in this repo, so the prototype runs anywhere with zero setup.

- The schema lives in `src/lib/schema.ts` and maps 1:1 to Postgres tables if you move to Supabase: `businesses` (slug is the tenant key; theme colours, booking rules, map coordinates, shop exterior photo, private parking), `users` (per-business owner accounts with password hashes), `sessions`, `business_hours`, `closed_dates`, `categories`, `services`, `staff`, `staff_hours`, `staff_breaks`, `staff_time_off`, `staff_services`, `gallery_items`, `testimonials`, `parking_locations` (nearby public parking with coordinates, price, availability, restrictions and `is_demo`), `bookings`, `reschedule_requests`, `media`.
- The data-access and rules layers are isolated in `src/lib/*.ts` (`businesses.ts`, `bookings.ts`, `admin.ts`, `auth.ts`, `media.ts`) and are the only modules that touch the database. To migrate to Supabase:
  1. Run the equivalent of `schema.ts` as a Supabase migration (types: integers for ids/cents/minutes, `text` for ISO timestamps/colours, `bytea` or Storage for `media`).
  2. Swap the SQL calls in those modules for Supabase queries (`@supabase/supabase-js` with the service-role key on the server only).
  3. Add Row Level Security policies keyed on `business_id` (e.g. `business_id = (auth.jwt() -> 'app_metadata' ->> 'business_id')::int`), which mirrors the `requireAdmin()` scoping already enforced in code.
  4. Replace `password.ts` / `auth.ts` with Supabase Auth email+password; the session cookie pattern (`requireAdmin()` → `{ user, businessId }`) stays the same.

Uploaded images (logo, hero, about photo, shop exterior photo, service photos, gallery, parking photos) are validated (magic bytes must be JPEG/PNG/WebP, max 4 MB), stored in the `media` table and served from `/api/media/<uuid>` with immutable caching and `X-Content-Type-Options: nosniff`. With Supabase these become Storage bucket objects.

---

## Security notes

- **Passwords** are hashed with `scrypt` (per-user random salt, constant-time comparison). Plaintext passwords are never stored or returned.
- **Sessions**: a random 256-bit token is sent in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` automatically over HTTPS, or forced with `SALONFLOW_SECURE_COOKIES=true`), valid for 7 days. Only a SHA-256 hash of the token is stored in the `sessions` table, so logging out invalidates it server-side.
- **Authorization** happens on the server for every dashboard page (`redirect("/admin/login")`) and every admin API (`401 UNAUTHORIZED`). The business scope comes from the session, never from client input; cross-business record IDs return `404`.
- **Rate limiting** (in-memory): sign-in attempts are limited per IP (12 per 10 min) and per account (8 per 10 min, cleared on success); public booking creation and booking lookup are limited per IP (12 per 10 min). Exceeding a limit returns `429 RATE_LIMITED` with `Retry-After`.
- **Input validation** on every API: lengths, email/phone formats, integer ranges, hex colours, safe http(s) URLs, restricted image sources (`/images/...` or `/api/media/<uuid>`), upload magic bytes and size, date/time formats.
- **Open redirects** are blocked: the post-login `redirect` parameter is only honoured for internal `/admin...` paths.
- **No secrets in the frontend**: credentials exist only in the seed configuration and documentation; APIs return only the fields the UI needs (e.g. the public booking response includes the private manage token once, never in the booking object itself).
- **Error messages** are generic for invalid sign-in (`Incorrect email or password.`) and "not found" for records outside the tenant.

---

## Configuration

Copy `.env.example` to `.env` (all variables are optional):

| Variable | Default | Purpose |
| --- | --- | --- |
| `SALONFLOW_DB_PATH` | `./data/salonflow.db` (or `/tmp/salonflow.db` on Vercel) | Location of the SQLite database file |
| `SEED_STUDIO_BELLE_EMAIL` / `SEED_STUDIO_BELLE_PASSWORD` | `owner@studiobelle.demo` / `StudioBelle2026!` | Studio Belle owner account created by the seed script |
| `SEED_LUMIERE_EMAIL` / `SEED_LUMIERE_PASSWORD` | `owner@lumiere.demo` / `Lumiere2026!` | Lumière owner account created by the seed script |
| `SALONFLOW_SECURE_COOKIES` | empty (auto) | Set to `true` to force the `Secure` flag when TLS is terminated by a proxy |
| `PORT` | `3000` | Port for `npm run start` / `npm run dev` |

Seed scripts load `.env` automatically (`node --env-file-if-exists=.env`).

### Customising a business without code

Sign in at `/admin/login` → **Website**. Everything on the public site can be changed there: name, type, logo/hero/about images, the six theme colours (or one of six preset palettes), hero eyebrow/headline/tagline and intro copy, about story, contact details and social links, the studio address, map coordinates, shop exterior photo, entrance notes, private parking details and nearby public parking spots (in the **Location & parking** tab), opening hours, closed dates and booking rules. Press **Save changes** and reload the public site — the new theme is applied through CSS variables, so colours are never hard-coded per business.

### Location & parking data

- Every business stores its studio coordinates (`locationLat`, `locationLng`), exterior photo, entrance notes and private-parking fields on its own `businesses` row; nearby public parking lives in the business-scoped `parking_locations` table, editable from **Website → Location & parking** (add, edit, remove; new spots are appended in creation order).
- The seeded demo businesses ship with real OpenStreetMap coordinates in Prishtina and real nearby parking facilities (flagged `is_demo = 1`, shown with a "Demo" chip). Nothing is invented at render time: if a business has no coordinates, the map section shows a "Map not added yet" panel with a Google Maps address link; if it has no parking spots, the parking section says so explicitly instead of showing placeholder entries.
- The interactive map (`src/components/site/LocationMap.tsx`) uses Leaflet with OpenStreetMap tiles. The studio is a pin with its name as a permanent label; parking spots are "P" markers (highlighted when selected). Clicking a parking marker opens a popup with name, address, price, availability, walking distance and a "Navigate to parking" link, and draws the walking route to the studio — a real foot route from the public OSRM router when reachable, otherwise an honest dashed straight-line estimate labelled "Direct line (estimate)". The same route can be toggled from each parking card with "Show route".
- Loading and failure states: a spinner overlay while Leaflet initialises, an error overlay with a Google Maps fallback if it fails, and a notice if the map tiles cannot load (markers and routes still render).
- Map tiles and the routing service are external, key-less public services, so the map needs an internet connection in the visitor's browser; everything else (address, links, parking data) is server-rendered and works offline.

---

## Testing

```bash
npm test               # booking engine + admin module + isolation + location/parking (47 tests, temp DB, no server needed)
npm run typecheck      # tsc --noEmit
npm run lint           # eslint
npm run build          # production build
```

`scripts/test.mjs` covers availability (notice cut-off, breaks, days off, closed dates, slot grid), booking creation and validation, double-booking and overlap prevention, first-available specialist assignment, cancellation/lookup, status transitions, reschedule requests (approve/decline/conflict/rollback), admin rescheduling, booking-rule changes (auto-confirm, slot interval, advance window), full content CRUD, geo helpers (distances, walking estimates, map links), seeded demo coordinates and demo parking, location/private-parking profile validation and persistence, parking-spot CRUD with cross-business 404s, and cross-business isolation.

### HTTP end-to-end suite

`scripts/e2e.mjs` drives the real running app over HTTP (44 checks): language defaults (Albanian by default, `sf_lang=en` switches to English), storefront pages for both businesses, the location & parking page (address, map loading state, directions links built from the stored coordinates, private parking, seeded parking, per-business isolation of parking data, exterior photo asset, Albanian default), unauthenticated redirects/401s (including the parking APIs), availability and booking APIs, double-booking, confirmation page and token isolation, lookups, reschedule requests, admin login (cookie flags, open-redirect protection), every dashboard page, appointment actions (confirm/reject/approve/cancel/complete/reschedule), image upload and media serving, website customisation going live on the public site, location/coordinate validation, parking CRUD going live on the location page, schedule rules, services/categories/staff/gallery/reviews CRUD, cross-tenant attack attempts (all rejected and verifiable in the DB, including parking), logout invalidation and rate limiting. Checks that assert English copy send an `sf_lang=en` cookie; the language check verifies the Albanian default without it.

Always run it against a **disposable database**:

```bash
# terminal 1 — fresh DB + production server on port 3100
rm -f /tmp/salonflow-e2e.db*        # PowerShell: Remove-Item "$env:TEMP\salonflow-e2e.db*"
SALONFLOW_DB_PATH=/tmp/salonflow-e2e.db PORT=3100 npm run start

# terminal 2
BASE_URL=http://127.0.0.1:3100 SALONFLOW_DB_PATH=/tmp/salonflow-e2e.db npm run test:e2e
```

The suite expects the freshly seeded database. To run it again, delete the disposable DB file and restart the server (sessions and rate-limit counters are in-memory). On Windows, use the same explicit path for both commands — e.g. `SALONFLOW_DB_PATH=C:/Users/<you>/AppData/Local/Temp/salonflow-e2e.db` — because Node resolves `/tmp` to `C:\tmp` rather than the Git Bash temp folder.

---

## Limitations & possible next steps

- **No email/SMS delivery.** There is no mail provider in this prototype. A customer immediately receives a booking reference and a private management link (to bookmark or copy); later they can find the booking again via **Manage a booking** with reference + email. The owner sees new bookings in the dashboard. Adding transactional email would mean calling a provider from the API routes where bookings are created/rescheduled.
- **Payments** are not processed online — prices are shown in the business currency (EUR for the demo businesses) and paid at the studio.
- **Timezones**: dates and times are stored as the business's local wall-clock date + `HH:MM`; each business records an IANA timezone (Europe/Belgrade for the demos) used to compute "today", opening hours and the minimum-notice cut-off.
- **Single-instance state**: rate-limit counters live in process memory, and SQLite is a single file — great for a prototype or a single salon deployment. For multi-instance hosting, move to Postgres/Supabase (see above) and a shared rate-limit store.
- **Demo photography** in `public/images/` mixes stock photos (Unsplash) and generated placeholder imagery for illustration only — replace with real salon photos before going live (the shop exterior and entrance images are generated illustrations, stored as `location-studio-belle.webp` and `location-lumiere.webp`).
- **Maps**: coordinates are typed into the admin (right-click → copy coordinates in Google Maps); there is no geocoding/address search. The map uses OpenStreetMap's public tile servers and the OSRM demo router, which are fine for a prototype but have usage policies — switch to a commercial tile/routing provider or self-hosted tiles for heavy production traffic. Walking distances shown next to each parking spot are straight-line distance × 1.3 (labelled as an estimate); the map route uses the real foot route when OSRM responds.

---

## Credits

Built as a self-contained prototype with Next.js, React, TypeScript, Tailwind CSS and SQLite. Icons are hand-written inline SVG components (`src/components/icons.tsx`).
