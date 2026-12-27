import Link from "next/link";
import type { Metadata } from "next";
import { listBusinesses } from "@/lib/businesses";
import {
  IconArrowRight,
  IconCalendar,
  IconClock,
  IconImage,
  IconMapPin,
  IconPalette,
  IconScissors,
  IconSettings,
  IconUsers,
} from "@/components/icons";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "SalonFlow — Salon Booking & Business Platform",
  description:
    "A customizable, multi-business booking platform for nail salons, hair salons and beauty studios. Explore the live demo websites and the private admin dashboard.",
};

const features = [
  {
    icon: IconCalendar,
    title: "Online booking that works",
    text: "A guided flow — service, specialist, date, live time slots, details, review, confirmation — with automatic duration, breaks, days off and double-booking protection.",
  },
  {
    icon: IconClock,
    title: "Availability you can trust",
    text: "Slots respect opening hours, each team member's schedule, recurring breaks, one-off time off, closed dates, minimum notice and booking windows.",
  },
  {
    icon: IconUsers,
    title: "Services, prices & team",
    text: "Organise the catalogue into categories, assign specialists to services, and let customers request a preferred team member or simply the first available one.",
  },
  {
    icon: IconSettings,
    title: "Appointments under control",
    text: "Day, week and month views, confirm or reject requests, reschedule or cancel, and handle customer reschedule requests from one dashboard.",
  },
  {
    icon: IconPalette,
    title: "No-code website editor",
    text: "Business name, logo, colours, homepage story, about page, contact details, social links, opening hours, gallery and testimonials — all editable in the admin.",
  },
  {
    icon: IconImage,
    title: "One platform, many businesses",
    text: "Every business gets its own website, catalogue, team, schedule, bookings and admin account. Customer data and admin records stay strictly separated.",
  },
];

const steps = [
  { n: "01", title: "Pick a business", text: "Each salon has its own website at /b/your-slug with its own colours, services and team." },
  { n: "02", title: "Customise without code", text: "Sign in to the private dashboard and adjust branding, content, services, staff and schedule." },
  { n: "03", title: "Take bookings 24/7", text: "Customers book a real slot, get a reference and a private link to cancel or request a reschedule." },
];

export default function HomePage() {
  const businesses = listBusinesses();
  const [featured, ...others] = businesses;

  // A <section> root rather than <div>: extensions that prepend <div> widgets to <body>
  // would otherwise be mistaken for this element by React's tag-based hydration.
  return (
    <section className="min-h-screen bg-linen text-ink">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-linen/85 backdrop-blur-md">
        <div className="mx-auto flex h-[4.5rem] max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="SalonFlow home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-espresso text-cream">
              <IconScissors className="h-[18px] w-[18px]" />
            </span>
            <span className="font-serif text-[1.45rem] leading-none font-semibold tracking-tight text-ink">
              Salon<span className="text-caramel-deep">Flow</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-semibold text-ink-soft md:flex" aria-label="Main">
            <a href="#businesses" className="transition-colors hover:text-espresso">
              Demo businesses
            </a>
            <a href="#features" className="transition-colors hover:text-espresso">
              Platform
            </a>
            <a href="#how" className="transition-colors hover:text-espresso">
              How it works
            </a>
          </nav>
          <Link href="/admin/login" className="admin-btn admin-btn-primary">
            Admin sign in
          </Link>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-40 right-[-10rem] h-[32rem] w-[32rem] rounded-full bg-caramel/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[-14rem] left-[-10rem] h-[28rem] w-[28rem] rounded-full bg-sage/10 blur-3xl"
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 py-16 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
            <div className="animate-rise">
              <p className="inline-flex items-center gap-2 rounded-full border border-line bg-cream px-3.5 py-1.5 text-[0.7rem] font-bold tracking-[0.16em] text-caramel-deep uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-caramel" />
                Multi-business booking platform
              </p>
              <h1 className="mt-6 font-serif text-[2.9rem] leading-[1.04] font-semibold tracking-tight text-ink sm:text-6xl">
                One platform.
                <br />
                Every salon, <em className="text-caramel-deep">beautifully booked.</em>
              </h1>
              <p className="mt-6 max-w-xl text-[1.02rem] leading-relaxed text-ink-soft">
                SalonFlow gives nail salons, hair salons and beauty studios a polished website, a real-time
                appointment booking system and a private dashboard to run the business — all without touching code.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <a href="#businesses" className="admin-btn admin-btn-primary !px-6 !py-3 !text-sm">
                  Explore demo businesses
                  <IconArrowRight className="h-4 w-4" />
                </a>
                <Link href="/admin/login" className="admin-btn admin-btn-secondary !px-6 !py-3 !text-sm">
                  Open the admin dashboard
                </Link>
              </div>
              <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-line pt-6">
                <div>
                  <dt className="text-[0.7rem] font-bold tracking-[0.12em] text-taupe uppercase">Businesses</dt>
                  <dd className="mt-1 font-serif text-3xl font-semibold text-ink">{businesses.length}</dd>
                </div>
                <div>
                  <dt className="text-[0.7rem] font-bold tracking-[0.12em] text-taupe uppercase">Booking</dt>
                  <dd className="mt-1 font-serif text-3xl font-semibold text-ink">24/7</dd>
                </div>
                <div>
                  <dt className="text-[0.7rem] font-bold tracking-[0.12em] text-taupe uppercase">Setup</dt>
                  <dd className="mt-1 font-serif text-3xl font-semibold text-ink">No code</dd>
                </div>
              </dl>
            </div>

            <div className="relative mx-auto w-full max-w-[30rem]">
              {featured ? (
                <Link
                  href={`/b/${featured.slug}`}
                  className="group relative block overflow-hidden rounded-[2rem] border border-line bg-cream shadow-pop"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={featured.heroImage || "/images/hero-studio-belle.webp"}
                      alt={`${featured.name} interior`}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
                    <div className="absolute right-5 bottom-5 left-5 text-white">
                      <p className="text-[0.68rem] font-bold tracking-[0.18em] uppercase opacity-85">Featured demo</p>
                      <p className="mt-1 font-serif text-3xl font-semibold">{featured.name}</p>
                      <p className="mt-1 text-sm text-white/85">
                        {featured.businessType} · {featured.city}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-5 py-4">
                    <div className="flex items-center gap-2">
                      {[featured.themePrimary, featured.themeAccent, featured.themeBackground, featured.themeText].map(
                        (color) => (
                          <span
                            key={color}
                            className="h-5 w-5 rounded-full border border-black/10"
                            style={{ backgroundColor: color }}
                          />
                        ),
                      )}
                      <span className="ml-1 text-xs font-semibold text-taupe">Its own theme</span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-espresso">
                      Visit site <IconArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              ) : null}
              {others[0] ? (
                <Link
                  href={`/b/${others[0].slug}`}
                  className="group absolute -top-6 -right-5 hidden w-52 overflow-hidden rounded-2xl border border-line bg-cream shadow-pop transition-transform hover:-translate-y-1 sm:block"
                >
                  <div className="relative aspect-[16/10] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={others[0].heroImage || "/images/hero-lumiere.webp"}
                      alt={`${others[0].name}`}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                    <p className="absolute bottom-2.5 left-3.5 font-serif text-lg font-semibold text-white">
                      {others[0].name}
                    </p>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-taupe">
                    <span>{others[0].businessType}</span>
                    <span className="text-espresso">Visit</span>
                  </div>
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        <section id="businesses" className="scroll-mt-24 border-y border-line bg-cream/70 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[0.7rem] font-bold tracking-[0.22em] text-caramel-deep uppercase">Live demo websites</p>
                <h2 className="mt-3 font-serif text-4xl font-semibold tracking-tight text-ink sm:text-[2.6rem]">
                  Two businesses, one installation
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
                  Each demo business has its own branding, services, prices, specialists, schedule, gallery and
                  bookings. All demo records are flagged in the database so they are clearly separated from real
                  customer data.
                </p>
              </div>
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-line bg-linen px-3.5 py-1.5 text-xs font-semibold text-taupe">
                <IconMapPin className="h-3.5 w-3.5" /> Prishtina, Kosovo · EUR
              </span>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {businesses.map((business) => (
                <article
                  key={business.id}
                  className="flex flex-col overflow-hidden rounded-[1.75rem] border border-line bg-cream shadow-soft"
                >
                  <Link href={`/b/${business.slug}`} className="group relative block aspect-[16/9] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={business.heroImage || "/images/hero-studio-belle.webp"}
                      alt={`${business.name} — ${business.businessType}`}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                    <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                      {business.isDemo ? (
                        <span className="rounded-full bg-cream/95 px-3 py-1 text-[0.65rem] font-bold tracking-[0.12em] text-espresso uppercase">
                          Demo business
                        </span>
                      ) : null}
                    </div>
                    <div className="absolute right-5 bottom-4 left-5 flex items-end justify-between gap-3 text-white">
                      <div>
                        <p className="text-[0.68rem] font-bold tracking-[0.16em] uppercase opacity-85">
                          {business.businessType}
                        </p>
                        <h3 className="mt-1 font-serif text-[2rem] leading-tight font-semibold">{business.name}</h3>
                      </div>
                      <span className="hidden items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm sm:inline-flex">
                        /b/{business.slug}
                      </span>
                    </div>
                  </Link>
                  <div className="flex flex-1 flex-col px-5 pt-5 pb-6 sm:px-6">
                    <p className="text-sm leading-relaxed text-ink-soft">{business.tagline}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-taupe">
                      <span className="inline-flex items-center gap-1.5">
                        <IconMapPin className="h-3.5 w-3.5" />
                        {business.address}, {business.city}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <PaletteDots business={business} />
                      </span>
                    </div>
                    <div className="mt-6 flex flex-wrap gap-2.5 pt-1">
                      <Link href={`/b/${business.slug}`} className="admin-btn admin-btn-primary !px-4 !py-2.5">
                        Visit website
                        <IconArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link href={`/b/${business.slug}/book`} className="admin-btn admin-btn-secondary !px-4 !py-2.5">
                        Book an appointment
                      </Link>
                      <Link
                        href="/admin/login"
                        className="admin-btn admin-btn-ghost !px-3.5 !py-2.5"
                        title={`Sign in to manage ${business.name}`}
                      >
                        Admin
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-24 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-[0.7rem] font-bold tracking-[0.22em] text-caramel-deep uppercase">Under the hood</p>
              <h2 className="mt-3 font-serif text-4xl font-semibold tracking-tight text-ink sm:text-[2.6rem]">
                A complete, working prototype
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                Every part of the journey is real: persistent SQLite storage, transactional booking rules, secure
                session-based admin accounts and editable content — not a static mockup.
              </p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => (
                <div key={feature.title} className="rounded-2xl border border-line bg-cream p-6 shadow-soft">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-sand text-espresso">
                    <feature.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-serif text-[1.45rem] leading-tight font-semibold text-ink">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-soft">{feature.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className="scroll-mt-24 border-t border-line bg-sand/60 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
              <div>
                <p className="text-[0.7rem] font-bold tracking-[0.22em] text-caramel-deep uppercase">How it works</p>
                <h2 className="mt-3 font-serif text-4xl font-semibold tracking-tight text-ink sm:text-[2.6rem]">
                  From blank template to booked calendar
                </h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
                  Adding another salon means adding configuration — a business record, theme, services, team and an
                  owner account — not rebuilding the website.
                </p>
                <Link href="/admin/login" className="admin-btn admin-btn-primary mt-7 !px-5 !py-3">
                  Try the admin dashboard
                  <IconArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <ol className="grid gap-4">
                {steps.map((step) => (
                  <li key={step.n} className="flex gap-5 rounded-2xl border border-line bg-cream p-5 sm:p-6">
                    <span className="font-serif text-3xl leading-none font-semibold text-caramel-deep">{step.n}</span>
                    <div>
                      <h3 className="font-serif text-xl font-semibold text-ink">{step.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-ink-soft">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-cream py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-espresso text-cream">
              <IconScissors className="h-4 w-4" />
            </span>
            <div>
              <p className="font-serif text-lg leading-none font-semibold text-ink">SalonFlow</p>
              <p className="mt-1 text-[0.7rem] font-semibold tracking-wide text-taupe">
                Salon booking & business platform — prototype
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-ink-soft">
            {businesses.map((business) => (
              <Link key={business.id} href={`/b/${business.slug}`} className="transition-colors hover:text-espresso">
                {business.name}
              </Link>
            ))}
            <Link href="/admin/login" className="transition-colors hover:text-espresso">
              Admin sign in
            </Link>
          </div>
        </div>
      </footer>
    </section>
  );
}

function PaletteDots({ business }: { business: { themePrimary: string; themeAccent: string; themeBackground: string } }) {
  return (
    <span className="flex items-center gap-1.5">
      {[business.themePrimary, business.themeAccent, business.themeBackground].map((color) => (
        <span
          key={color}
          className="h-4 w-4 rounded-full border border-black/10"
          style={{ backgroundColor: color }}
        />
      ))}
      <span className="ml-1">Signature palette</span>
    </span>
  );
}
