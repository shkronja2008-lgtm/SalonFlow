"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { DivIcon, LayerGroup, Map as LeafletMap, Marker } from "leaflet";
import { useT } from "@/components/LangProvider";
import { formatDistance, googleMapsDirectionsUrl, walkingEstimate } from "@/lib/geo";
import type { Translate } from "@/lib/i18n";
import { IconAlert, IconLoader, IconNavigation, IconWalk } from "@/components/icons";

type LeafletModule = typeof import("leaflet");

export interface SalonMapPoint {
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface ParkingMapPoint {
  id: number;
  name: string;
  address: string;
  lat: number;
  lng: number;
  priceLabel: string;
  availability: string;
  description: string;
  restrictions: string;
}

interface LocationMapProps {
  salon: SalonMapPoint;
  parking: ParkingMapPoint[];
  selectedId: number | null;
  onSelect: (id: number | null) => void;
}

interface MapHandles {
  L: LeafletModule;
  map: LeafletMap;
  routeLayer: LayerGroup;
  markers: Map<number, Marker>;
  parkingIcons: { idle: DivIcon; active: DivIcon };
  brand: string;
}

type RouteOutcome = "ready" | "approx";

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function externalLink(className: string, label: string, href: string): HTMLAnchorElement {
  const link = el("a", className, label);
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function buildSalonPopup(salon: SalonMapPoint, t: Translate): HTMLElement {
  const wrap = el("div");
  wrap.appendChild(el("strong", "sf-pop-title", salon.name));
  if (salon.address) wrap.appendChild(el("p", "sf-pop-address", salon.address));
  wrap.appendChild(
    externalLink(
      "sf-pop-link",
      t("Merr drejtimet", "Get directions"),
      googleMapsDirectionsUrl({ lat: salon.lat, lng: salon.lng }),
    ),
  );
  return wrap;
}

function buildParkingPopup(spot: ParkingMapPoint, salon: SalonMapPoint, t: Translate): HTMLElement {
  const wrap = el("div");
  wrap.appendChild(el("strong", "sf-pop-title", spot.name));
  if (spot.address) wrap.appendChild(el("p", "sf-pop-address", spot.address));

  const meta = el("div", "sf-pop-meta");
  if (spot.priceLabel) meta.appendChild(el("span", "sf-pop-chip", spot.priceLabel));
  const estimate = walkingEstimate(spot, salon);
  meta.appendChild(
    el(
      "span",
      "sf-pop-chip",
      `${formatDistance(estimate.meters)} · ${t(`${estimate.minutes} min në këmbë`, `${estimate.minutes} min walk`)}`,
    ),
  );
  wrap.appendChild(meta);

  if (spot.availability) wrap.appendChild(el("p", "sf-pop-line", spot.availability));
  if (spot.restrictions) wrap.appendChild(el("p", "sf-pop-line", spot.restrictions));
  wrap.appendChild(
    externalLink(
      "sf-pop-link",
      t("Shko te parkingu", "Navigate to parking"),
      googleMapsDirectionsUrl({ lat: spot.lat, lng: spot.lng }),
    ),
  );
  return wrap;
}

function isRoutePayload(data: unknown): data is { routes?: { geometry?: { coordinates?: [number, number][] } }[] } {
  return typeof data === "object" && data !== null;
}

export function LocationMap({ salon, parking, selectedId, onSelect }: LocationMapProps) {
  const t = useT();
  const { name: salonName, address: salonAddress, lat: salonLat, lng: salonLng } = salon;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handlesRef = useRef<MapHandles | null>(null);
  const onSelectRef = useRef(onSelect);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [tilesFailed, setTilesFailed] = useState(false);
  const [route, setRoute] = useState<{ forId: number; outcome: RouteOutcome } | null>(null);
  const routeStatus: "idle" | "loading" | RouteOutcome =
    selectedId === null ? "idle" : route && route.forId === selectedId ? route.outcome : "loading";

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    const state: { map: LeafletMap | null } = { map: null };

    const init = async () => {
      try {
        const leaflet = await import("leaflet");
        if (cancelled) return;
        const L = (leaflet as unknown as { default?: LeafletModule }).default ?? leaflet;
        const salonPoint: SalonMapPoint = {
          name: salonName,
          address: salonAddress,
          lat: salonLat,
          lng: salonLng,
        };

        const brand = getComputedStyle(container).getPropertyValue("--brand-primary").trim() || "#5b4636";

        const map = L.map(container, {
          center: [salonPoint.lat, salonPoint.lng],
          zoom: 16,
          scrollWheelZoom: false,
        });
        state.map = map;

        let loadedTiles = 0;
        const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        });
        tiles.on("tileload", () => {
          loadedTiles += 1;
          if (!cancelled && loadedTiles === 1) setTilesFailed(false);
        });
        tiles.on("tileerror", () => {
          if (!cancelled && loadedTiles === 0) setTilesFailed(true);
        });
        tiles.addTo(map);

        const salonIcon = L.divIcon({
          className: "sf-map-marker",
          html: '<span class="sf-map-pin"><span class="sf-map-pin-dot"></span></span>',
          iconSize: [36, 46],
          iconAnchor: [18, 44],
          tooltipAnchor: [0, -46],
          popupAnchor: [0, -42],
        });
        const salonMarker = L.marker([salonPoint.lat, salonPoint.lng], {
          icon: salonIcon,
          title: salonPoint.name,
          zIndexOffset: 500,
          keyboard: false,
        }).addTo(map);
        salonMarker.bindTooltip(el("span", undefined, salonPoint.name), {
          permanent: true,
          direction: "top",
          className: "sf-map-tooltip-wrap",
        });
        salonMarker.bindPopup(buildSalonPopup(salonPoint, t), {
          className: "sf-map-popup",
          maxWidth: 260,
          minWidth: 190,
          autoPanPadding: [24, 24],
        });

        const parkingIcons = {
          idle: L.divIcon({
            className: "sf-map-marker",
            html: '<span class="sf-map-parking">P</span>',
            iconSize: [32, 40],
            iconAnchor: [16, 36],
            popupAnchor: [0, -34],
          }),
          active: L.divIcon({
            className: "sf-map-marker",
            html: '<span class="sf-map-parking is-active">P</span>',
            iconSize: [32, 40],
            iconAnchor: [16, 36],
            popupAnchor: [0, -34],
          }),
        };

        const markers = new Map<number, Marker>();
        for (const spot of parking) {
          const marker = L.marker([spot.lat, spot.lng], {
            icon: parkingIcons.idle,
            title: spot.name,
            zIndexOffset: 100,
            riseOnHover: true,
          }).addTo(map);
          marker.bindPopup(buildParkingPopup(spot, salonPoint, t), {
            className: "sf-map-popup",
            maxWidth: 270,
            minWidth: 210,
            autoPanPadding: [24, 24],
          });
          marker.on("click", () => onSelectRef.current(spot.id));
          markers.set(spot.id, marker);
        }

        const routeLayer = L.layerGroup().addTo(map);
        handlesRef.current = { L, map, routeLayer, markers, parkingIcons, brand };
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    };

    void init();

    return () => {
      cancelled = true;
      handlesRef.current = null;
      if (state.map) {
        state.map.remove();
        state.map = null;
      }
    };
  }, [t, salonLat, salonLng, salonName, salonAddress, parking]);

  useEffect(() => {
    const handles = handlesRef.current;
    if (status !== "ready" || !handles) return;
    const { L, map, routeLayer, markers, parkingIcons, brand } = handles;
    routeLayer.clearLayers();

    const salonPoint: [number, number] = [salonLat, salonLng];
    for (const [id, marker] of markers) {
      marker.setIcon(id === selectedId ? parkingIcons.active : parkingIcons.idle);
    }

    if (parking.length === 0) {
      map.setView(salonPoint, 16);
      return;
    }

    const selected = selectedId === null ? null : (parking.find((spot) => spot.id === selectedId) ?? null);
    if (!selected) {
      const bounds: [number, number][] = [salonPoint];
      for (const spot of parking) {
        bounds.push([spot.lat, spot.lng]);
        L.polyline([[spot.lat, spot.lng], salonPoint], {
          color: brand,
          weight: 1.5,
          opacity: 0.45,
          dashArray: "3 7",
          interactive: false,
        }).addTo(routeLayer);
      }
      map.fitBounds(L.latLngBounds(bounds), { padding: [44, 44], maxZoom: 17 });
      return;
    }

    const target: [number, number] = [selected.lat, selected.lng];
    map.fitBounds(L.latLngBounds([salonPoint, target]), { padding: [56, 56], maxZoom: 17 });

    const provisional = L.polyline([target, salonPoint], {
      color: brand,
      weight: 3,
      opacity: 0.55,
      dashArray: "6 9",
      interactive: false,
    }).addTo(routeLayer);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);
    let cancelled = false;

    const url = `https://router.project-osrm.org/route/v1/foot/${selected.lng},${selected.lat};${salonLng},${salonLat}?overview=full&geometries=geojson`;
    fetch(url, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("route"))))
      .then((data: unknown) => {
        if (cancelled) return;
        const coords = isRoutePayload(data) ? data.routes?.[0]?.geometry?.coordinates : undefined;
        if (!Array.isArray(coords) || coords.length < 2) throw new Error("route");
        provisional.remove();
        L.polyline(
          coords.map(([lng, lat]) => [lat, lng] as [number, number]),
          {
            color: brand,
            weight: 4,
            opacity: 0.9,
            lineCap: "round",
            lineJoin: "round",
            interactive: false,
          },
        ).addTo(routeLayer);
        setRoute({ forId: selected.id, outcome: "ready" });
      })
      .catch(() => {
        if (!cancelled) setRoute({ forId: selected.id, outcome: "approx" });
      })
      .finally(() => {
        window.clearTimeout(timer);
      });

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [selectedId, status, parking, salonLat, salonLng, t]);

  return (
    <div className="sf-map relative isolate z-0 h-[24rem] overflow-hidden rounded-[1.5rem] border border-[var(--_line)] sm:h-[32rem]">
      <div
        ref={containerRef}
        className="h-full w-full"
        role="region"
        aria-label={t("Harta interaktive e lokacionit dhe parkimit", "Interactive map of the location and parking")}
      />

      {status === "loading" ? (
        <div className="absolute inset-0 z-[900] flex flex-col items-center justify-center gap-2.5 bg-[var(--brand-surface)] px-6 text-center">
          <IconLoader className="h-6 w-6 animate-spin" />
          <p className="text-sm font-semibold">{t("Po ngarkohet harta…", "Loading the map…")}</p>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="absolute inset-0 z-[900] flex flex-col items-center justify-center gap-2.5 bg-[var(--brand-surface)] px-6 text-center">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--_tint-strong)" }}
          >
            <IconAlert className="h-5 w-5" />
          </span>
          <p className="max-w-sm text-sm font-semibold">
            {t("Harta interaktive nuk u ngarkua.", "The interactive map could not be loaded.")}
          </p>
          <p className="max-w-sm text-xs leading-relaxed site-muted">
            {t(
              "Ju lutemi provoni përsëri, ose hapni lokacionin në Google Maps.",
              "Please try again, or open the location in Google Maps.",
            )}
          </p>
          <a
            href={googleMapsDirectionsUrl({ lat: salonLat, lng: salonLng })}
            target="_blank"
            rel="noopener noreferrer"
            className="site-btn site-btn-outline site-btn-sm mt-1"
          >
            <IconNavigation className="h-4 w-4" />
            {t("Hap në Google Maps", "Open in Google Maps")}
          </a>
        </div>
      ) : null}

      {status === "ready" && tilesFailed ? (
        <div
          role="status"
          className="absolute right-3 bottom-8 left-3 z-[850] flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed font-semibold shadow-lg"
          style={{ backgroundColor: "var(--brand-surface)", color: "var(--brand-text)" }}
        >
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {t(
            "Pllakat e OpenStreetMap nuk u ngarkuan, por markerat dhe rrugët shfaqen gjithsesi.",
            "OpenStreetMap tiles could not be loaded, but markers and routes are still shown.",
          )}
        </div>
      ) : null}

      {status === "ready" && selectedId !== null && routeStatus !== "idle" ? (
        <div className="sf-map-status" role="status" aria-live="polite">
          {routeStatus === "loading" ? (
            <IconLoader className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <IconWalk className="h-3.5 w-3.5" />
          )}
          {routeStatus === "loading"
            ? t("Po llogaritet rruga…", "Calculating route…")
            : routeStatus === "ready"
              ? t("Rruga në këmbë deri te studioja", "Walking route to the studio")
              : t("Vijë e drejtpërdrejtë (vlerësim)", "Direct line (estimate)")}
        </div>
      ) : null}
    </div>
  );
}
