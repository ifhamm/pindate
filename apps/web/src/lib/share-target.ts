import { extractSupportedLink } from './link-parser.ts';

const PENDING_SHARE_KEY = 'pindate:pending_shared_url';

export function captureIncomingShareTarget(): string | null {
  const { pathname, search } = window.location;
  const params = new URLSearchParams(search);
  const hasShareParams =
    params.has('url') || params.has('text') || params.has('title');

  if (pathname !== '/share' && !hasShareParams) {
    return null;
  }

  const combined = [
    params.get('url') ?? '',
    params.get('text') ?? '',
    params.get('title') ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const parsed = extractSupportedLink(combined);

  try {
    window.history.replaceState({}, '', '/');
  } catch {
    // Abaikan jika replaceState dibatasi browser.
  }

  if (parsed) {
    try {
      window.sessionStorage.setItem(PENDING_SHARE_KEY, parsed.url);
    } catch {
      // Abaikan jika sessionStorage tidak tersedia.
    }
    return parsed.url;
  }

  return null;
}

export function consumePendingSharedUrl(): string | null {
  try {
    const value = window.sessionStorage.getItem(PENDING_SHARE_KEY);
    if (value) {
      window.sessionStorage.removeItem(PENDING_SHARE_KEY);
      return value;
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia.
  }
  return null;
}
