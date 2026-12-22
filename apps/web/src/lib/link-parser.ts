import type { Platform } from '../types.ts';

export interface ParsedLink {
  url: string;
  platform: Platform;
}

const URL_PATTERN = /https:\/\/[^\s<>"']+/gi;
const TRAILING_PUNCTUATION = /[.,!?;:)\]}'"]+$/;

function classifyAllowedHost(hostname: string): Platform | null {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    return 'tiktok';
  }
  if (
    host === 'instagram.com' ||
    host.endsWith('.instagram.com') ||
    host === 'instagr.am'
  ) {
    return 'instagram';
  }
  return null;
}

export function extractSupportedLink(rawText: string): ParsedLink | null {
  if (!rawText) return null;

  const matches = rawText.match(URL_PATTERN);
  if (!matches) return null;

  for (const candidate of matches) {
    const cleaned = candidate.replace(TRAILING_PUNCTUATION, '');
    let parsed: URL;
    try {
      parsed = new URL(cleaned);
    } catch {
      continue;
    }

    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      continue;
    }

    const platform = classifyAllowedHost(parsed.hostname);
    if (!platform) continue;

    return {
      url: parsed.toString(),
      platform,
    };
  }

  return null;
}
