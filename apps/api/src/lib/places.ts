export interface PlaceSearchResult {
  place_name: string;
  address: string;
  latitude: number;
  longitude: number;
}

interface NominatimItem {
  name?: unknown;
  display_name?: unknown;
  lat?: unknown;
  lon?: unknown;
}

export interface SearchPlacesOptions {
  lat?: number;
  lon?: number;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export async function searchPlacesNominatim(
  rawQuery: string,
  options: SearchPlacesOptions = {}
): Promise<PlaceSearchResult[]> {
  const query = rawQuery.trim();
  if (query.length < 2) return [];

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 5000;

  const params = new URLSearchParams({
    format: 'jsonv2',
    limit: '5',
    addressdetails: '1',
    q: query,
  });

  if (
    typeof options.lat === 'number' &&
    Number.isFinite(options.lat) &&
    typeof options.lon === 'number' &&
    Number.isFinite(options.lon)
  ) {
    const delta = 0.25;
    params.set(
      'viewbox',
      `${options.lon - delta},${options.lat + delta},${options.lon + delta},${options.lat - delta}`
    );
  }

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

    const results: PlaceSearchResult[] = [];
    for (const raw of data as NominatimItem[]) {
      const lat = Number(raw.lat);
      const lon = Number(raw.lon);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        continue;
      }

      const displayName =
        typeof raw.display_name === 'string' ? raw.display_name.trim() : '';
      const explicitName =
        typeof raw.name === 'string' ? raw.name.trim() : '';
      const placeName =
        explicitName || displayName.split(',')[0]?.trim() || query;

      results.push({
        place_name: placeName,
        address: displayName || placeName,
        latitude: lat,
        longitude: lon,
      });

      if (results.length >= 5) break;
    }

    return results;
  } catch {
    return [];
  }
}
