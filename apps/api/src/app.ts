import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { fetchInstagramMetadata, fetchTikTokMetadata } from './lib/metadata.ts';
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
        ? await fetchTikTokMetadata(resolved.canonicalUrl, fetchImpl)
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

  return app;
}
