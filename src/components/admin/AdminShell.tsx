"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  IconCalendar,
  IconExternalLink,
  IconGrid,
  IconImage,
  IconLogout,
  IconMenu,
  IconPalette,
  IconScissors,
  IconStar,
  IconUsers,
  IconX,
} from "@/components/icons";
import { useT } from "@/components/LangProvider";
import { LangSwitcher } from "@/components/LangSwitcher";

export interface AdminShellProps {
  user: { name: string; email: string; role: string };
  business: { name: string; slug: string; businessType: string; logoImage: string; isDemo: boolean };
  children: ReactNode;
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function AdminShell({ user, business, children }: AdminShellProps) {
  const t = useT();
  const navItems = [
    { href: "/admin", label: t("Përmbledhje", "Overview"), icon: IconGrid, exact: true },
    { href: "/admin/appointments", label: t("Takimet", "Appointments"), icon: IconCalendar },
    { href: "/admin/services", label: t("Shërbimet", "Services"), icon: IconScissors },
    { href: "/admin/staff", label: t("Ekipi", "Team"), icon: IconUsers },
    { href: "/admin/gallery", label: t("Galeria", "Gallery"), icon: IconImage },
    { href: "/admin/website", label: t("Faqja", "Website"), icon: IconPalette },
    { href: "/admin/testimonials", label: t("Vlerësimet", "Reviews"), icon: IconStar },
  ];
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      // Cookie is cleared regardless once the session is destroyed server-side.
    }
    // Full reload so the client router cache is cleared with the session.
    window.location.replace("/admin/login");
  };

  const sidebar = (onNavigate?: () => void) => (
    <>
      <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-4">
        <Link href="/admin" onClick={onNavigate} className="flex items-center gap-2.5" aria-label={t("Admini i SalonFlow", "SalonFlow admin")}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-espresso text-cream">
            <IconScissors className="h-[18px] w-[18px]" />
          </span>
          <span className="font-serif text-[1.4rem] leading-none font-semibold tracking-tight text-ink">
            Salon<span className="text-caramel-deep">Flow</span>
          </span>
        </Link>
        <div className="flex items-center gap-1.5">
          <LangSwitcher className="text-ink-soft" />
          {onNavigate ? (
            <button
              type="button"
              onClick={onNavigate}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:bg-sand"
              aria-label={t("Mbyll menunë", "Close menu")}
            >
              <IconX className="h-4.5 w-4.5" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="mx-4 flex items-center gap-3 rounded-2xl border border-line bg-linen px-3 py-3">
        {business.logoImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={business.logoImage} alt="" className="h-10 w-10 shrink-0 rounded-full border border-line object-cover" />
        ) : (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-espresso font-serif text-base font-semibold text-cream">
            {initialsOf(business.name)}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-ink">{business.name}</p>
          <p className="truncate text-[0.7rem] font-semibold tracking-wide text-taupe uppercase">{business.businessType}</p>
        </div>
      </div>

      <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label={t("Paneli", "Dashboard")}>
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                active ? "bg-espresso text-cream" : "text-ink-soft hover:bg-sand hover:text-ink"
              }`}
            >
              <item.icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-caramel" : "text-taupe"}`} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-line px-4 py-4">
        {business.isDemo ? (
          <p className="mb-3 rounded-xl bg-sand px-3 py-2 text-[0.7rem] leading-relaxed text-taupe">
            <span className="font-bold text-caramel-deep">{t("Hapësirë demo.", "Demo workspace.")}</span>{" "}
            {t("Regjistrimet shembull të krijuara për demonstrim shënohen", "Sample records created for the demo are labelled")}{" "}
            <span className="font-bold">{t("Të dhëna demo", "Demo data")}</span>
            {t("; çdo gjë që shtoni ju është e dhënë reale e biznesit.", "; anything you add is real business data.")}
          </p>
        ) : null}
        <a
          href={`/b/${business.slug}`}
          target="_blank"
          rel="noreferrer"
          className="admin-btn admin-btn-secondary admin-btn-sm mb-2 w-full"
        >
          <IconExternalLink className="h-3.5 w-3.5" /> {t("Shiko faqen publike", "View public website")}
        </a>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-ink">{user.name}</p>
            <p className="truncate text-[0.68rem] text-taupe">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            className="admin-btn admin-btn-ghost admin-btn-sm shrink-0"
            title={t("Dilni", "Sign out")}
          >
            <IconLogout className="h-3.5 w-3.5" /> {signingOut ? "…" : t("Dilni", "Sign out")}
          </button>
        </div>
      </div>
    </>
  );

  // A <section> root rather than <div>: extensions that prepend <div> widgets to <body>
  // would otherwise be mistaken for this element by React's tag-based hydration.
  return (
    <section className="admin-shell flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-cream lg:flex">
        {sidebar()}
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-60 lg:hidden" role="dialog" aria-modal="true" aria-label={t("Menyja", "Menu")}>
          <button
            type="button"
            className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
            aria-label={t("Mbyll menunë", "Close menu")}
          />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[86vw] flex-col bg-cream shadow-pop">
            {sidebar(() => setDrawerOpen(false))}
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-cream/95 px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line-strong text-ink"
            aria-label={t("Hap menunë", "Open menu")}
            aria-expanded={drawerOpen}
          >
            <IconMenu className="h-5 w-5" />
          </button>
          <div className="flex min-w-0 items-center gap-2.5">
            {business.logoImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={business.logoImage} alt="" className="h-8 w-8 shrink-0 rounded-full border border-line object-cover" />
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-espresso font-serif text-sm font-semibold text-cream">
                {initialsOf(business.name)}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{business.name}</p>
              <p className="truncate text-[0.64rem] font-semibold tracking-wide text-taupe uppercase">{t("Paneli i administrimit", "Admin dashboard")}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <LangSwitcher className="text-ink-soft" />
            <a
              href={`/b/${business.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line-strong text-ink-soft"
              aria-label={t("Shiko faqen publike", "View public website")}
            >
              <IconExternalLink className="h-4 w-4" />
            </a>
          </div>
        </header>

        <main className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
        </main>
      </div>
    </section>
  );
}
