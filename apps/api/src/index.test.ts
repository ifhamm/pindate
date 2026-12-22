import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createApp } from './app.ts';
import type { Bindings } from './types.ts';

const TEST_ENV: Bindings = {
  SUPABASE_URL: 'https://test-project.supabase.co',
  SUPABASE_ANON_KEY: 'test-anon-key',
  ALLOWED_ORIGINS: 'http://localhost:5173,https://pindate.pages.dev',
};

function createMockFetch(
  handler: (url: string, init?: RequestInit) => Response | Promise<Response>
): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    if (url === `${TEST_ENV.SUPABASE_URL}/auth/v1/user`) {
      const auth = new Headers(init?.headers).get('Authorization');
      if (auth === 'Bearer valid-token') {
        return Response.json({ id: 'user-123', email: 'test@example.com' });
      }
      return Response.json({ error: 'invalid' }, { status: 401 });
    }

    return handler(url, init);
  }) as typeof fetch;
}

describe('PinDate API', () => {
  it('returns ok on GET /api/health', async () => {
    const app = createApp();
    const res = await app.request('/api/health', {}, TEST_ENV);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, service: 'pindate-api' });
  });

  it('handles CORS preflight for allowed and disallowed origins', async () => {
    const app = createApp();

    const allowedRes = await app.request(
      '/api/resolve-link',
      {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://pindate.pages.dev',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'Authorization, Content-Type',
        },
      },
      TEST_ENV
    );
    assert.equal(
      allowedRes.headers.get('Access-Control-Allow-Origin'),
      'https://pindate.pages.dev'
    );
    assert.match(
      allowedRes.headers.get('Access-Control-Allow-Methods') ?? '',
      /POST/
    );

    const blockedRes = await app.request(
      '/api/resolve-link',
      {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://evil.example.com',
          'Access-Control-Request-Method': 'POST',
        },
      },
      TEST_ENV
    );
    assert.equal(blockedRes.headers.get('Access-Control-Allow-Origin'), null);
  });

  it('rejects requests without bearer token with 401', async () => {
    let externalCalled = false;
    const app = createApp({
      fetchImpl: createMockFetch(() => {
        externalCalled = true;
        return new Response('nope', { status: 500 });
      }),
    });

    const res = await app.request(
      '/api/resolve-link',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://vt.tiktok.com/ZSxxxx/' }),
      },
      TEST_ENV
    );
    assert.equal(res.status, 401);
    assert.equal(externalCalled, false);
  });

  it('rejects invalid Supabase bearer token with 401', async () => {
    let externalCalled = false;
    const app = createApp({
      fetchImpl: createMockFetch(() => {
        externalCalled = true;
        return new Response('nope', { status: 500 });
      }),
    });

    const res = await app.request(
      '/api/resolve-link',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer expired-token',
        },
        body: JSON.stringify({ url: 'https://vt.tiktok.com/ZSxxxx/' }),
      },
      TEST_ENV
    );
    assert.equal(res.status, 401);
    assert.equal(externalCalled, false);
  });

  it('rejects disallowed domains and non-HTTPS URLs with 400', async () => {
    const app = createApp({
      fetchImpl: createMockFetch(() => new Response('unexpected', { status: 500 })),
    });

    for (const badUrl of [
      'https://example.com/video/1',
      'http://www.tiktok.com/@user/video/123',
      'https://notinstagram.com/reel/abc',
    ]) {
      const res = await app.request(
        '/api/resolve-link',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer valid-token',
          },
          body: JSON.stringify({ url: badUrl }),
        },
        TEST_ENV
      );
      assert.equal(res.status, 400, `Expected 400 for ${badUrl}`);
    }
  });

  it('blocks SSRF redirects to disallowed hosts with 400', async () => {
    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url === 'https://vt.tiktok.com/ZSssrf/') {
          return new Response(null, {
            status: 302,
            headers: { Location: 'https://evil.example.com/internal' },
          });
        }
        return new Response('unexpected', { status: 500 });
      }),
    });

    const res = await app.request(
      '/api/resolve-link',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({ url: 'https://vt.tiktok.com/ZSssrf/' }),
      },
      TEST_ENV
    );
    assert.equal(res.status, 400);
  });

  it('resolves TikTok short link redirect and returns oEmbed metadata', async () => {
    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url === 'https://vt.tiktok.com/ZSxxxx/') {
          return new Response(null, {
            status: 301,
            headers: {
              Location:
                'https://www.tiktok.com/@kulinerjkt/video/123456789?is_from_webapp=1&utm_source=copy',
            },
          });
        }
        if (url.startsWith('https://www.tiktok.com/@kulinerjkt/video/123456789')) {
          return new Response('ok', { status: 200 });
        }
        if (url.startsWith('https://www.tiktok.com/oembed?url=')) {
          return Response.json({
            title: 'Bakmi Enak di Blok M',
            author_name: 'kulinerjkt',
            thumbnail_url: 'https://p16-sign.tiktokcdn.com/thumb.jpg',
          });
        }
        return new Response('not found', { status: 404 });
      }),
    });

    const res = await app.request(
      '/api/resolve-link',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({ url: 'https://vt.tiktok.com/ZSxxxx/' }),
      },
      TEST_ENV
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      platform: 'tiktok',
      original_url: 'https://vt.tiktok.com/ZSxxxx/',
      canonical_url: 'https://www.tiktok.com/@kulinerjkt/video/123456789',
      title: 'Bakmi Enak di Blok M',
      author_name: 'kulinerjkt',
      thumbnail_url: 'https://p16-sign.tiktokcdn.com/thumb.jpg',
      fallback: false,
    });
  });

  it('returns graceful fallback when TikTok oEmbed is rate-limited', async () => {
    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url.startsWith('https://www.tiktok.com/oembed?url=')) {
          return new Response('rate limited', { status: 429 });
        }
        return new Response('ok', { status: 200 });
      }),
    });

    const res = await app.request(
      '/api/resolve-link',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          url: 'https://www.tiktok.com/@user/video/999',
        }),
      },
      TEST_ENV
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      platform: 'tiktok',
      original_url: 'https://www.tiktok.com/@user/video/999',
      canonical_url: 'https://www.tiktok.com/@user/video/999',
      title: null,
      author_name: null,
      thumbnail_url: null,
      fallback: true,
    });
  });

  it('resolves Instagram share link redirect and parses Open Graph metadata', async () => {
    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url === 'https://www.instagram.com/share/reel/abc123/') {
          return new Response(null, {
            status: 302,
            headers: {
              Location: 'https://www.instagram.com/reel/Cxyz123/?igsh=secret123',
            },
          });
        }
        if (url.startsWith('https://www.instagram.com/reel/Cxyz123/')) {
          return new Response(
            `<html><head>
              <meta property="og:title" content="kopihariini on Instagram: &quot;Hidden gem cafe di Bandung&quot;" />
              <meta content="https://scontent.cdninstagram.com/v/cover.jpg" property="og:image" />
            </head></html>`,
            { status: 200, headers: { 'Content-Type': 'text/html' } }
          );
        }
        return new Response('not found', { status: 404 });
      }),
    });

    const res = await app.request(
      '/api/resolve-link',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          url: 'https://www.instagram.com/share/reel/abc123/',
        }),
      },
      TEST_ENV
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      platform: 'instagram',
      original_url: 'https://www.instagram.com/share/reel/abc123/',
      canonical_url: 'https://www.instagram.com/reel/Cxyz123/',
      title: 'Hidden gem cafe di Bandung',
      author_name: 'kopihariini',
      thumbnail_url: 'https://scontent.cdninstagram.com/v/cover.jpg',
      fallback: false,
    });
  });

  it('returns graceful fallback on Instagram login wall HTML', async () => {
    const app = createApp({
      fetchImpl: createMockFetch(() => {
        return new Response(
          `<html><head><meta property="og:title" content="Login • Instagram" /></head></html>`,
          { status: 200, headers: { 'Content-Type': 'text/html' } }
        );
      }),
    });

    const res = await app.request(
      '/api/resolve-link',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          url: 'https://www.instagram.com/reel/Cprivate/',
        }),
      },
      TEST_ENV
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      platform: 'instagram',
      original_url: 'https://www.instagram.com/reel/Cprivate/',
      canonical_url: 'https://www.instagram.com/reel/Cprivate/',
      title: null,
      author_name: null,
      thumbnail_url: null,
      fallback: true,
    });
  });
});
