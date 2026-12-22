import type { Platform } from '../types.ts';

export interface ResolveLinkResult {
  platform: Platform;
  original_url: string;
  canonical_url: string;
  title: string | null;
  author_name: string | null;
  thumbnail_url: string | null;
  fallback: boolean;
}

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');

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
