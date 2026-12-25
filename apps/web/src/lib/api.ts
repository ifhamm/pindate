import type { ItemCategory, PlaceCandidate, Platform } from '../types.ts';
import type { Coordinates } from './geo.ts';

export interface EnrichItemResult {
  ai_enabled: boolean;
  fallback: boolean;
  clean_title: string | null;
  description: string | null;
  category: ItemCategory | null;
  place: PlaceCandidate | null;
  error?: string | null;
}

export interface ResolveLinkResult {
  platform: Platform;
  original_url: string;
  canonical_url: string;
  title: string | null;
  author_name: string | null;
  thumbnail_url: string | null;
  fallback: boolean;
}

export interface ResolveMapsResult {
  google_maps_url: string;
  place_name: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  fallback: boolean;
}

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');

export function buildThumbnailProxyUrl(
  sourceUrl: string | null | undefined
): string | null {
  const trimmed = sourceUrl?.trim();
  if (!apiBaseUrl || !trimmed) return null;
  return `${apiBaseUrl}/api/thumbnail?url=${encodeURIComponent(trimmed)}`;
}

export async function resolveLinkMetadata(
  url: string,
  accessToken: string | undefined,
  fallbackPlatform: Platform
): Promise<ResolveLinkResult> {
  const fallback: ResolveLinkResult = {
    platform: fallbackPlatform,
    original_url: url,
    canonical_url: url,
    title: null,
    author_name: null,
    thumbnail_url: null,
    fallback: true,
  };

  if (!apiBaseUrl || !accessToken) {
    return fallback;
  }

  try {
    const res = await fetch(`${apiBaseUrl}/api/resolve-link`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ url }),
    });

    if (!res.ok) {
      return fallback;
    }

    const data = (await res.json()) as Partial<ResolveLinkResult>;
    return {
      platform: data.platform === 'instagram' ? 'instagram' : fallbackPlatform,
      original_url:
        typeof data.original_url === 'string' ? data.original_url : url,
      canonical_url:
        typeof data.canonical_url === 'string' ? data.canonical_url : url,
      title: typeof data.title === 'string' ? data.title : null,
      author_name:
        typeof data.author_name === 'string' ? data.author_name : null,
      thumbnail_url:
        typeof data.thumbnail_url === 'string' ? data.thumbnail_url : null,
      fallback: Boolean(data.fallback),
    };
  } catch {
    return fallback;
  }
}

export async function searchPlaces(
  query: string,
  accessToken: string | undefined,
  biasCoords?: Coordinates | null
): Promise<PlaceCandidate[]> {
  const trimmed = query.trim();
  if (!apiBaseUrl || !accessToken || trimmed.length < 2) {
    return [];
  }

  const params = new URLSearchParams({ q: trimmed });
  if (biasCoords) {
    params.set('lat', String(biasCoords.latitude));
    params.set('lon', String(biasCoords.longitude));
  }

  try {
    const res = await fetch(`${apiBaseUrl}/api/places/search?${params.toString()}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: PlaceCandidate[] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
}

export async function resolveGoogleMapsLink(
  url: string,
  accessToken: string | undefined
): Promise<ResolveMapsResult> {
  const fallback: ResolveMapsResult = {
    google_maps_url: url.trim(),
    place_name: null,
    address: null,
    latitude: null,
    longitude: null,
    fallback: true,
  };

  if (!apiBaseUrl || !accessToken) {
    return fallback;
  }

  try {
    const res = await fetch(`${apiBaseUrl}/api/resolve-maps`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ url }),
    });

    if (!res.ok) {
      return fallback;
    }

    const data = (await res.json()) as Partial<ResolveMapsResult>;
    return {
      google_maps_url:
        typeof data.google_maps_url === 'string'
          ? data.google_maps_url
          : fallback.google_maps_url,
      place_name: typeof data.place_name === 'string' ? data.place_name : null,
      address: typeof data.address === 'string' ? data.address : null,
      latitude: typeof data.latitude === 'number' ? data.latitude : null,
      longitude: typeof data.longitude === 'number' ? data.longitude : null,
      fallback: Boolean(data.fallback),
    };
  } catch {
    return fallback;
  }
}

export async function enrichItemWithAI(
  input: {
    title?: string | null;
    author_name?: string | null;
    url?: string | null;
    notes?: string | null;
    coords?: Coordinates | null;
  },
  accessToken: string | undefined
): Promise<EnrichItemResult> {
  const fallback: EnrichItemResult = {
    ai_enabled: false,
    fallback: true,
    clean_title: null,
    description: null,
    category: null,
    place: null,
  };

  if (!apiBaseUrl || !accessToken) {
    return fallback;
  }

  try {
    const res = await fetch(`${apiBaseUrl}/api/ai/enrich-item`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        title: input.title ?? null,
        author_name: input.author_name ?? null,
        url: input.url ?? null,
        notes: input.notes ?? null,
        lat: input.coords?.latitude,
        lon: input.coords?.longitude,
      }),
    });

    if (!res.ok) return fallback;
    const data = (await res.json()) as Partial<EnrichItemResult>;
    return {
      ai_enabled: Boolean(data.ai_enabled),
      fallback: Boolean(data.fallback),
      clean_title: typeof data.clean_title === 'string' ? data.clean_title : null,
      description: typeof data.description === 'string' ? data.description : null,
      category: data.category ?? null,
      place: data.place ?? null,
      error: typeof data.error === 'string' ? data.error : null,
    };
  } catch {
    return fallback;
  }
}
