export interface MetadataResult {
  title: string | null;
  author_name: string | null;
  thumbnail_url: string | null;
  fallback: boolean;
}

const FALLBACK_RESULT: MetadataResult = {
  title: null,
  author_name: null,
  thumbnail_url: null,
  fallback: true,
};

function cleanText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function cleanHttpsUrl(value: unknown): string | null {
  const text = cleanText(value);
  if (!text) return null;
  try {
    const parsed = new URL(text);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function getAttribute(tag: string, name: string): string | null {
  const pattern = new RegExp(
    `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + '`' + `]+))`,
    'i'
  );
  const match = pattern.exec(tag);
  const raw = match?.[1] ?? match?.[2] ?? match?.[3];
  return raw ? decodeHtmlEntities(raw).trim() : null;
}

export function parseOpenGraphMeta(html: string): {
  title: string | null;
  description: string | null;
  image: string | null;
} {
  let title: string | null = null;
  let description: string | null = null;
  let image: string | null = null;

  const metaTagPattern = /<meta\b[^>]*>/gi;
  let match: RegExpExecArray | null;

  while ((match = metaTagPattern.exec(html)) !== null) {
    const tag = match[0];
    const key = (
      getAttribute(tag, 'property') ??
      getAttribute(tag, 'name') ??
      ''
    ).toLowerCase();
    const content = cleanText(getAttribute(tag, 'content'));
    if (!content) continue;

    if (key === 'og:title' && !title) title = content;
    if (key === 'og:description' && !description) description = content;
    if (key === 'og:image' && !image) image = content;
  }

  return { title, description, image };
}

export async function fetchTikTokMetadata(
  canonicalUrl: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 5000
): Promise<MetadataResult> {
  try {
    const endpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(canonicalUrl)}`;
    const res = await fetchImpl(endpoint, {
      method: 'GET',
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      return { ...FALLBACK_RESULT };
    }

    const data = (await res.json()) as Record<string, unknown>;
    const title = cleanText(data.title);
    const author_name = cleanText(data.author_name);
    const thumbnail_url = cleanHttpsUrl(data.thumbnail_url);

    return {
      title,
      author_name,
      thumbnail_url,
      fallback: !(title || author_name || thumbnail_url),
    };
  } catch {
    return { ...FALLBACK_RESULT };
  }
}

export async function fetchInstagramMetadata(
  canonicalUrl: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 5000
): Promise<MetadataResult> {
  try {
    const res = await fetchImpl(canonicalUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: 'text/html,application/xhtml+xml',
        'User-Agent': 'Mozilla/5.0 (compatible; PinDateBot/1.0)',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      return { ...FALLBACK_RESULT };
    }

    const html = await res.text();
    const og = parseOpenGraphMeta(html);

    const isLoginWallTitle =
      !og.title ||
      /^instagram$/i.test(og.title) ||
      /^login\s*[•·\-]\s*instagram$/i.test(og.title);

    const thumbnail_url = cleanHttpsUrl(og.image);

    if (isLoginWallTitle && !thumbnail_url && !og.description) {
      return { ...FALLBACK_RESULT };
    }

    let author_name: string | null = null;
    let title: string | null = isLoginWallTitle ? null : og.title;

    if (title) {
      const igMatch = /^(.+?)\s+on\s+Instagram:\s*["“]?(.+?)["”]?$/s.exec(title);
      if (igMatch) {
        author_name = cleanText(igMatch[1]);
        title = cleanText(igMatch[2]);
      }
    }

    if (!title && og.description) {
      title = cleanText(og.description);
    }

    const fallback = !(title || thumbnail_url);
    return {
      title: fallback ? null : title,
      author_name: fallback ? null : author_name,
      thumbnail_url: fallback ? null : thumbnail_url,
      fallback,
    };
  } catch {
    return { ...FALLBACK_RESULT };
  }
}
