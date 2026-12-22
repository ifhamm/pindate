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

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function isGenericTikTokTitle(title: string | null): boolean {
  if (!title) return true;
  const normalized = title.trim().toLowerCase();
  return (
    normalized === 'tiktok' ||
    normalized === 'tiktok - make your day' ||
    normalized === 'log in | tiktok' ||
    normalized === 'watch trending videos for you | tiktok'
  );
}

function parseTikTokRehydrationJson(html: string): MetadataResult | null {
  const scriptMatch =
    /<script\b[^>]*id=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script>/i.exec(
      html
    );
  if (!scriptMatch?.[1]) return null;

  try {
    const parsed = JSON.parse(scriptMatch[1]) as Record<string, unknown>;
    const defaultScope = parsed['__DEFAULT_SCOPE__'] as
      | Record<string, unknown>
      | undefined;
    const detail = (defaultScope?.['webapp.video-detail'] ??
      defaultScope?.['webapp.reflow.video.detail']) as
      | Record<string, unknown>
      | undefined;
    const itemInfo = detail?.['itemInfo'] as Record<string, unknown> | undefined;
    const itemStruct = itemInfo?.['itemStruct'] as
      | Record<string, unknown>
      | undefined;
    if (!itemStruct) return null;

    const title = cleanText(itemStruct['desc']);
    const author = itemStruct['author'] as Record<string, unknown> | undefined;
    const author_name =
      cleanText(author?.['uniqueId']) ?? cleanText(author?.['nickname']);

    const video = itemStruct['video'] as Record<string, unknown> | undefined;
    const imagePost = itemStruct['imagePost'] as
      | Record<string, unknown>
      | undefined;
    const images = Array.isArray(imagePost?.['images'])
      ? (imagePost['images'] as Array<Record<string, unknown>>)
      : [];
    const firstImageUrlList = (
      images[0]?.['imageURL'] as Record<string, unknown> | undefined
    )?.['urlList'];
    const firstPhotoThumb = Array.isArray(firstImageUrlList)
      ? firstImageUrlList.find((u) => typeof u === 'string')
      : null;

    const thumbnail_url =
      cleanHttpsUrl(video?.['cover']) ??
      cleanHttpsUrl(video?.['originCover']) ??
      cleanHttpsUrl(firstPhotoThumb);

    if (title || author_name || thumbnail_url) {
      return {
        title,
        author_name,
        thumbnail_url,
        fallback: false,
      };
    }
  } catch {
    return null;
  }

  return null;
}

export function parseTikTokHtmlMetadata(html: string): MetadataResult {
  const fromJson = parseTikTokRehydrationJson(html);
  if (fromJson) return fromJson;

  const og = parseOpenGraphMeta(html);
  let title = isGenericTikTokTitle(og.title) ? null : og.title;
  let author_name: string | null = null;

  if (title) {
    const onTikTokMatch = /^(.+?)\s+on\s+TikTok$/i.exec(title);
    if (onTikTokMatch) {
      author_name = cleanText(onTikTokMatch[1]);
      title = cleanText(og.description) ?? title;
    }
  } else if (og.description && !isGenericTikTokTitle(og.description)) {
    title = cleanText(og.description);
  }

  const thumbnail_url = cleanHttpsUrl(og.image);
  const fallback = !(title || author_name || thumbnail_url);

  return {
    title: fallback ? null : title,
    author_name: fallback ? null : author_name,
    thumbnail_url: fallback ? null : thumbnail_url,
    fallback,
  };
}

function buildTikTokOEmbedCandidates(
  canonicalUrl: string,
  originalUrl?: string
): string[] {
  const candidates: string[] = [];
  const pushUnique = (url: string | undefined) => {
    if (url && !candidates.includes(url)) {
      candidates.push(url);
    }
  };

  pushUnique(canonicalUrl);

  // TikTok oEmbed frequently rejects /photo/<id> URLs; trying /video/<id> works for many photo posts.
  if (/\/photo\/\d+/i.test(canonicalUrl)) {
    pushUnique(canonicalUrl.replace(/\/photo\/(\d+)/i, '/video/$1'));
  }

  if (originalUrl && originalUrl !== canonicalUrl) {
    pushUnique(originalUrl);
  }

  return candidates;
}

export async function fetchTikTokMetadata(
  canonicalUrl: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 5000,
  originalUrl?: string
): Promise<MetadataResult> {
  const candidates = buildTikTokOEmbedCandidates(canonicalUrl, originalUrl);

  for (const candidateUrl of candidates) {
    try {
      const endpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(candidateUrl)}`;
      const res = await fetchImpl(endpoint, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': BROWSER_USER_AGENT,
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!res.ok) continue;

      const data = (await res.json()) as Record<string, unknown>;
      const title = cleanText(data.title);
      const author_name = cleanText(data.author_name);
      const thumbnail_url = cleanHttpsUrl(data.thumbnail_url);

      if (title || author_name || thumbnail_url) {
        return {
          title,
          author_name,
          thumbnail_url,
          fallback: false,
        };
      }
    } catch {
      // Lanjut ke kandidat oEmbed berikutnya atau HTML fallback.
    }
  }

  // Fallback: ambil HTML halaman TikTok untuk membaca __UNIVERSAL_DATA_FOR_REHYDRATION__ atau OpenGraph.
  try {
    const res = await fetchImpl(canonicalUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'User-Agent': BROWSER_USER_AGENT,
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.ok) {
      const html = await res.text();
      return parseTikTokHtmlMetadata(html);
    }
  } catch {
    // Abaikan dan kembalikan fallback.
  }

  return { ...FALLBACK_RESULT };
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
