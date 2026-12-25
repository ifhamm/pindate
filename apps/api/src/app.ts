import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  enrichItemWithGemini,
  expandIndonesianPlaceWithGemini,
} from './lib/gemini.ts';
import { InvalidMapsLinkError, resolveGoogleMapsUrl } from './lib/maps-resolver.ts';
import { fetchInstagramMetadata, fetchTikTokMetadata } from './lib/metadata.ts';
import { searchPlacesNominatim } from './lib/places.ts';
import {
  InvalidLinkError,
  detectAllowedPlatform,
  resolveCanonicalUrl,
} from './lib/url-resolver.ts';
import { requireSupabaseAuth } from './middleware/auth.ts';
import type { AppVariables, Bindings, ResolveLinkResponse } from './types.ts';

function parseAllowedOrigins(raw?: string): string[] {
  const list = (raw ?? '')
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return list.length > 0 ? list : ['http://localhost:5173'];
}

export function createApp(options: { fetchImpl?: typeof fetch } = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const app = new Hono<{ Bindings: Bindings; Variables: AppVariables }>();

  app.use(
    '/api/*',
    cors({
      origin: (origin, c) => {
        if (!origin) return null;
        const normalized = origin.replace(/\/+$/, '');
        const allowed = parseAllowedOrigins(c.env?.ALLOWED_ORIGINS);
        return allowed.includes(normalized) ? origin : null;
      },
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86400,
    })
  );

  app.get('/api/health', (c) => {
    return c.json({
      ok: true,
      service: 'pindate-api',
    });
  });

  app.post('/api/resolve-link', requireSupabaseAuth(fetchImpl), async (c) => {
    let body: { url?: unknown };
    try {
      body = (await c.req.json()) as { url?: unknown };
    } catch {
      return c.json({ ok: false, error: 'Body JSON tidak valid.' }, 400);
    }

    if (typeof body?.url !== 'string' || !body.url.trim()) {
      return c.json(
        { ok: false, error: 'Field "url" wajib diisi.' },
        400
      );
    }

    let resolved: { platform: 'tiktok' | 'instagram'; originalUrl: string; canonicalUrl: string };
    try {
      resolved = await resolveCanonicalUrl(body.url, { fetchImpl });
    } catch (err) {
      if (err instanceof InvalidLinkError) {
        return c.json({ ok: false, error: err.message }, 400);
      }
      throw err;
    }

    const metadata =
      resolved.platform === 'tiktok'
        ? await fetchTikTokMetadata(
            resolved.canonicalUrl,
            fetchImpl,
            5000,
            resolved.originalUrl
          )
        : await fetchInstagramMetadata(resolved.canonicalUrl, fetchImpl);

    const payload: ResolveLinkResponse = {
      ok: true,
      platform: resolved.platform,
      original_url: resolved.originalUrl,
      canonical_url: resolved.canonicalUrl,
      title: metadata.title,
      author_name: metadata.author_name,
      thumbnail_url: metadata.thumbnail_url,
      fallback: metadata.fallback,
    };

    return c.json(payload, 200);
  });

  app.get('/api/thumbnail', async (c) => {
    const rawUrl = (c.req.query('url') ?? '').trim();
    if (!detectAllowedPlatform(rawUrl)) {
      return c.json(
        { ok: false, error: 'URL harus berasal dari TikTok atau Instagram (HTTPS).' },
        400
      );
    }

    const cacheKey = new Request(
      `https://cache.pindate.internal/v1/thumbnail?url=${encodeURIComponent(rawUrl)}`
    );

    const edgeCache =
      typeof caches !== 'undefined' && 'default' in caches
        ? (caches as unknown as { default: Cache }).default
        : null;

    if (edgeCache) {
      const cached = await edgeCache.match(cacheKey);
      if (cached) {
        return new Response(cached.body, {
          status: 200,
          headers: {
            'Content-Type': cached.headers.get('Content-Type') ?? 'image/jpeg',
            'Cache-Control': 'public, max-age=604800, s-maxage=604800',
            'Cross-Origin-Resource-Policy': 'cross-origin',
          },
        });
      }
    }

    let resolved: { platform: 'tiktok' | 'instagram'; originalUrl: string; canonicalUrl: string };
    try {
      resolved = await resolveCanonicalUrl(rawUrl, { fetchImpl });
    } catch (err) {
      if (err instanceof InvalidLinkError) {
        return c.json({ ok: false, error: err.message }, 400);
      }
      throw err;
    }

    const metadata =
      resolved.platform === 'tiktok'
        ? await fetchTikTokMetadata(
            resolved.canonicalUrl,
            fetchImpl,
            5000,
            resolved.originalUrl
          )
        : await fetchInstagramMetadata(resolved.canonicalUrl, fetchImpl, 5000);

    if (!metadata.thumbnail_url) {
      return new Response('Thumbnail not found', {
        status: 404,
        headers: { 'Cache-Control': 'public, max-age=300' },
      });
    }

    let imgRes: Response;
    try {
      imgRes = await fetchImpl(metadata.thumbnail_url, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
          Referer:
            resolved.platform === 'instagram'
              ? 'https://www.instagram.com/'
              : 'https://www.tiktok.com/',
        },
        signal: AbortSignal.timeout(6000),
      });
    } catch {
      return new Response('Thumbnail fetch failed', {
        status: 404,
        headers: { 'Cache-Control': 'public, max-age=300' },
      });
    }

    const contentType = imgRes.headers.get('content-type') ?? '';
    if (!imgRes.ok || !contentType.toLowerCase().startsWith('image/')) {
      return new Response('Thumbnail not available', {
        status: 404,
        headers: { 'Cache-Control': 'public, max-age=300' },
      });
    }

    const response = new Response(imgRes.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=604800, s-maxage=604800',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      },
    });

    if (edgeCache) {
      c.executionCtx.waitUntil(edgeCache.put(cacheKey, response.clone()));
    }

    return response;
  });

  app.get('/api/places/search', requireSupabaseAuth(fetchImpl), async (c) => {
    const q = (c.req.query('q') ?? '').trim();
    if (q.length < 2) {
      return c.json(
        { ok: false, error: 'Kata kunci pencarian minimal 2 karakter.' },
        400
      );
    }

    const latRaw = c.req.query('lat');
    const lonRaw = c.req.query('lon');
    const lat = latRaw !== undefined ? Number(latRaw) : undefined;
    const lon = lonRaw !== undefined ? Number(lonRaw) : undefined;

    const cacheKey = new Request(
      `https://cache.pindate.internal/v3/places?q=${encodeURIComponent(q.toLowerCase())}&lat=${
        lat !== undefined && Number.isFinite(lat) ? lat.toFixed(2) : ''
      }&lon=${lon !== undefined && Number.isFinite(lon) ? lon.toFixed(2) : ''}`
    );

    const edgeCache =
      typeof caches !== 'undefined' && 'default' in caches
        ? (caches as unknown as { default: Cache }).default
        : null;

    if (edgeCache) {
      const cached = await edgeCache.match(cacheKey);
      if (cached) {
        return new Response(cached.body, {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'public, max-age=86400',
          },
        });
      }
    }

    let results = await searchPlacesNominatim(q, {
      lat: lat !== undefined && Number.isFinite(lat) ? lat : undefined,
      lon: lon !== undefined && Number.isFinite(lon) ? lon : undefined,
      fetchImpl,
    });

    if (results.length === 0 && c.env?.GEMINI_API_KEY) {
      const expanded = await expandIndonesianPlaceWithGemini(
        q,
        c.env.GEMINI_API_KEY,
        fetchImpl
      );
      if (expanded) {
        results = await searchPlacesNominatim(expanded, {
          lat: lat !== undefined && Number.isFinite(lat) ? lat : undefined,
          lon: lon !== undefined && Number.isFinite(lon) ? lon : undefined,
          fetchImpl,
        });
      }
    }

    const response = c.json({ ok: true, results }, 200);
    response.headers.set('Cache-Control', 'public, max-age=86400');

    if (edgeCache && results.length > 0) {
      c.executionCtx.waitUntil(edgeCache.put(cacheKey, response.clone()));
    }

    return response;
  });

  app.post('/api/ai/enrich-item', requireSupabaseAuth(fetchImpl), async (c) => {
    let body: {
      title?: unknown;
      author_name?: unknown;
      url?: unknown;
      notes?: unknown;
      lat?: unknown;
      lon?: unknown;
    };
    try {
      body = (await c.req.json()) as typeof body;
    } catch {
      return c.json({ ok: false, error: 'Body JSON tidak valid.' }, 400);
    }

    const result = await enrichItemWithGemini(
      {
        title: typeof body.title === 'string' ? body.title : null,
        author_name: typeof body.author_name === 'string' ? body.author_name : null,
        url: typeof body.url === 'string' ? body.url : null,
        notes: typeof body.notes === 'string' ? body.notes : null,
      },
      c.env?.GEMINI_API_KEY,
      {
        fetchImpl,
        lat: typeof body.lat === 'number' ? body.lat : undefined,
        lon: typeof body.lon === 'number' ? body.lon : undefined,
      }
    );

    return c.json(result, 200);
  });

  app.post('/api/resolve-maps', requireSupabaseAuth(fetchImpl), async (c) => {
    let body: { url?: unknown };
    try {
      body = (await c.req.json()) as { url?: unknown };
    } catch {
      return c.json({ ok: false, error: 'Body JSON tidak valid.' }, 400);
    }

    if (typeof body?.url !== 'string' || !body.url.trim()) {
      return c.json({ ok: false, error: 'Field "url" wajib diisi.' }, 400);
    }

    try {
      const result = await resolveGoogleMapsUrl(body.url, { fetchImpl });
      return c.json(result, 200);
    } catch (err) {
      if (err instanceof InvalidMapsLinkError) {
        return c.json({ ok: false, error: err.message }, 400);
      }
      throw err;
    }
  });

  return app;
}
