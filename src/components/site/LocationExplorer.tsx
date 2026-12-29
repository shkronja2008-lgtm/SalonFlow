"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LocationMap, type ParkingMapPoint, type SalonMapPoint } from "@/components/site/LocationMap";
import {
  IconCheck,
  IconCopy,
  IconInfo,
  IconMapPin,
  IconNavigation,
  IconParking,
  IconPhone,
  IconWalk,
} from "@/components/icons";
import { useT } from "@/components/LangProvider";
import { phoneHref } from "@/lib/format";
import {
  appleMapsUrl,
  formatDistance,
  googleMapsDirectionsUrl,
  googleMapsSearchUrl,
  osmMapUrl,
  walkingEstimate,
} from "@/lib/geo";
import type { Translate } from "@/lib/i18n";

export interface LocationExplorerSalon {
  name: string;
  address: string;
  city: string;
  mapsUrl: string;
  phone: string;
  lat: number | null;
  lng: number | null;
  image: string;
  notes: string;
  privateParking: boolean;
  privateParkingSpaces: number | null;
  privateParkingNotes: string;
}

export interface LocationExplorerParking {
  id: number;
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
}

function priceLabel(spot: { isFree: boolean; priceInfo: string }, t: Translate): string {
  if (spot.isFree) return spot.priceInfo || t("Falas", "Free");
  return spot.priceInfo || t("Me pagesë", "Paid");
}

function legacyCopy(text: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 pt-0.5 text-[0.66rem] font-bold tracking-[0.12em] uppercase site-muted">{label}</dt>
      <dd className="text-right text-sm leading-snug font-semibold">{children}</dd>
    </div>
  );
}

export function LocationExplorer({
  salon,
  parking,
}: {
  salon: LocationExplorerSalon;
  parking: LocationExplorerParking[];
}) {
  const t = useT();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    },
    [],
  );

  const coords = salon.lat !== null && salon.lng !== null ? { lat: salon.lat, lng: salon.lng } : null;
  const fullAddress = [salon.address, salon.city].filter(Boolean).join(", ");
  const mapLabel = fullAddress ? `${salon.name}, ${fullAddress}` : salon.name;

  const directionsUrl: string | null = coords
    ? googleMapsDirectionsUrl(coords)
    : salon.mapsUrl || (fullAddress || salon.name ? googleMapsSearchUrl(mapLabel) : null);
  const googleUrl = salon.mapsUrl || (coords ? googleMapsSearchUrl(`${coords.lat},${coords.lng}`) : googleMapsSearchUrl(mapLabel));
  const appleUrl = appleMapsUrl(coords, mapLabel);
  const osmUrl = osmMapUrl(coords, mapLabel);

  const mapSalon: SalonMapPoint | null = coords
    ? { name: salon.name, address: fullAddress, lat: coords.lat, lng: coords.lng }
    : null;

  const mapParking: ParkingMapPoint[] = useMemo(
    () =>
      parking.map((spot) => ({
        id: spot.id,
        name: spot.name,
        address: spot.address,
        lat: spot.lat,
        lng: spot.lng,
        priceLabel: priceLabel(spot, t),
        availability: spot.availability,
        description: spot.description,
        restrictions: spot.restrictions,
      })),
    [parking, t],
  );

  const selected = selectedId === null ? null : (parking.find((spot) => spot.id === selectedId) ?? null);

  const copyAddress = async () => {
    const text = fullAddress || salon.name;
    let ok = false;
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok) ok = legacyCopy(text);
    if (!ok) return;
    setCopied(true);
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 2200);
  };

  const toggleRoute = (id: number) => {
    const next = selectedId === id ? null : id;
    setSelectedId(next);
    if (next !== null) {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => {
        document
          .getElementById("location-map")
          ?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      });
    }
  };

  return (
    <div className="space-y-14 sm:space-y-16">
      {/* Address, quick actions and entrance photo */}
      <section
        className={salon.image ? "grid gap-6 lg:grid-cols-[1.05fr_0.95fr]" : "grid gap-6"}
        aria-labelledby="location-address-heading"
      >
        <div className="site-card flex flex-col p-6 sm:p-8">
          <p className="site-eyebrow">{t("Vizita", "Visit")}</p>
          <h2 id="location-address-heading" className="site-heading mt-3 text-[2rem] sm:text-[2.3rem]">
            {t("Adresa e studios", "Our address")}
          </h2>

          <button
            type="button"
            onClick={() => void copyAddress()}
            className="group mt-5 flex w-full items-center gap-3 rounded-2xl border border-[var(--_line-strong)] px-4 py-3.5 text-left transition-colors hover:border-[var(--brand-primary)]"
            style={{ backgroundColor: "var(--_tint)" }}
            aria-label={t(`Kopjo adresën: ${fullAddress || salon.name}`, `Copy address: ${fullAddress || salon.name}`)}
          >
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: "var(--_tint-strong)" }}
            >
              <IconMapPin className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-serif text-[1.3rem] leading-snug font-semibold">
                {salon.address || t("Adresa do të publikohet së shpejti", "Address coming soon")}
              </span>
              {salon.city ? <span className="mt-0.5 block text-sm site-muted">{salon.city}</span> : null}
            </span>
            <span
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--_line-strong)] px-3 py-1.5 text-[0.66rem] font-bold tracking-[0.08em] uppercase transition-colors group-hover:border-[var(--brand-primary)]"
              style={{ color: copied ? "var(--brand-primary)" : "var(--brand-muted)" }}
            >
              {copied ? <IconCheck className="h-3.5 w-3.5" /> : <IconCopy className="h-3.5 w-3.5" />}
              {copied ? t("U kopjua", "Copied") : t("Kopjo", "Copy")}
            </span>
          </button>
          <span role="status" aria-live="polite" className="sr-only">
            {copied ? t("Adresa u kopjua në clipboard.", "Address copied to clipboard.") : ""}
          </span>
          <p className="mt-2 text-xs site-muted">
            {t(
              "Klikoni adresën për ta kopjuar, ose hapeni në aplikacionin tuaj të preferuar të hartave.",
              "Click the address to copy it, or open it in your favourite map app.",
            )}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {directionsUrl ? (
              <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="site-btn site-btn-primary">
                <IconNavigation className="h-4 w-4" />
                {t("Merr drejtimet", "Get directions")}
              </a>
            ) : null}
            {salon.phone ? (
              <a href={phoneHref(salon.phone)} className="site-btn site-btn-outline">
                <IconPhone className="h-4 w-4" />
                {t("Telefono", "Call")} {salon.phone}
              </a>
            ) : null}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[0.66rem] font-bold tracking-[0.14em] uppercase site-muted">
              {t("Hape në", "Open in")}
            </span>
            <a href={googleUrl} target="_blank" rel="noopener noreferrer" className="site-btn site-btn-outline site-btn-sm">
              Google Maps
            </a>
            <a href={appleUrl} target="_blank" rel="noopener noreferrer" className="site-btn site-btn-outline site-btn-sm">
              Apple Maps
            </a>
            <a href={osmUrl} target="_blank" rel="noopener noreferrer" className="site-btn site-btn-outline site-btn-sm">
              OpenStreetMap
            </a>
          </div>

          {salon.notes ? (
            <div className="mt-6 rounded-2xl border border-[var(--_line)] p-4" style={{ backgroundColor: "var(--_tint)" }}>
              <p className="flex items-center gap-2 text-[0.66rem] font-bold tracking-[0.14em] uppercase site-muted">
                <IconInfo className="h-4 w-4" /> {t("Si ta gjeni hyrjen", "Finding the entrance")}
              </p>
              <p className="mt-2 text-sm leading-relaxed whitespace-pre-line">{salon.notes}</p>
            </div>
          ) : null}
        </div>

        {salon.image ? (
          <figure className="site-card relative overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={salon.image}
              alt={t(`Hyrja e ${salon.name}`, `Entrance of ${salon.name}`)}
              className="h-64 w-full object-cover sm:h-80 lg:h-full lg:min-h-[24rem]"
              loading="lazy"
            />
            <figcaption
              className="absolute inset-x-3 bottom-3 flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold"
              style={{ backgroundColor: "color-mix(in srgb, var(--brand-surface) 90%, transparent)" }}
            >
              <IconMapPin className="h-3.5 w-3.5" />
              {t("Foto e hyrjes së dyqanit", "Shop exterior & entrance")}
            </figcaption>
          </figure>
        ) : null}
      </section>

      {/* Map */}
      <section id="location-map" className="scroll-mt-28" aria-labelledby="location-map-heading">
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="site-eyebrow">{t("Harta", "Map")}</p>
            <h2 id="location-map-heading" className="site-heading mt-3 text-[2rem] sm:text-[2.3rem]">
              {t("Studioja dhe parkingjet përreth", "The studio and parking nearby")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed site-muted">
              {t(
                "Shënuesi i studios tregon hyrjen. Klikoni një shënues “P” për të parë emrin, adresën, çmimin, disponueshmërinë dhe distancën në këmbë — dhe për të vizatuar rrugën deri te studioja.",
                "The studio pin marks the entrance. Click a “P” marker to see the name, address, price, availability and walking distance — and to draw the route to the studio.",
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-2">
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: "var(--brand-primary)" }}
                aria-hidden="true"
              >
                <IconMapPin className="h-3.5 w-3.5" />
              </span>
              {t("Studioja", "Studio")}
            </span>
            <span className="inline-flex items-center gap-2">
              <span
                className="flex h-6 w-6 items-center justify-center rounded-lg border-2 text-[0.68rem] font-extrabold"
                style={{
                  borderColor: "var(--brand-primary)",
                  color: "var(--brand-primary)",
                  backgroundColor: "var(--brand-surface)",
                }}
                aria-hidden="true"
              >
                P
              </span>
              {t("Parkingu", "Parking")}
            </span>
          </div>
        </div>

        {mapSalon ? (
          <div className="site-card p-3 sm:p-4">
            {selected ? (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
                <p className="text-sm font-semibold">
                  {t("Rruga deri te studioja nga", "Route to the studio from")}{" "}
                  <span style={{ color: "var(--brand-primary)" }}>{selected.name}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="site-btn site-btn-outline site-btn-sm"
                >
                  {t("Shfaq të gjitha parkingjet", "Show all parking")}
                </button>
              </div>
            ) : null}
            <LocationMap
              salon={mapSalon}
              parking={mapParking}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          </div>
        ) : (
          <div className="site-panel flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="flex items-start gap-3">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: "var(--_tint-strong)" }}
              >
                <IconMapPin className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-serif text-xl font-semibold">{t("Harta nuk është shtuar ende", "Map not added yet")}</h3>
                <p className="mt-1 max-w-xl text-sm leading-relaxed site-muted">
                  {t(
                    "Koordinatat e studios nuk janë vendosur ende, ndaj harta interaktive nuk shfaqet. Adresën mund ta hapni gjithsesi në Google Maps.",
                    "The studio coordinates have not been set yet, so the interactive map is hidden. You can still open the address in Google Maps.",
                  )}
                </p>
              </div>
            </div>
            {directionsUrl ? (
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="site-btn site-btn-primary site-btn-sm shrink-0"
              >
                <IconNavigation className="h-4 w-4" />
                {t("Hap në Google Maps", "Open in Google Maps")}
              </a>
            ) : null}
          </div>
        )}
      </section>

      {/* Parking */}
      <section aria-labelledby="parking-heading">
        <div className="mb-6 max-w-2xl">
          <p className="site-eyebrow">{t("Parkingu", "Parking")}</p>
          <h2 id="parking-heading" className="site-heading mt-3 text-[2rem] sm:text-[2.3rem]">
            {t("Ku të parkoni para vizitës", "Where to park before your visit")}
          </h2>
          <p className="mt-2 text-sm leading-relaxed site-muted">
            {t(
              "Parkingu privat i studios dhe parkingjet publike pranë nesh, me distancën në këmbë, çmimin, disponueshmërinë dhe rregullat e parkingut.",
              "The studio’s private parking and public car parks nearby, with walking distance, price, availability and parking rules.",
            )}
          </p>
        </div>

        <div className="site-card flex flex-col gap-4 p-6 sm:p-7">
          <div className="flex items-start gap-4">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: "var(--_tint-strong)" }}
            >
              <IconParking className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-serif text-xl font-semibold">{t("Parking privat", "Private parking")}</h3>
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-1 text-[0.64rem] font-bold tracking-[0.08em] uppercase"
                  style={
                    salon.privateParking
                      ? { backgroundColor: "var(--brand-primary)", color: "var(--brand-surface)" }
                      : { backgroundColor: "var(--_tint-strong)", color: "var(--brand-muted)" }
                  }
                >
                  {salon.privateParking ? t("Në dispozicion", "Available") : t("Nuk ofrohet", "Not available")}
                </span>
              </div>
              {salon.privateParking ? (
                <>
                  <p className="mt-1.5 text-sm leading-relaxed">
                    {salon.privateParkingSpaces !== null
                      ? t(
                          `${salon.privateParkingSpaces} ${salon.privateParkingSpaces === 1 ? "vend parkimi" : "vende parkimi"} të rezervuara për klientët.`,
                          `${salon.privateParkingSpaces} ${salon.privateParkingSpaces === 1 ? "parking space" : "parking spaces"} reserved for clients.`,
                        )
                      : t("Ka parking privat për klientët.", "Private parking is available for clients.")}
                  </p>
                  {salon.privateParkingNotes ? (
                    <p className="mt-2 text-sm leading-relaxed site-muted whitespace-pre-line">
                      {salon.privateParkingNotes}
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="mt-1.5 text-sm leading-relaxed site-muted">
                  {t(
                    "Ky biznes nuk ka parking privat. Shfletoni parkingjet publike pranë studios më poshtë.",
                    "This business does not have private parking. Browse the public parking near the studio below.",
                  )}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-7 flex items-center gap-3">
          <h3 className="text-[0.7rem] font-bold tracking-[0.16em] uppercase site-muted">
            {t("Parkingje publike pranë nesh", "Public parking nearby")}
          </h3>
          <span className="h-px flex-1" style={{ backgroundColor: "var(--_line)" }} />
        </div>

        {parking.length === 0 ? (
          <div className="site-panel mt-4 flex flex-col items-center px-6 py-12 text-center">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-full"
              style={{ backgroundColor: "var(--_tint-strong)" }}
            >
              <IconParking className="h-5 w-5" />
            </span>
            <h4 className="site-heading mt-4 text-2xl">
              {t("Informacioni i parkingut nuk është shtuar ende", "Parking information has not been added yet")}
            </h4>
            <p className="mt-2 max-w-md text-sm site-muted">
              {t(
                "Pronari i studios nuk ka publikuar ende parkingje publike pranë biznesit. Nëse keni pyetje për parkimin, na kontaktoni.",
                "The studio has not published any nearby public parking yet. If you have parking questions, get in touch.",
              )}
            </p>
            {salon.phone ? (
              <a href={phoneHref(salon.phone)} className="site-btn site-btn-outline site-btn-sm mt-5">
                <IconPhone className="h-4 w-4" />
                {t("Telefono", "Call")} {salon.phone}
              </a>
            ) : null}
          </div>
        ) : (
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            {parking.map((spot) => {
              const price = priceLabel(spot, t);
              const estimate = coords ? walkingEstimate(spot, coords) : null;
              const active = selectedId === spot.id;
              return (
                <article
                  key={spot.id}
                  className="site-card flex flex-col p-5 sm:p-6"
                  style={
                    active
                      ? {
                          borderColor: "var(--brand-primary)",
                          boxShadow: "0 0 0 1px var(--brand-primary), var(--_shadow)",
                        }
                      : undefined
                  }
                >
                  {spot.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={spot.imageUrl}
                      alt={t(`Parkingu: ${spot.name}`, `Parking: ${spot.name}`)}
                      className="mb-4 h-36 w-full rounded-2xl object-cover sm:h-40"
                      loading="lazy"
                    />
                  ) : null}

                  <div className="flex items-start gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold"
                      style={
                        active
                          ? { backgroundColor: "var(--brand-primary)", color: "var(--brand-surface)" }
                          : { backgroundColor: "var(--_tint-strong)", color: "var(--brand-primary)" }
                      }
                      aria-hidden="true"
                    >
                      P
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-serif text-[1.2rem] leading-tight font-semibold">{spot.name}</h4>
                        {spot.isDemo ? (
                          <span
                            className="rounded-full px-2 py-0.5 text-[0.6rem] font-bold tracking-[0.08em] uppercase"
                            style={{ backgroundColor: "var(--_tint-strong)", color: "var(--brand-muted)" }}
                          >
                            {t("Demo", "Demo")}
                          </span>
                        ) : null}
                      </div>
                      {spot.address ? (
                        <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed site-muted">
                          <IconMapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{spot.address}</span>
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {estimate ? (
                    <p
                      className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                      style={{ backgroundColor: "var(--_tint-strong)" }}
                    >
                      <IconWalk className="h-3.5 w-3.5" />
                      {formatDistance(estimate.meters)} ·{" "}
                      {t(`${estimate.minutes} min në këmbë`, `${estimate.minutes} min walk`)}
                    </p>
                  ) : null}

                  {spot.description ? (
                    <p className="mt-3 text-sm leading-relaxed site-muted">{spot.description}</p>
                  ) : null}

                  <div className="mt-auto">
                    <dl className="mt-4 space-y-2 border-t border-[var(--_line)] pt-4">
                      <InfoRow label={t("Çmimi", "Price")}>{price}</InfoRow>
                      {spot.availability ? (
                        <InfoRow label={t("Disponueshmëria", "Availability")}>{spot.availability}</InfoRow>
                      ) : null}
                      {spot.restrictions ? (
                        <InfoRow label={t("Rregullat", "Restrictions")}>{spot.restrictions}</InfoRow>
                      ) : null}
                    </dl>

                    <div className="mt-5 flex flex-wrap items-center gap-2.5">
                      <a
                        href={googleMapsDirectionsUrl({ lat: spot.lat, lng: spot.lng })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="site-btn site-btn-primary site-btn-sm"
                      >
                        <IconNavigation className="h-4 w-4" />
                        {t("Shko te parkingu", "Navigate to parking")}
                      </a>
                      {coords ? (
                        <button
                          type="button"
                          onClick={() => toggleRoute(spot.id)}
                          aria-pressed={active}
                          className="site-btn site-btn-outline site-btn-sm"
                        >
                          <IconWalk className="h-4 w-4" />
                          {active ? t("Fshih rrugën", "Hide route") : t("Shfaq rrugën", "Show route")}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
