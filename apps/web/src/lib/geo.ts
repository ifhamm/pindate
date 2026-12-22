export interface Coordinates {
  latitude: number;
  longitude: number;
}

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return EARTH_RADIUS_KM * c;
}

export function formatDistance(km: number): string {
  if (!Number.isFinite(km) || km < 0) return '';
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

export function buildGoogleMapsPlaceUrl(
  coords: Coordinates,
  label?: string | null
): string {
  const latLng = `${coords.latitude},${coords.longitude}`;
  const params = new URLSearchParams({
    api: '1',
    query: label?.trim() ? `${label.trim()} ${latLng}` : latLng,
  });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function buildGoogleMapsDirectionsUrl(
  stops: Coordinates[],
  origin?: Coordinates | null
): string | null {
  if (stops.length === 0) return null;

  const destination = stops[stops.length - 1];
  const params = new URLSearchParams({
    api: '1',
    destination: `${destination.latitude},${destination.longitude}`,
    travelmode: 'driving',
  });

  if (stops.length === 1) {
    if (origin) {
      params.set('origin', `${origin.latitude},${origin.longitude}`);
    }
    return `https://www.google.com/maps/dir/?${params.toString()}`;
  }

  if (origin) {
    params.set('origin', `${origin.latitude},${origin.longitude}`);
    const waypoints = stops.slice(0, -1).map((s) => `${s.latitude},${s.longitude}`);
    if (waypoints.length > 0) {
      params.set('waypoints', waypoints.join('|'));
    }
  } else {
    params.set('origin', `${stops[0].latitude},${stops[0].longitude}`);
    const waypoints = stops.slice(1, -1).map((s) => `${s.latitude},${s.longitude}`);
    if (waypoints.length > 0) {
      params.set('waypoints', waypoints.join('|'));
    }
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
