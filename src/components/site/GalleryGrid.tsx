"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { GALLERY_CATEGORIES, type GalleryItem } from "@/lib/types";
import { galleryCategoryLabel } from "@/lib/i18n-messages";
import { IconChevronLeft, IconChevronRight, IconImage, IconX } from "@/components/icons";
import { useLang, useT } from "@/components/LangProvider";

export function GalleryGrid({ items }: { items: GalleryItem[] }) {
  const t = useT();
  const lang = useLang();
  const categoryLabel = (category: string) => galleryCategoryLabel(category, lang);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const categories = useMemo(() => {
    const present = new Set(items.map((item) => item.category));
    const ordered: string[] = [];
    for (const category of GALLERY_CATEGORIES) {
      if (present.has(category)) ordered.push(category);
    }
    for (const category of present) {
      if (!ordered.includes(category)) ordered.push(category);
    }
    return ordered;
  }, [items]);

  const filtered = useMemo(
    () => (activeCategory === "all" ? items : items.filter((item) => item.category === activeCategory)),
    [items, activeCategory],
  );

  const close = useCallback(() => setLightboxIndex(null), []);
  const step = useCallback(
    (direction: 1 | -1) => {
      setLightboxIndex((current) => {
        if (current === null || filtered.length === 0) return current;
        return (current + direction + filtered.length) % filtered.length;
      });
    },
    [filtered.length],
  );

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [lightboxIndex, close, step]);

  const active = lightboxIndex !== null ? filtered[lightboxIndex] : null;

  return (
    <div>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label={t("Kategoritë e galerisë", "Gallery categories")}>
        <button
          type="button"
          role="tab"
          aria-selected={activeCategory === "all"}
          onClick={() => {
            setActiveCategory("all");
            setLightboxIndex(null);
          }}
          className="site-btn site-btn-sm shrink-0"
          style={
            activeCategory === "all"
              ? { backgroundColor: "var(--brand-primary)", color: "#fff" }
              : { borderColor: "var(--_line-strong)", color: "var(--brand-primary)" }
          }
        >
          {t("Të gjitha punimet", "All work")}
          <span className="rounded-full px-1.5 py-0.5 text-[0.65rem] font-bold opacity-80">{items.length}</span>
        </button>
        {categories.map((category) => {
          const activeTab = activeCategory === category;
          const count = items.filter((item) => item.category === category).length;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={activeTab}
              onClick={() => {
                setActiveCategory(category);
                setLightboxIndex(null);
              }}
              className="site-btn site-btn-sm shrink-0"
              style={
                activeTab
                  ? { backgroundColor: "var(--brand-primary)", color: "#fff" }
                  : { borderColor: "var(--_line-strong)", color: "var(--brand-primary)" }
              }
            >
              {categoryLabel(category)}
              <span className="rounded-full px-1.5 py-0.5 text-[0.65rem] font-bold opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="site-panel mt-10 flex flex-col items-center px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: "var(--_tint-strong)" }}>
            <IconImage className="h-5 w-5" />
          </span>
          <h3 className="site-heading mt-4 text-2xl">{t("Nuk ka ende foto në këtë kategori", "No photos in this category yet")}</h3>
          <p className="mt-2 max-w-sm text-sm site-muted">
            {t("Po shtojmë punime të reja rregullisht — kthehuni së shpejti.", "We are adding new work regularly — check back soon.")}
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:gap-5">
          {filtered.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxIndex(index)}
              className="group relative block overflow-hidden rounded-[1.25rem] text-left focus-visible:outline-offset-4"
              aria-label={`${t("Hap", "Open")} ${item.title} — ${categoryLabel(item.category)}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.imageUrl}
                alt={item.title}
                loading={index < 6 ? "eager" : "lazy"}
                className="aspect-[4/5] w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/5 to-transparent opacity-85 transition-opacity group-hover:opacity-100" />
              <div className="absolute right-3.5 bottom-3.5 left-3.5 text-white">
                <p className="text-[0.62rem] font-bold tracking-[0.16em] uppercase opacity-80">
                  {categoryLabel(item.category)}
                </p>
                <p className="mt-1 font-serif text-[1.15rem] leading-tight font-semibold sm:text-[1.3rem]">
                  {item.title}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {active && lightboxIndex !== null ? (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`${active.title} — ${t("foto", "image")} ${lightboxIndex + 1} ${t("nga", "of")} ${filtered.length}`}
          onClick={close}
        >
          <button
            type="button"
            onClick={close}
            className="absolute top-4 right-4 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 sm:top-6 sm:right-6"
            aria-label={t("Mbyll galerinë", "Close gallery")}
          >
            <IconX className="h-5 w-5" />
          </button>

          {filtered.length > 1 ? (
            <>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  step(-1);
                }}
                className="absolute top-1/2 left-3 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 sm:left-6 sm:h-12 sm:w-12"
                aria-label={t("Fotoja e mëparshme", "Previous image")}
              >
                <IconChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  step(1);
                }}
                className="absolute top-1/2 right-3 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 sm:right-6 sm:h-12 sm:w-12"
                aria-label={t("Fotoja tjetër", "Next image")}
              >
                <IconChevronRight className="h-5 w-5" />
              </button>
            </>
          ) : null}

          <figure className="flex max-h-full max-w-4xl flex-col items-center" onClick={(event) => event.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.imageUrl}
              alt={active.title}
              className="max-h-[72vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl sm:max-h-[76vh]"
            />
            <figcaption className="mt-4 text-center text-white">
              <p className="text-[0.66rem] font-bold tracking-[0.18em] uppercase text-white/65">
                {categoryLabel(active.category)} · {lightboxIndex + 1} / {filtered.length}
              </p>
              <p className="mt-1 font-serif text-xl font-semibold sm:text-2xl">{active.title}</p>
            </figcaption>
          </figure>
        </div>
      ) : null}
    </div>
  );
}
