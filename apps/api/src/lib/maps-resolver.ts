import { searchPlacesNominatim } from './places.ts';

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export class InvalidMapsLinkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidMapsLinkError';
  }
}

export function isAllowedGoogleMapsUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;

  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  const path = parsed.pathname.toLowerCase();

  if (host === 'maps.app.goo.gl' || host === 'maps.google.com') {
    return parsed;
  }

  if (host === 'goo.gl' && path.startsWith('/maps')) {
    return parsed;
  }

  if (
    (host === 'google.com' || host.endsWith('.google.com')) &&
    path.startsWith('/maps')
  ) {
    return parsed;
  }

  return null;
}

function isValidCoordPair(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw.replace(/\+/g, ' ')).trim();
  } catch {
    return raw.replace(/\+/g, ' ').trim();
  }
}

export function extractCoordsAndPlaceFromMapsUrl(urlStr: string): {
  latitude: number | null;
  longitude: number | null;
  place_name: string | null;
} {
  let latitude: number | null = null;
  let longitude: number | null = null;
  let placeName: string | null = null;

  // Priority 1: Pin koordinat presisi (!3dlat!4dlng)
  const bangMatch = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(urlStr);
  if (bangMatch) {
    const lat = Number(bangMatch[1]);
    const lng = Number(bangMatch[2]);
    if (isValidCoordPair(lat, lng)) {
      latitude = lat;
      longitude = lng;
    }
  }

  // Priority 2: Query parameter koordinat (?q=lat,lng, ?ll=lat,lng, dst.)
  if (latitude === null || longitude === null) {
    const queryCoordMatch =
      /[?&](?:q|query|ll|destination|daddr)=(-?\d+(?:\.\d+)?)(?:%2C|,)\s*(-?\d+(?:\.\d+)?)/i.exec(
        urlStr
      );
    if (queryCoordMatch) {
      const lat = Number(queryCoordMatch[1]);
      const lng = Number(queryCoordMatch[2]);
      if (isValidCoordPair(lat, lng)) {
        latitude = lat;
        longitude = lng;
      }
    }
  }

  // Priority 3: Viewport kamera (/@lat,lng)
  if (latitude === null || longitude === null) {
    const atMatch = /\/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(urlStr);
    if (atMatch) {
      const lat = Number(atMatch[1]);
      const lng = Number(atMatch[2]);
      if (isValidCoordPair(lat, lng)) {
        latitude = lat;
        longitude = lng;
      }
    }
  }

  // Ekstraksi nama tempat dari /maps/place/<nama>/
  const placeMatch = /\/maps\/place\/([^/@?]+)/i.exec(urlStr);
  if (placeMatch?.[1]) {
    const decoded = safeDecode(placeMatch[1]);
    if (decoded && !/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(decoded)) {
      placeName = decoded;
    }
  }

  // Fallback nama tempat dari ?q=<nama>
  if (!placeName) {
    try {
      const parsed = new URL(urlStr);
      const qVal = (
        parsed.searchParams.get('q') ??
        parsed.searchParams.get('query') ??
        ''
      ).trim();
      if (qVal && !/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(qVal)) {
        placeName = qVal;
      }
    } catch {
      // Abaikan bila URL tidak valid.
    }
  }

  return { latitude, longitude, place_name: placeName };
}

export interface ResolveMapsResult {
  ok: true;
  google_maps_url: string;
  place_name: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  fallback: boolean;
}

export async function resolveGoogleMapsUrl(
  rawUrl: string,
  options: { fetchImpl?: typeof fetch; maxHops?: number; timeoutMs?: number } = {}
): Promise<ResolveMapsResult> {
  const initial = isAllowedGoogleMapsUrl(rawUrl);
  if (!initial) {
    throw new InvalidMapsLinkError(
      'URL harus berupa tautan Google Maps (HTTPS).'
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const maxHops = options.maxHops ?? 5;
  const timeoutMs = options.timeoutMs ?? 5000;

  let currentUrl = initial;

  for (let hop = 0; hop < maxHops; hop++) {
    let response: Response;
    try {
      response = await fetchImpl(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      break;
    }

    if (!REDIRECT_STATUSES.has(response.status)) {
      break;
    }

    const location = response.headers.get('Location');
    if (!location) break;

    let nextCandidate: string;
    try {
      nextCandidate = new URL(location, currentUrl).toString();
    } catch {
      throw new InvalidMapsLinkError('Target redirect Google Maps tidak valid.');
    }

    const next = isAllowedGoogleMapsUrl(nextCandidate);
    if (!next) {
      throw new InvalidMapsLinkError(
        'Redirect tautan menuju domain di luar Google Maps.'
      );
    }

    currentUrl = next;
  }

  const finalUrl = currentUrl.toString();
  const extracted = extractCoordsAndPlaceFromMapsUrl(finalUrl);

  let latitude = extracted.latitude;
  let longitude = extracted.longitude;
  let placeName = extracted.place_name;
  let address: string | null = null;

  if ((latitude === null || longitude === null) && placeName) {
    const geocoded = await searchPlacesNominatim(placeName, {
      fetchImpl,
      timeoutMs,
    });
    if (geocoded[0]) {
      latitude = geocoded[0].latitude;
      longitude = geocoded[0].longitude;
      address = geocoded[0].address;
      placeName = placeName || geocoded[0].place_name;
    }
  }

  return {
    ok: true,
    google_maps_url: finalUrl,
    place_name: placeName,
    address,
    latitude,
    longitude,
    fallback: latitude === null || longitude === null,
  };
}
