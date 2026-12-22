import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { InvalidMapsLinkError, resolveGoogleMapsUrl } from './lib/maps-resolver.ts';
import { fetchInstagramMetadata, fetchTikTokMetadata } from './lib/metadata.ts';
import { searchPlacesNominatim } from './lib/places.ts';
import { InvalidLinkError, resolveCanonicalUrl } from './lib/url-resolver.ts';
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
      `https://cache.pindate.internal/v2/places?q=${encodeURIComponent(q.toLowerCase())}&lat=${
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

    const results = await searchPlacesNominatim(q, {
      lat: lat !== undefined && Number.isFinite(lat) ? lat : undefined,
      lon: lon !== undefined && Number.isFinite(lon) ? lon : undefined,
      fetchImpl,
    });

    const response = c.json({ ok: true, results }, 200);
    response.headers.set('Cache-Control', 'public, max-age=86400');

    if (edgeCache && results.length > 0) {
      c.executionCtx.waitUntil(edgeCache.put(cacheKey, response.clone()));
    }

    return response;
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
