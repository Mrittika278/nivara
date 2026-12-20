import type { GeoPoint, Shelter, Volunteer } from "../types/domain";

const CITY_COORDS: Record<string, GeoPoint> = {
  coimbatore: { lat: 11.0168, lng: 76.9558 },
  tiruppur: { lat: 11.1085, lng: 77.3411 },
  erode: { lat: 11.341, lng: 77.7172 },
  salem: { lat: 11.6643, lng: 78.146 },
  madurai: { lat: 9.9252, lng: 78.1198 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  pollachi: { lat: 10.6609, lng: 77.0048 },
  karur: { lat: 10.9601, lng: 78.0766 },
};

const CENTRE_COORDS: Record<string, GeoPoint> = {
  "coimbatore central": { lat: 11.0183, lng: 76.9725 },
  "tiruppur centre": { lat: 11.1075, lng: 77.3398 },
  "erode centre": { lat: 11.3428, lng: 77.7192 },
};

function hashOffset(seed: string, scale = 0.018): GeoPoint {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const latDelta = (((hash & 0xff) / 255) - 0.5) * scale;
  const lngDelta = ((((hash >> 8) & 0xff) / 255) - 0.5) * scale;
  return { lat: latDelta, lng: lngDelta };
}

export function resolveCityCoords(city: string): GeoPoint {
  const key = city.trim().toLowerCase();
  for (const [known, coords] of Object.entries(CITY_COORDS)) {
    if (key.includes(known)) return coords;
  }
  return CITY_COORDS.coimbatore;
}

export function resolveCentreCoords(centreName: string): GeoPoint {
  const key = centreName.trim().toLowerCase();
  if (CENTRE_COORDS[key]) return CENTRE_COORDS[key];
  const base = resolveCityCoords(centreName);
  const offset = hashOffset(centreName, 0.012);
  return { lat: base.lat + offset.lat, lng: base.lng + offset.lng };
}

export function resolveShelterCoords(shelter: Shelter): GeoPoint {
  if (typeof shelter.lat === "number" && typeof shelter.lng === "number") {
    return { lat: shelter.lat, lng: shelter.lng };
  }
  const base = resolveCityCoords(shelter.city);
  const offset = hashOffset(shelter.id + shelter.name, 0.025);
  return { lat: base.lat + offset.lat, lng: base.lng + offset.lng };
}

export function resolveVolunteerCoords(volunteer: Volunteer): GeoPoint {
  if (typeof volunteer.lat === "number" && typeof volunteer.lng === "number") {
    return { lat: volunteer.lat, lng: volunteer.lng };
  }
  const base = resolveCityCoords(volunteer.city);
  const offset = hashOffset(volunteer.id + volunteer.name, 0.022);
  return { lat: base.lat + offset.lat, lng: base.lng + offset.lng };
}

/**
 * Computes a slight curved route (with midpoint arc) between pickup and shelter
 * so map polylines look natural and legible.
 */
export function interpolateRoute(
  from: GeoPoint,
  to: GeoPoint,
  progress: number
): GeoPoint {
  const t = Math.max(0, Math.min(1, progress));
  const lat = from.lat + (to.lat - from.lat) * t;
  const lng = from.lng + (to.lng - from.lng) * t;
  // Subtle perpendicular curve peak at t=0.5
  const arc = Math.sin(t * Math.PI) * 0.012;
  return { lat: lat + arc, lng: lng - arc * 0.4 };
}

export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function estimateEtaMinutes(distanceKm: number, remainingFraction: number): number {
  const remainingKm = Math.max(0.5, distanceKm * Math.max(0.05, remainingFraction));
  // Average urban/regional relief van speed ~34 km/h
  return Math.max(2, Math.round((remainingKm / 34) * 60));
}
