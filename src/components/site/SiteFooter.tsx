import Link from "next/link";
import { dayShort, nowInTimeZone, phoneHref } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import type { Business, BusinessHours } from "@/lib/types";
import {
  IconClock,
  IconFacebook,
  IconInstagram,
  IconMail,
  IconMapPin,
  IconPhone,
} from "@/components/icons";

function formatTime(time: string): string {
  const [hours, minutes] = time.split(":");
  return minutes === "00" ? hours : time;
}

export async function SiteFooter({ business, hours }: { business: Business; hours: BusinessHours[] }) {
  const { lang, t } = await getI18n();
  const base = `/b/${business.slug}`;
  const todayDow = nowInTimeZone(business.timezone).dayOfWeek;
  const year = new Date().getFullYear();
  const socials = [
    { href: business.instagram, label: "Instagram", Icon: IconInstagram },
    { href: business.facebook, label: "Facebook", Icon: IconFacebook },
    { href: business.tiktok, label: "TikTok", Icon: IconGlobeTikTok },
  ].filter((item) => item.href);

  return (
    <footer className="site-footer mt-auto">
      <div className="site-container grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.25fr_0.65fr_1fr_1.1fr] lg:gap-8">
        <div>
          <Link href={base} className="flex items-center gap-3" aria-label={`${business.name} — ${t("kryefaqja", "home")}`}>
            {business.logoImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={business.logoImage}
                alt=""
                className="h-11 w-11 rounded-full border border-[var(--_line-strong)] object-cover"
              />
            ) : (
              <span
                className="flex h-11 w-11 items-center justify-center rounded-full font-serif text-xl font-semibold text-white"
                style={{ backgroundColor: "var(--brand-primary)" }}
                aria-hidden="true"
              >
                {business.name.trim().charAt(0).toUpperCase()}
              </span>
            )}
            <span>
              <span className="block font-serif text-[1.4rem] leading-none font-semibold">{business.name}</span>
              <span className="mt-1 block text-[0.64rem] font-bold tracking-[0.18em] uppercase site-muted">
                {business.businessType}
              </span>
            </span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed site-muted">{business.tagline}</p>
          {business.isDemo ? (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--_line)] px-3 py-1 text-[0.68rem] font-bold tracking-[0.1em] uppercase site-muted">
              {t("Faqe demo · përmbajtje shembull", "Demo website · sample content")}
            </p>
          ) : null}
          {socials.length > 0 ? (
            <div className="mt-5 flex items-center gap-2.5">
              {socials.map(({ href, label, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--_line-strong)] transition-colors hover:border-[var(--brand-primary)]"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          ) : null}
        </div>

        <div>
          <h2 className="text-[0.7rem] font-bold tracking-[0.18em] uppercase site-muted">{t("Eksploro", "Explore")}</h2>
          <ul className="mt-4 space-y-2.5 text-sm font-semibold">
            <li>
              <Link href={base} className="hover:underline">
                {t("Kryefaqja", "Home")}
              </Link>
            </li>
            <li>
              <Link href={`${base}/services`} className="hover:underline">
                {t("Shërbimet dhe çmimet", "Services & prices")}
              </Link>
            </li>
            <li>
              <Link href={`${base}/gallery`} className="hover:underline">
                {t("Punimet tona", "Our work")}
              </Link>
            </li>
            <li>
              <Link href={`${base}/about`} className="hover:underline">
                {t("Rreth nesh dhe ekipi", "About & team")}
              </Link>
            </li>
            <li>
              <Link href={`${base}/location`} className="hover:underline">
                {t("Lokacioni dhe parkingu", "Location & parking")}
              </Link>
            </li>
            <li>
              <Link href={`${base}/book`} className="hover:underline">
                {t("Rezervo termin", "Book an appointment")}
              </Link>
            </li>
            <li>
              <Link href={`${base}/manage`} className="hover:underline">
                {t("Menaxho rezervimin", "Manage a booking")}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="flex items-center gap-2 text-[0.7rem] font-bold tracking-[0.18em] uppercase site-muted">
            <IconClock className="h-3.5 w-3.5" /> {t("Orari i punës", "Opening hours")}
          </h2>
          <ul className="mt-4 space-y-1.5 text-sm">
            {hours.map((entry) => {
              const isToday = entry.dayOfWeek === todayDow;
              return (
                <li
                  key={entry.dayOfWeek}
                  className={`flex items-center justify-between gap-3 px-2.5 py-1.5 ${isToday ? "site-today" : ""}`}
                >
                  <span className={isToday ? "font-bold" : "site-muted"}>{dayShort(entry.dayOfWeek, lang)}</span>
                  <span className={isToday ? "font-bold" : ""}>
                    {entry.isClosed
                      ? t("Mbyllur", "Closed")
                      : `${formatTime(entry.openTime)} – ${formatTime(entry.closeTime)}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <h2 className="text-[0.7rem] font-bold tracking-[0.18em] uppercase site-muted">{t("Vizita dhe kontakti", "Visit & contact")}</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex gap-2.5">
              <IconMapPin className="mt-0.5 h-4 w-4 shrink-0 opacity-70" />
              <span>
                {business.address}
                {business.city ? `, ${business.city}` : ""}
              </span>
            </li>
            {business.phone ? (
              <li className="flex gap-2.5">
                <IconPhone className="mt-0.5 h-4 w-4 shrink-0 opacity-70" />
                <a href={phoneHref(business.phone)} className="hover:underline">
                  {business.phone}
                </a>
              </li>
            ) : null}
            {business.email ? (
              <li className="flex gap-2.5">
                <IconMail className="mt-0.5 h-4 w-4 shrink-0 opacity-70" />
                <a href={`mailto:${business.email}`} className="break-all hover:underline">
                  {business.email}
                </a>
              </li>
            ) : null}
          </ul>
          <div className="mt-5 flex flex-col gap-2">
            <Link href={`${base}/book`} className="site-btn site-btn-primary site-btn-sm">
              {t("Rezervo termin", "Book an appointment")}
            </Link>
            {business.mapsUrl ? (
              <a
                href={business.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="site-btn site-btn-outline site-btn-sm"
              >
                {t("Hap në hartë", "Open in maps")}
              </a>
            ) : null}
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--_line)]">
        <div className="site-container flex flex-col gap-2 py-5 text-xs site-muted sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {year} {business.name}. {t("Të gjitha të drejtat e rezervuara.", "All rights reserved.")}
          </span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link href={`${base}/manage`} className="hover:underline">
              {t("Anulo ose riplanifiko", "Cancel or reschedule")}
            </Link>
            <span>
              {t("Mundësuar nga", "Powered by")}{" "}
              <Link href="/" className="font-semibold hover:underline">
                SalonFlow
              </Link>
            </span>
          </span>
        </div>
      </div>
    </footer>
  );
}

function IconGlobeTikTok(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M14.5 4v9.2a3.8 3.8 0 1 1-3.2-3.76" />
      <path d="M14.5 4c.5 2.4 2.1 3.9 4.5 4.2" />
    </svg>
  );
}
