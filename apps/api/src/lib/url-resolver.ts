import type { Platform } from '../types.ts';

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const TRACKING_PARAMS = new Set([
  'igsh',
  'igshid',
  'is_from_webapp',
  'sender_device',
  '_r',
  '_t',
  'fbclid',
]);

export class InvalidLinkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidLinkError';
  }
}

export function detectAllowedPlatform(
  rawUrl: string
): { platform: Platform; url: URL } | null {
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

  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    return { platform: 'tiktok', url: parsed };
  }

  if (
    host === 'instagram.com' ||
    host.endsWith('.instagram.com') ||
    host === 'instagr.am'
  ) {
    return { platform: 'instagram', url: parsed };
  }

  return null;
}

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export function cleanCanonicalUrl(url: URL): string {
  const cleaned = new URL(url.toString());
  const host = cleaned.hostname.toLowerCase().replace(/\.$/, '');

  // Normalize mobile TikTok /v/<id>.html links into standard www.tiktok.com URLs
  if (host === 'm.tiktok.com') {
    const mobileVideoMatch = /^\/v\/(\d+)(?:\.html)?\/?$/i.exec(cleaned.pathname);
    if (mobileVideoMatch?.[1]) {
      return `https://www.tiktok.com/video/${mobileVideoMatch[1]}`;
    }
  }

  // Standard TikTok video/photo URLs carry many non-essential share query params
  // (u_code, sec_user_id, checksum, tt_from, etc.) that can break TikTok oEmbed.
  if (
    (host === 'tiktok.com' || host === 'www.tiktok.com' || host === 'm.tiktok.com') &&
    /^\/(?:@[^/]+\/)?(?:video|photo)\/\d+\/?$/i.test(cleaned.pathname)
  ) {
    cleaned.hostname = 'www.tiktok.com';
    cleaned.pathname = cleaned.pathname.replace(/\/+$/, '');
    cleaned.search = '';
    cleaned.hash = '';
    return cleaned.toString();
  }

  for (const key of Array.from(cleaned.searchParams.keys())) {
    if (key.toLowerCase().startsWith('utm_') || TRACKING_PARAMS.has(key.toLowerCase())) {
      cleaned.searchParams.delete(key);
    }
  }
  cleaned.hash = '';
  return cleaned.toString();
}

export interface ResolveCanonicalOptions {
  fetchImpl?: typeof fetch;
  maxHops?: number;
  timeoutMs?: number;
}

export async function resolveCanonicalUrl(
  rawUrl: string,
  options: ResolveCanonicalOptions = {}
): Promise<{ platform: Platform; originalUrl: string; canonicalUrl: string }> {
  const initial = detectAllowedPlatform(rawUrl);
  if (!initial) {
    throw new InvalidLinkError(
      'URL harus berasal dari TikTok atau Instagram (HTTPS).'
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const maxHops = options.maxHops ?? 5;
  const timeoutMs = options.timeoutMs ?? 5000;

  let currentUrl = initial.url;
  let currentPlatform = initial.platform;

  for (let hop = 0; hop < maxHops; hop++) {
    let response: Response;
    try {
      response = await fetchImpl(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': BROWSER_USER_AGENT,
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      // Hentikan penelusuran redirect jika jaringan/timeout bermasalah;
      // caller tetap dapat mengembalikan fallback menggunakan URL terakhir yang valid.
      break;
    }

    if (!REDIRECT_STATUSES.has(response.status)) {
      break;
    }

    const location = response.headers.get('Location');
    if (!location) {
      break;
    }

    let nextCandidate: string;
    try {
      nextCandidate = new URL(location, currentUrl).toString();
    } catch {
      throw new InvalidLinkError('Target redirect tidak valid.');
    }

    const next = detectAllowedPlatform(nextCandidate);
    if (!next) {
      throw new InvalidLinkError('Redirect menuju domain yang tidak diizinkan.');
    }

    currentUrl = next.url;
    currentPlatform = next.platform;
  }

  return {
    platform: currentPlatform,
    originalUrl: initial.url.toString(),
    canonicalUrl: cleanCanonicalUrl(currentUrl),
  };
}
