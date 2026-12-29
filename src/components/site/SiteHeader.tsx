"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { IconCalendar, IconMapPin, IconMenu, IconPhone, IconX } from "@/components/icons";
import { useT } from "@/components/LangProvider";
import { LangSwitcher } from "@/components/LangSwitcher";

export interface SiteHeaderProps {
  slug: string;
  name: string;
  businessType: string;
  logoImage: string;
  phone: string;
  address: string;
  city: string;
}

export function SiteHeader({ slug, name, businessType, logoImage, phone, address, city }: SiteHeaderProps) {
  const t = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const base = `/b/${slug}`;
  const links = [
    { href: "", label: t("Kryefaqja", "Home") },
    { href: "/services", label: t("Shërbimet", "Services") },
    { href: "/gallery", label: t("Galeria", "Gallery") },
    { href: "/location", label: t("Gjej nesh", "Find us") },
    { href: "/about", label: t("Rreth nesh", "About") },
    { href: "/manage", label: t("Rezervimi im", "Manage booking") },
  ];

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) => {
    const target = `${base}${href}`;
    if (href === "") return pathname === base || pathname === `${base}/`;
    return pathname === target || pathname.startsWith(`${target}/`);
  };

  return (
    <>
      <div className="site-topbar hidden sm:block">
        <div className="site-container flex h-9 items-center justify-between gap-4">
          <Link href={`${base}/location`} className="inline-flex min-w-0 items-center gap-1.5 truncate hover:underline">
            <IconMapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {address}
              {city ? `, ${city}` : ""}
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-5">
            {phone ? (
              <a href={`tel:${phone.replace(/\s+/g, "")}`} className="inline-flex items-center gap-1.5 hover:underline">
                <IconPhone className="h-3.5 w-3.5" />
                {phone}
              </a>
            ) : null}
            <span className="opacity-85">{t("Mund të vini edhe pa rezervim · Rekomandohet rezervimi", "Walk-ins welcome · Booking recommended")}</span>
          </div>
        </div>
      </div>

      <header className="site-header">
        <div className="site-container flex h-[4.4rem] items-center justify-between gap-3">
          <Link href={base} className="flex min-w-0 items-center gap-3" aria-label={`${name} — ${t("kryefaqja", "home")}`}>
            {logoImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoImage}
                alt=""
                className="h-11 w-11 shrink-0 rounded-full border border-[var(--_line-strong)] object-cover"
              />
            ) : (
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-serif text-xl font-semibold text-white"
                style={{ backgroundColor: "var(--brand-primary)" }}
                aria-hidden="true"
              >
                {name.trim().charAt(0).toUpperCase()}
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate font-serif text-[1.35rem] leading-none font-semibold">
                {name}
              </span>
              <span className="mt-1 block truncate text-[0.64rem] font-bold tracking-[0.18em] uppercase site-muted">
                {businessType}
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-4 lg:flex xl:gap-6" aria-label={t("Faqet e biznesit", "Business pages")}>
            {links.map((link) => (
              <Link
                key={link.href}
                href={`${base}${link.href}`}
                className="site-nav-link"
                data-active={isActive(link.href)}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <LangSwitcher />
            <Link href={`${base}/book`} className="site-btn site-btn-primary site-btn-sm hidden sm:inline-flex">
              <IconCalendar className="h-4 w-4" />
              {t("Rezervo termin", "Book an appointment")}
            </Link>
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--_line-strong)] lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? t("Mbyll menunë", "Close menu") : t("Hap menunë", "Open menu")}
            >
              {open ? <IconX className="h-5 w-5" /> : <IconMenu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {open ? (
          <div id="mobile-menu" className="border-t border-[var(--_line)] lg:hidden">
            <nav className="site-container flex flex-col py-3" aria-label={t("Navigimi celular", "Mobile navigation")}>
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={`${base}${link.href}`}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between rounded-xl px-2 py-3 text-[0.95rem] font-semibold"
                  style={{
                    backgroundColor: isActive(link.href) ? "var(--_tint-strong)" : "transparent",
                    color: isActive(link.href) ? "var(--brand-primary)" : "var(--brand-text)",
                  }}
                >
                  {link.label}
                </Link>
              ))}
              <div className="mt-3 flex flex-col gap-2 border-t border-[var(--_line)] pt-4">
                <Link href={`${base}/book`} onClick={() => setOpen(false)} className="site-btn site-btn-primary w-full">
                  <IconCalendar className="h-4 w-4" />
                  {t("Rezervo termin", "Book an appointment")}
                </Link>
                {phone ? (
                  <a href={`tel:${phone.replace(/\s+/g, "")}`} className="site-btn site-btn-outline w-full">
                    <IconPhone className="h-4 w-4" />
                    {t("Telefono", "Call")} {phone}
                  </a>
                ) : null}
              </div>
            </nav>
          </div>
        ) : null}
      </header>
    </>
  );
}
