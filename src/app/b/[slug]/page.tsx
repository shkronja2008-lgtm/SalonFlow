import Link from "next/link";
import { notFound } from "next/navigation";
import { getBusinessBySlug, getBusinessHours, getGalleryItems, getServices, getStaff, getTestimonials } from "@/lib/businesses";
import { dayLabel, formatDuration, formatMoney, nowInTimeZone, phoneHref } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { galleryCategoryLabel } from "@/lib/i18n-messages";
import {
  IconArrowRight,
  IconCalendar,
  IconCheck,
  IconClock,
  IconFacebook,
  IconInstagram,
  IconMail,
  IconMapPin,
  IconPhone,
  IconSparkles,
  IconStar,
} from "@/components/icons";

export const dynamic = "force-dynamic";

function pickFeatured<T extends { categoryId: number }>(services: T[], limit = 4): T[] {
  const firstPerCategory: T[] = [];
  const seen = new Set<number>();
  for (const service of services) {
    if (!seen.has(service.categoryId)) {
      seen.add(service.categoryId);
      firstPerCategory.push(service);
    }
  }
  const chosen = firstPerCategory.slice(0, limit);
  if (chosen.length < limit) {
    for (const service of services) {
      if (chosen.length >= limit) break;
      if (!chosen.includes(service)) chosen.push(service);
    }
  }
  return services.filter((service) => chosen.includes(service));
}

export default async function BusinessHomePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { lang, t } = await getI18n();
  const business = getBusinessBySlug(slug);
  if (!business) notFound();

  const base = `/b/${business.slug}`;
  const [services, gallery, testimonials, hours, activeStaff] = await Promise.all([
    Promise.resolve(getServices(business.id, { activeOnly: true })),
    Promise.resolve(getGalleryItems(business.id)),
    Promise.resolve(getTestimonials(business.id, { activeOnly: true })),
    Promise.resolve(getBusinessHours(business.id)),
    Promise.resolve(getStaff(business.id, { activeOnly: true })),
  ]);
  const featured = pickFeatured(services, 4);
  const zoned = nowInTimeZone(business.timezone);
  const todayHours = hours.find((entry) => entry.dayOfWeek === zoned.dayOfWeek);
  const averageRating =
    testimonials.length > 0
      ? testimonials.reduce((sum, item) => sum + item.rating, 0) / testimonials.length
      : null;
  const socials = [
    { href: business.instagram, label: "Instagram", Icon: IconInstagram },
    { href: business.facebook, label: "Facebook", Icon: IconFacebook },
  ].filter((item) => item.href);

  return (
    <>
      {/* Hero */}
      <section className="relative isolate flex min-h-[34rem] items-end overflow-hidden lg:min-h-[38rem]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={business.heroImage || "/images/hero-studio-belle.webp"}
          alt={`${business.name} ${t("studio", "studio")}`}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="site-hero-overlay absolute inset-0" aria-hidden="true" />
        <div className="site-container relative z-10 pt-16 pb-12 sm:pb-16 lg:pt-24">
          <div className="max-w-2xl animate-rise">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-[0.68rem] font-bold tracking-[0.2em] text-white uppercase backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "var(--brand-accent)" }} />
              {business.heroEyebrow || business.businessType}
            </p>
            <h1 className="site-hero-title mt-5 font-serif text-[2.7rem] leading-[1.03] font-semibold tracking-tight sm:text-6xl lg:text-[4.1rem]">
              {business.heroTitle || business.name}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/88 sm:text-[1.05rem]">
              {business.tagline}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={`${base}/book`} className="site-btn site-btn-accent site-btn-lg">
                <IconCalendar className="h-[18px] w-[18px]" />
                {t("Rezervo termin", "Book an appointment")}
              </Link>
              <Link
                href={`${base}/services`}
                className="site-btn site-btn-lg border-white/50 text-white hover:bg-white/10"
              >
                {t("Shfleto shërbimet", "Explore services")}
                <IconArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/85">
              <span className="inline-flex items-center gap-2">
                <IconMapPin className="h-4 w-4" />
                {business.address}, {business.city}
              </span>
              <span className="inline-flex items-center gap-2">
                <IconClock className="h-4 w-4" />
                {todayHours && !todayHours.isClosed
                  ? `${t("Hapur sot", "Open today")} · ${todayHours.openTime}–${todayHours.closeTime}`
                  : t("Mbyllur sot · rezervo online në çdo kohë", "Closed today · book online anytime")}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Intro */}
      <section className="py-16 sm:py-24">
        <div className="site-container grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute -top-5 -left-5 hidden h-40 w-40 rounded-[2rem] sm:block"
              style={{ backgroundColor: "var(--brand-accent)", opacity: 0.28 }}
            />
            <div className="site-card relative overflow-hidden p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={business.aboutImage || "/images/about-studio-belle.webp"}
                alt={`${t("Brenda", "Inside")} ${business.name}`}
                className="aspect-[4/3] w-full rounded-[1.1rem] object-cover"
              />
            </div>
            {averageRating !== null ? (
              <div className="site-card absolute -right-2 -bottom-6 hidden items-center gap-3 px-4 py-3.5 sm:flex lg:-right-6">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: "var(--brand-primary)" }}
                >
                  <IconStar className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-serif text-xl leading-none font-semibold">{averageRating.toFixed(1)} / 5</p>
                  <p className="mt-1 text-[0.7rem] font-semibold tracking-wide site-muted">
                    {t("Të dashur nga klientët tanë", "Loved by our clients")}
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <div>
            <p className="site-eyebrow">{t("Mirë se vini në", "Welcome to")} {business.name}</p>
            <h2 className="site-heading mt-4 text-[2.1rem] sm:text-[2.75rem]">
              {business.aboutTitle || t("Një studio e ndërtuar rreth jush", "A studio built around you")}
            </h2>
            <p className="mt-5 text-[0.98rem] leading-relaxed whitespace-pre-line site-muted">
              {business.intro || business.tagline}
            </p>
            <div className="mt-7 flex flex-wrap gap-x-8 gap-y-4">
              <div>
                <p className="font-serif text-3xl font-semibold">{services.length}</p>
                <p className="mt-1 text-[0.72rem] font-bold tracking-[0.12em] uppercase site-muted">{t("Shërbime", "Services")}</p>
              </div>
              <div>
                <p className="font-serif text-3xl font-semibold">{activeStaff.length}</p>
                <p className="mt-1 text-[0.72rem] font-bold tracking-[0.12em] uppercase site-muted">{t("Specialistë", "Specialists")}</p>
              </div>
              <div>
                <p className="font-serif text-3xl font-semibold">{gallery.length}</p>
                <p className="mt-1 text-[0.72rem] font-bold tracking-[0.12em] uppercase site-muted">{t("Pamje në galeri", "Looks in gallery")}</p>
              </div>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`${base}/about`} className="site-btn site-btn-primary">
                {t("Historia dhe ekipi ynë", "Our story & team")}
              </Link>
              <Link href={`${base}/book`} className="site-btn site-btn-outline">
                {t("Rezervo termin", "Book an appointment")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured services */}
      {featured.length > 0 ? (
        <section className="py-16 sm:py-24" style={{ backgroundColor: "var(--brand-surface)" }}>
          <div className="site-container">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl">
                <p className="site-eyebrow">{t("Shërbimet e veçuara", "Featured services")}</p>
                <h2 className="site-heading mt-4 text-[2.1rem] sm:text-[2.7rem]">{t("Të krijuara me kujdes, të lehta për t’u rezervuar", "Carefully crafted, easy to book")}</h2>
                <p className="mt-3 text-sm leading-relaxed site-muted">
                  {t(
                    "Zgjidhni një trajtim karakteristik ose shfletoni menunë e plotë me çmimet dhe kohëzgjatjet.",
                    "Pick a signature treatment or browse the full menu with prices and durations.",
                  )}
                </p>
              </div>
              <Link href={`${base}/services`} className="site-btn site-btn-outline shrink-0">
                {t("Shiko katalogun e plotë", "View full catalogue")}
                <IconArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((service) => (
                <article key={service.id} className="site-card group flex flex-col overflow-hidden">
                  <Link
                    href={`${base}/book?service=${service.id}`}
                    className="relative block aspect-[4/3] overflow-hidden"
                    aria-label={`${t("Rezervo", "Book")} ${service.name}`}
                  >
                    {service.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={service.imageUrl}
                        alt={service.name}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
                      />
                    ) : (
                      <div
                        className="flex h-full w-full items-center justify-center"
                        style={{ backgroundColor: "var(--_tint-strong)" }}
                      >
                        <IconSparkles className="h-8 w-8 opacity-50" />
                      </div>
                    )}
                    <span className="site-chip absolute top-3.5 left-3.5 shadow-sm">
                      {service.categoryName || t("Shërbim", "Service")}
                    </span>
                  </Link>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-serif text-[1.4rem] leading-tight font-semibold">{service.name}</h3>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed site-muted">{service.description}</p>
                    <div className="mt-4 flex items-center justify-between gap-3 pt-1">
                      <div>
                        <p className="font-serif text-[1.35rem] leading-none font-semibold">
                          {formatMoney(service.priceCents, business.currency, lang)}
                        </p>
                        <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold site-muted">
                          <IconClock className="h-3.5 w-3.5" />
                          {formatDuration(service.durationMinutes, lang)}
                        </p>
                      </div>
                      <Link
                        href={`${base}/book?service=${service.id}`}
                        className="site-btn site-btn-primary site-btn-sm"
                        aria-label={`${t("Rezervo", "Book")} ${service.name}`}
                      >
                        {t("Rezervo", "Book")}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Gallery preview */}
      {gallery.length > 0 ? (
        <section className="py-16 sm:py-24">
          <div className="site-container">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl">
                <p className="site-eyebrow">{t("Punimet tona", "Our work")}</p>
                <h2 className="site-heading mt-4 text-[2.1rem] sm:text-[2.7rem]">{t("Pak frymëzim për vizitën tuaj", "A little inspiration for your visit")}</h2>
                <p className="mt-3 text-sm leading-relaxed site-muted">
                  {t(
                    "Rezultate të vërteta nga studioja — thonj, ngjyra, prerje, stilim dhe trajtime.",
                    "Real finishes from the studio — nails, colour, cuts, styling and treatments.",
                  )}
                </p>
              </div>
              <Link href={`${base}/gallery`} className="site-btn site-btn-outline shrink-0">
                {t("Hap galerinë", "Open gallery")}
                <IconArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:gap-4">
              {gallery.slice(0, 6).map((item) => (
                <Link
                  key={item.id}
                  href={`${base}/gallery`}
                  className="group relative block overflow-hidden rounded-[1.25rem]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="aspect-[4/5] w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent opacity-90 transition-opacity group-hover:opacity-100" />
                  <div className="absolute right-3.5 bottom-3.5 left-3.5 text-white">
                    <p className="text-[0.62rem] font-bold tracking-[0.16em] uppercase opacity-80">
                      {galleryCategoryLabel(item.category, lang)}
                    </p>
                    <p className="mt-1 font-serif text-[1.15rem] leading-tight font-semibold">{item.title}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Testimonials */}
      {testimonials.length > 0 ? (
        <section className="py-16 sm:py-24" style={{ backgroundColor: "var(--brand-surface)" }}>
          <div className="site-container">
            <div className="mx-auto max-w-2xl text-center">
              <p className="site-eyebrow justify-center">{t("Fjalët e klientëve", "Client love")}</p>
              <h2 className="site-heading mt-4 text-[2.1rem] sm:text-[2.7rem]">{t("Fjalë të mira nga karriget tona", "Kind words from our chairs")}</h2>
            </div>
            <div className="mt-11 grid gap-5 md:grid-cols-3">
              {testimonials.slice(0, 3).map((item) => (
                <figure key={item.id} className="site-card flex flex-col p-6 sm:p-7">
                  <div className="flex items-center gap-1" aria-label={`${item.rating} ${t("nga 5 yje", "out of 5 stars")}`}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <IconStar
                        key={index}
                        className="h-4 w-4"
                        style={{ color: index < item.rating ? "var(--brand-accent)" : "var(--_line-strong)" }}
                      />
                    ))}
                  </div>
                  <blockquote className="mt-4 flex-1 font-serif text-[1.28rem] leading-snug italic">
                    “{item.quote}”
                  </blockquote>
                  <figcaption className="mt-6 flex items-center gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                      style={{ backgroundColor: "var(--brand-primary)" }}
                      aria-hidden="true"
                    >
                      {item.authorName
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part[0]?.toUpperCase())
                        .join("")}
                    </span>
                    <span>
                      <span className="block text-sm font-bold">{item.authorName}</span>
                      {item.context ? <span className="block text-xs site-muted">{item.context}</span> : null}
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Hours & contact */}
      <section className="py-16 sm:py-24">
        <div className="site-container grid gap-6 lg:grid-cols-[1fr_1.05fr]">
          <div className="site-card p-6 sm:p-8">
            <p className="site-eyebrow">{t("Orari i punës", "Opening hours")}</p>
            <h2 className="site-heading mt-3 text-[1.9rem] sm:text-[2.2rem]">{t("Kur të na gjeni", "When to find us")}</h2>
            <ul className="mt-6 space-y-1">
              {hours.map((entry) => {
                const isToday = entry.dayOfWeek === zoned.dayOfWeek;
                return (
                  <li
                    key={entry.dayOfWeek}
                    className={`flex items-center justify-between gap-4 px-3 py-2.5 text-sm ${isToday ? "site-today" : ""}`}
                  >
                    <span className={isToday ? "font-bold" : "site-muted"}>
                      {dayLabel(entry.dayOfWeek, lang)}
                      {isToday ? <span className="ml-2 text-[0.65rem] font-bold tracking-widest uppercase">{t("Sot", "Today")}</span> : null}
                    </span>
                    <span className={isToday ? "font-bold" : ""}>
                      {entry.isClosed
                        ? t("Mbyllur", "Closed")
                        : `${entry.openTime} – ${entry.closeTime}`}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-5 text-xs leading-relaxed site-muted">
              {t(
                "Kohët e takimeve varen edhe nga orari i secilit specialist. Datat e mbylljes dhe pushimet trajtohen automatikisht kur rezervoni online.",
                "Appointment times also depend on each specialist's schedule. Closed dates and breaks are handled automatically when you book online.",
              )}
            </p>
          </div>

          <div className="site-card flex flex-col overflow-hidden">
            <div className="flex-1 p-6 sm:p-8">
              <p className="site-eyebrow">{t("Vizita dhe kontakti", "Visit & contact")}</p>
              <h2 className="site-heading mt-3 text-[1.9rem] sm:text-[2.2rem]">
                {t("Do të donim t’ju shihnim në", "We would love to see you in")} {business.city || t("studion tonë", "the studio")}
              </h2>
              <ul className="mt-6 space-y-4 text-sm">
                <li className="flex gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: "var(--_tint-strong)" }}
                  >
                    <IconMapPin className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-[0.68rem] font-bold tracking-[0.14em] uppercase site-muted">{t("Adresa", "Address")}</span>
                    <span className="mt-0.5 block font-semibold">
                      {business.address}
                      {business.city ? `, ${business.city}` : ""}
                    </span>
                  </span>
                </li>
                {business.phone ? (
                  <li className="flex gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: "var(--_tint-strong)" }}
                    >
                      <IconPhone className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-[0.68rem] font-bold tracking-[0.14em] uppercase site-muted">{t("Telefoni", "Phone")}</span>
                      <a href={phoneHref(business.phone)} className="mt-0.5 block font-semibold hover:underline">
                        {business.phone}
                      </a>
                    </span>
                  </li>
                ) : null}
                {business.email ? (
                  <li className="flex gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: "var(--_tint-strong)" }}
                    >
                      <IconMail className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-[0.68rem] font-bold tracking-[0.14em] uppercase site-muted">{t("Email", "Email")}</span>
                      <a href={`mailto:${business.email}`} className="mt-0.5 block font-semibold break-all hover:underline">
                        {business.email}
                      </a>
                    </span>
                  </li>
                ) : null}
              </ul>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link href={`${base}/book`} className="site-btn site-btn-primary">
                  <IconCalendar className="h-4 w-4" />
                  {t("Rezervo termin", "Book an appointment")}
                </Link>
                {business.mapsUrl ? (
                  <a
                    href={business.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="site-btn site-btn-outline"
                  >
                    {t("Merr drejtimet", "Get directions")}
                  </a>
                ) : null}
                <Link href={`${base}/location`} className="site-btn site-btn-outline">
                  <IconMapPin className="h-4 w-4" />
                  {t("Lokacioni & parkingu", "Location & parking")}
                </Link>
                {socials.map(({ href, label, Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--_line-strong)] transition-colors hover:border-[var(--brand-primary)]"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            </div>
            <div
              className="flex flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4 text-xs font-semibold sm:px-8"
              style={{ backgroundColor: "var(--_tint)" }}
            >
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-3.5 w-3.5" /> {t("Rezervim i menjëhershëm online", "Instant online booking")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-3.5 w-3.5" /> {t("Kërkesa të lehta për riplanifikim", "Easy reschedule requests")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-3.5 w-3.5" /> {t("Nuk kërkohet parapagesë", "No prepayment needed")}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="pb-16 sm:pb-24">
        <div className="site-container">
          <div
            className="relative overflow-hidden rounded-[2rem] px-6 py-12 text-center text-white sm:px-12 sm:py-16"
            style={{ backgroundColor: "var(--brand-primary)" }}
          >
            <div
              aria-hidden="true"
              className="absolute -top-24 -right-16 h-72 w-72 rounded-full opacity-20"
              style={{ backgroundColor: "var(--brand-accent)" }}
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-28 -left-20 h-72 w-72 rounded-full opacity-15"
              style={{ backgroundColor: "var(--brand-accent)" }}
            />
            <div className="relative mx-auto max-w-2xl">
              <p className="text-[0.68rem] font-bold tracking-[0.24em] uppercase" style={{ color: "var(--brand-accent)" }}>
                {t("Karrigia juaj ju pret", "Your chair is waiting")}
              </p>
              <h2 className="mt-4 font-serif text-[2.2rem] leading-tight font-semibold sm:text-[2.9rem]">
                {t("Gati për takimin tuaj të radhës?", "Ready for your next appointment?")}
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-white/80 sm:text-base">
                {t(
                  "Zgjidhni një shërbim, zgjidhni specialistin tuaj të preferuar dhe shikoni disponueshmërinë reale në sekonda.",
                  "Choose a service, pick your favourite specialist and see real availability in seconds.",
                )}
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link href={`${base}/book`} className="site-btn site-btn-accent site-btn-lg">
                  <IconCalendar className="h-[18px] w-[18px]" />
                  {t("Rezervo termin", "Book an appointment")}
                </Link>
                {business.phone ? (
                  <a href={phoneHref(business.phone)} className="site-btn site-btn-lg border-white/45 text-white hover:bg-white/10">
                    <IconPhone className="h-4 w-4" />
                    {business.phone}
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
