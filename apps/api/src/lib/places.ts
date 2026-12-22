export interface PlaceSearchResult {
  place_name: string;
  address: string;
  latitude: number;
  longitude: number;
}

export interface SearchPlacesOptions {
  lat?: number;
  lon?: number;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const DEFAULT_INDO_BIAS = { lat: -6.2088, lon: 106.8456 }; // Jakarta / Indonesia bias

interface ArcGisCandidate {
  address?: unknown;
  score?: unknown;
  location?: { x?: unknown; y?: unknown };
  attributes?: {
    PlaceName?: unknown;
    Place_addr?: unknown;
    Match_addr?: unknown;
  };
}

interface PhotonFeature {
  geometry?: { coordinates?: unknown };
  properties?: {
    name?: unknown;
    street?: unknown;
    housenumber?: unknown;
    district?: unknown;
    locality?: unknown;
    city?: unknown;
    county?: unknown;
    state?: unknown;
    country?: unknown;
    countrycode?: unknown;
  };
}

interface NominatimItem {
  name?: unknown;
  display_name?: unknown;
  lat?: unknown;
  lon?: unknown;
}

function isValidCoord(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function areNearDuplicates(a: PlaceSearchResult, b: PlaceSearchResult): boolean {
  const sameName =
    a.place_name.trim().toLowerCase() === b.place_name.trim().toLowerCase();
  const latDiff = Math.abs(a.latitude - b.latitude);
  const lonDiff = Math.abs(a.longitude - b.longitude);
  if (latDiff < 0.0008 && lonDiff < 0.0008) return true;
  if (sameName && latDiff < 0.004 && lonDiff < 0.004) return true;
  return false;
}

async function searchArcGisIndonesia(
  query: string,
  bias: { lat: number; lon: number },
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<PlaceSearchResult[]> {
  const params = new URLSearchParams({
    f: 'json',
    SingleLine: query,
    countryCode: 'IDN',
    maxLocations: '6',
    outFields: 'PlaceName,Place_addr,Match_addr',
    location: `${bias.lon},${bias.lat}`,
  });

  try {
    const res = await fetchImpl(
      `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?${params.toString()}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'PinDatePWA/1.0 (+https://pindate.pages.dev)',
        },
        signal: AbortSignal.timeout(timeoutMs),
      }
    );
    if (!res.ok) return [];

    const payload = (await res.json()) as { candidates?: unknown };
    if (!Array.isArray(payload.candidates)) return [];

    const list: PlaceSearchResult[] = [];
    for (const raw of payload.candidates as ArcGisCandidate[]) {
      const lat = Number(raw.location?.y);
      const lon = Number(raw.location?.x);
      if (!isValidCoord(lat, lon)) continue;

      const placeNameRaw =
        typeof raw.attributes?.PlaceName === 'string'
          ? raw.attributes.PlaceName.trim()
          : '';
      const matchAddr =
        typeof raw.attributes?.Match_addr === 'string'
          ? raw.attributes.Match_addr.trim()
          : typeof raw.address === 'string'
            ? raw.address.trim()
            : '';
      const placeAddr =
        typeof raw.attributes?.Place_addr === 'string'
          ? raw.attributes.Place_addr.trim()
          : '';

      const placeName =
        placeNameRaw || matchAddr.split(',')[0]?.trim() || query;
      const address = placeAddr || matchAddr || placeName;

      list.push({
        place_name: placeName,
        address,
        latitude: lat,
        longitude: lon,
      });
    }
    return list;
  } catch {
    return [];
  }
}

async function searchPhotonIndonesia(
  query: string,
  bias: { lat: number; lon: number },
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<PlaceSearchResult[]> {
  const params = new URLSearchParams({
    q: query,
    lat: String(bias.lat),
    lon: String(bias.lon),
    limit: '8',
  });

  try {
    const res = await fetchImpl(
      `https://photon.komoot.io/api/?${params.toString()}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'PinDatePWA/1.0 (+https://pindate.pages.dev)',
        },
        signal: AbortSignal.timeout(timeoutMs),
      }
    );
    if (!res.ok) return [];

    const payload = (await res.json()) as { features?: unknown };
    if (!Array.isArray(payload.features)) return [];

    const indoResults: PlaceSearchResult[] = [];
    const otherResults: PlaceSearchResult[] = [];

    for (const feat of payload.features as PhotonFeature[]) {
      const coords = feat.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const lon = Number(coords[0]);
      const lat = Number(coords[1]);
      if (!isValidCoord(lat, lon)) continue;

      const props = feat.properties ?? {};
      const name = typeof props.name === 'string' ? props.name.trim() : '';
      const street = typeof props.street === 'string' ? props.street.trim() : '';
      const house =
        typeof props.housenumber === 'string' ? props.housenumber.trim() : '';
      const streetFull = [street, house].filter(Boolean).join(' ');
      const area = [
        props.locality,
        props.district,
        props.city ?? props.county,
        props.state,
      ]
        .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        .map((x) => x.trim());

      const placeName = name || streetFull || area[0] || query;
      const addressParts = [streetFull, ...area].filter(
        (part) => part && part.toLowerCase() !== placeName.toLowerCase()
      );
      const address =
        addressParts.length > 0 ? addressParts.join(', ') : placeName;

      const entry: PlaceSearchResult = {
        place_name: placeName,
        address,
        latitude: lat,
        longitude: lon,
      };

      const cc =
        typeof props.countrycode === 'string'
          ? props.countrycode.toUpperCase()
          : '';
      if (cc === 'ID') {
        indoResults.push(entry);
      } else {
        otherResults.push(entry);
      }
    }

    return [...indoResults, ...otherResults.slice(0, 2)];
  } catch {
    return [];
  }
}

export async function searchPlacesNominatim(
  rawQuery: string,
  options: SearchPlacesOptions = {}
): Promise<PlaceSearchResult[]> {
  const query = rawQuery.trim();
  if (query.length < 2) return [];

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 4500;
  const bias = {
    lat:
      typeof options.lat === 'number' && Number.isFinite(options.lat)
        ? options.lat
        : DEFAULT_INDO_BIAS.lat,
    lon:
      typeof options.lon === 'number' && Number.isFinite(options.lon)
        ? options.lon
        : DEFAULT_INDO_BIAS.lon,
  };

  const [arcRes, photonRes] = await Promise.all([
    searchArcGisIndonesia(query, bias, fetchImpl, timeoutMs),
    searchPhotonIndonesia(query, bias, fetchImpl, timeoutMs),
  ]);

  const merged: PlaceSearchResult[] = [];
  for (const item of [...arcRes, ...photonRes]) {
    if (!merged.some((existing) => areNearDuplicates(existing, item))) {
      merged.push(item);
    }
    if (merged.length >= 6) return merged;
  }

  if (merged.length > 0) {
    return merged;
  }

  // Fallback terakhir ke Nominatim OpenStreetMap (prioritas Indonesia)
  const params = new URLSearchParams({
    format: 'jsonv2',
    limit: '5',
    addressdetails: '1',
    countrycodes: 'id',
    q: query,
  });

  try {
    const res = await fetchImpl(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'PinDatePWA/1.0 (+https://pindate.pages.dev)',
          'Accept-Language': 'id,en',
        },
        signal: AbortSignal.timeout(timeoutMs),
      }
    );

    if (!res.ok) return [];
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data)) return [];

    for (const raw of data as NominatimItem[]) {
      const lat = Number(raw.lat);
      const lon = Number(raw.lon);
      if (!isValidCoord(lat, lon)) continue;

      const displayName =
        typeof raw.display_name === 'string' ? raw.display_name.trim() : '';
      const explicitName =
        typeof raw.name === 'string' ? raw.name.trim() : '';
      const placeName =
        explicitName || displayName.split(',')[0]?.trim() || query;

      merged.push({
        place_name: placeName,
        address: displayName || placeName,
        latitude: lat,
        longitude: lon,
      });

      if (merged.length >= 6) break;
    }

    return merged;
  } catch {
    return [];
  }
}
