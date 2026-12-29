export interface Coords {
  lat: number;
  lng: number;
}

export interface WalkingEstimate {
  meters: number;
  minutes: number;
}

// Straight-line distance is widened by a route factor so the estimate reads like
// a real walk around city blocks rather than "as the crow flies".
const WALK_ROUTE_FACTOR = 1.3;
const WALK_METERS_PER_MINUTE = 80;

export function isValidLat(value: number): boolean {
  return Number.isFinite(value) && value >= -90 && value <= 90;
}

export function isValidLng(value: number): boolean {
  return Number.isFinite(value) && value >= -180 && value <= 180;
}

export function haversineMeters(a: Coords, b: Coords): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadius = 6_371_000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function walkingEstimate(from: Coords, to: Coords): WalkingEstimate {
  const straight = haversineMeters(from, to);
  const meters = Math.max(10, Math.round((straight * WALK_ROUTE_FACTOR) / 10) * 10);
  const minutes = Math.max(1, Math.round(meters / WALK_METERS_PER_MINUTE));
  return { meters, minutes };
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/** Google Maps turn-by-turn navigation to a destination. */
export function googleMapsDirectionsUrl(dest: Coords, travelMode: "driving" | "walking" = "driving"): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}&travelmode=${travelMode}`;
}

export function googleMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function appleMapsUrl(dest: Coords | null, label: string): string {
  if (dest) return `https://maps.apple.com/?daddr=${dest.lat},${dest.lng}&q=${encodeURIComponent(label)}`;
  return `https://maps.apple.com/?q=${encodeURIComponent(label)}`;
}

export function osmMapUrl(dest: Coords | null, label: string): string {
  if (dest) return `https://www.openstreetmap.org/?mlat=${dest.lat}&mlon=${dest.lng}#map=17/${dest.lat}/${dest.lng}`;
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(label)}`;
}
