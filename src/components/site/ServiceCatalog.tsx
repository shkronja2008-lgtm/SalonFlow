"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatDuration, formatMoney } from "@/lib/format";
import type { Category, Service } from "@/lib/types";
import { IconClock, IconSearch, IconSparkles, IconUsers } from "@/components/icons";
import { useLang, useT } from "@/components/LangProvider";

interface ServiceCatalogProps {
  slug: string;
  currency: string;
  categories: Category[];
  services: Service[];
  staffOptions: { id: number; name: string; serviceIds: number[] }[];
}

export function ServiceCatalog({ slug, currency, categories, services, staffOptions }: ServiceCatalogProps) {
  const t = useT();
  const lang = useLang();
  const [activeCategory, setActiveCategory] = useState<number | "all">("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const map = new Map<number, number>();
    for (const service of services) map.set(service.categoryId, (map.get(service.categoryId) ?? 0) + 1);
    return map;
  }, [services]);

  const visibleCategories = categories.filter((category) => (counts.get(category.id) ?? 0) > 0);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return services.filter((service) => {
      if (activeCategory !== "all" && service.categoryId !== activeCategory) return false;
      if (!needle) return true;
      return (
        service.name.toLowerCase().includes(needle) ||
        service.description.toLowerCase().includes(needle) ||
        (service.categoryName ?? "").toLowerCase().includes(needle)
      );
    });
  }, [services, activeCategory, query]);

  const grouped = useMemo(() => {
    const groups: { category: Category; items: Service[] }[] = [];
    for (const category of visibleCategories) {
      const items = filtered.filter((service) => service.categoryId === category.id);
      if (items.length > 0) groups.push({ category, items });
    }
    return groups;
  }, [visibleCategories, filtered]);

  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label={t("Kategoritë e shërbimeve", "Service categories")}>
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === "all"}
            onClick={() => setActiveCategory("all")}
            className="site-btn site-btn-sm shrink-0"
            style={
              activeCategory === "all"
                ? { backgroundColor: "var(--brand-primary)", color: "#fff" }
                : { borderColor: "var(--_line-strong)", color: "var(--brand-primary)" }
            }
          >
            {t("Të gjitha shërbimet", "All services")}
            <span className="rounded-full px-1.5 py-0.5 text-[0.65rem] font-bold opacity-80">{services.length}</span>
          </button>
          {visibleCategories.map((category) => {
            const active = activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(category.id)}
                className="site-btn site-btn-sm shrink-0"
                style={
                  active
                    ? { backgroundColor: "var(--brand-primary)", color: "#fff" }
                    : { borderColor: "var(--_line-strong)", color: "var(--brand-primary)" }
                }
              >
                {category.name}
                <span className="rounded-full px-1.5 py-0.5 text-[0.65rem] font-bold opacity-80">
                  {counts.get(category.id) ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <label className="relative block w-full lg:w-72">
          <span className="sr-only">{t("Kërko shërbime", "Search services")}</span>
          <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 opacity-50" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("Kërko trajtime…", "Search treatments…")}
            className="site-input !rounded-full !py-2.5 !pl-10"
          />
        </label>
      </div>

      {grouped.length === 0 ? (
        <div className="site-panel mt-10 flex flex-col items-center px-6 py-14 text-center">
          <span
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--_tint-strong)" }}
          >
            <IconSparkles className="h-5 w-5" />
          </span>
          <h3 className="site-heading mt-4 text-2xl">{t("Asnjë shërbim nuk përputhet me kërkimin", "No services match your search")}</h3>
          <p className="mt-2 max-w-sm text-sm site-muted">
            {t(
              "Provoni një fjalë tjetër kyçe ose pastroni filtrat për të parë menunë e plotë.",
              "Try a different keyword or clear the filters to see the full menu.",
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveCategory("all");
            }}
            className="site-btn site-btn-outline site-btn-sm mt-5"
          >
            {t("Pastro filtrat", "Clear filters")}
          </button>
        </div>
      ) : (
        <div className="mt-10 space-y-14">
          {grouped.map(({ category, items }) => (
            <section key={category.id} aria-labelledby={`category-${category.id}`}>
              <div className="flex items-center gap-4">
                <h2 id={`category-${category.id}`} className="site-heading shrink-0 text-[1.9rem] sm:text-[2.2rem]">
                  {category.name}
                </h2>
                <span className="site-divider flex-1" />
                <span className="shrink-0 text-xs font-bold tracking-[0.12em] uppercase site-muted">
                  {items.length} {items.length === 1 ? t("shërbim", "service") : t("shërbime", "services")}
                </span>
              </div>

              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((service) => {
                  const eligible = staffOptions.filter((member) => member.serviceIds.includes(service.id));
                  return (
                    <article key={service.id} className="site-card group flex flex-col overflow-hidden">
                      <Link
                        href={`/b/${slug}/book?service=${service.id}`}
                        className="relative block aspect-[16/10] overflow-hidden"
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
                        <span className="site-chip absolute top-3.5 left-3.5 shadow-sm">{service.categoryName}</span>
                      </Link>
                      <div className="flex flex-1 flex-col p-5 sm:p-6">
                        <h3 className="font-serif text-[1.5rem] leading-tight font-semibold">{service.name}</h3>
                        <p className="mt-2 text-sm leading-relaxed site-muted">{service.description}</p>

                        {eligible.length > 0 ? (
                          <p className="mt-4 flex items-start gap-2 text-xs font-semibold site-muted">
                            <IconUsers className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-70" />
                            <span>
                              {t("Ofrohet nga", "Available with")} {eligible.map((member) => member.name).join(", ")}
                            </span>
                          </p>
                        ) : null}

                        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                          <div>
                            <p className="font-serif text-[1.6rem] leading-none font-semibold">
                              {formatMoney(service.priceCents, currency, lang)}
                            </p>
                            <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold site-muted">
                              <IconClock className="h-3.5 w-3.5" />
                              {formatDuration(service.durationMinutes, lang)}
                            </p>
                          </div>
                          <Link
                            href={`/b/${slug}/book?service=${service.id}`}
                            className="site-btn site-btn-primary site-btn-sm"
                            aria-label={`${t("Rezervo", "Book")} ${service.name}`}
                          >
                            {t("Rezervo tani", "Book now")}
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
