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

  it('resolves TikTok photo slideshow link by falling back to /video/ oEmbed and strips share params', async () => {
    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url === 'https://vt.tiktok.com/ZSphoto/') {
          return new Response(null, {
            status: 302,
            headers: {
              Location:
                'https://www.tiktok.com/@dateideas/photo/777888999?u_code=abc&sec_user_id=xyz&checksum=123',
            },
          });
        }
        if (
          url ===
          `https://www.tiktok.com/oembed?url=${encodeURIComponent('https://www.tiktok.com/@dateideas/photo/777888999')}`
        ) {
          return new Response('invalid url', { status: 400 });
        }
        if (
          url ===
          `https://www.tiktok.com/oembed?url=${encodeURIComponent('https://www.tiktok.com/@dateideas/video/777888999')}`
        ) {
          return Response.json({
            title: '5 Cafe Cozy di Kemang',
            author_name: 'dateideas',
            thumbnail_url: 'https://p16-sign.tiktokcdn.com/photo-cover.jpg',
          });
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
        body: JSON.stringify({ url: 'https://vt.tiktok.com/ZSphoto/' }),
      },
      TEST_ENV
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      platform: 'tiktok',
      original_url: 'https://vt.tiktok.com/ZSphoto/',
      canonical_url: 'https://www.tiktok.com/@dateideas/photo/777888999',
      title: '5 Cafe Cozy di Kemang',
      author_name: 'dateideas',
      thumbnail_url: 'https://p16-sign.tiktokcdn.com/photo-cover.jpg',
      fallback: false,
    });
  });

  it('extracts TikTok metadata from HTML rehydration JSON when oEmbed fails', async () => {
    const rehydrationPayload = JSON.stringify({
      __DEFAULT_SCOPE__: {
        'webapp.video-detail': {
          itemInfo: {
            itemStruct: {
              desc: 'Sate Taichan Senayan paling rame',
              author: { uniqueId: 'jktfoodies', nickname: 'JKT Foodies' },
              video: { cover: 'https://p16-sign.tiktokcdn.com/sate.jpg' },
            },
          },
        },
      },
    });

    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url.startsWith('https://www.tiktok.com/oembed?url=')) {
          return new Response('blocked', { status: 403 });
        }
        if (url === 'https://www.tiktok.com/@jktfoodies/video/555666') {
          return new Response(
            `<html><head></head><body><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${rehydrationPayload}</script></body></html>`,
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
          url: 'https://www.tiktok.com/@jktfoodies/video/555666',
        }),
      },
      TEST_ENV
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      platform: 'tiktok',
      original_url: 'https://www.tiktok.com/@jktfoodies/video/555666',
      canonical_url: 'https://www.tiktok.com/@jktfoodies/video/555666',
      title: 'Sate Taichan Senayan paling rame',
      author_name: 'jktfoodies',
      thumbnail_url: 'https://p16-sign.tiktokcdn.com/sate.jpg',
      fallback: false,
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

  it('rejects GET /api/places/search without token with 401', async () => {
    const app = createApp({ fetchImpl: createMockFetch(() => new Response('nope', { status: 500 })) });
    const res = await app.request('/api/places/search?q=Blok+M', {}, TEST_ENV);
    assert.equal(res.status, 401);
  });

  it('rejects GET /api/places/search with short query with 400', async () => {
    const app = createApp({ fetchImpl: createMockFetch(() => new Response('nope', { status: 500 })) });
    const res = await app.request(
      '/api/places/search?q=a',
      { headers: { Authorization: 'Bearer valid-token' } },
      TEST_ENV
    );
    assert.equal(res.status, 400);
  });

  it('returns merged Indonesian place search results from ArcGIS/Photon and deduplicates nearby matches', async () => {
    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url.startsWith('https://geocode.arcgis.com/')) {
          return Response.json({
            candidates: [
              {
                address: 'M Bloc Space',
                location: { x: 106.7982, y: -6.2444 },
                attributes: {
                  PlaceName: 'M Bloc Space',
                  Place_addr: 'Jl. Panglima Polim, Kebayoran Baru, Jakarta Selatan',
                },
              },
            ],
          });
        }
        if (url.startsWith('https://photon.komoot.io/api/')) {
          return Response.json({
            features: [
              {
                geometry: { coordinates: [106.79825, -6.24442] },
                properties: {
                  name: 'M Bloc Space',
                  city: 'Jakarta',
                  countrycode: 'ID',
                },
              },
              {
                geometry: { coordinates: [106.8015, -6.2439] },
                properties: {
                  name: 'Blok M Square',
                  street: 'Jl. Melawai 5',
                  district: 'Kebayoran Baru',
                  city: 'Jakarta Selatan',
                  countrycode: 'ID',
                },
              },
            ],
          });
        }
        return Response.json([]);
      }),
    });

    const res = await app.request(
      '/api/places/search?q=M+Bloc&lat=-6.24&lon=106.8',
      { headers: { Authorization: 'Bearer valid-token' } },
      TEST_ENV
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      results: [
        {
          place_name: 'M Bloc Space',
          address: 'Jl. Panglima Polim, Kebayoran Baru, Jakarta Selatan',
          latitude: -6.2444,
          longitude: 106.7982,
        },
        {
          place_name: 'Blok M Square',
          address: 'Jl. Melawai 5, Kebayoran Baru, Jakarta Selatan',
          latitude: -6.2439,
          longitude: 106.8015,
        },
      ],
    });
  });

  it('rejects POST /api/resolve-maps without token and non-Google-Maps URLs', async () => {
    const app = createApp({ fetchImpl: createMockFetch(() => new Response('nope', { status: 500 })) });
    const unauth = await app.request(
      '/api/resolve-maps',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://maps.app.goo.gl/abc' }),
      },
      TEST_ENV
    );
    assert.equal(unauth.status, 401);

    const badDomain = await app.request(
      '/api/resolve-maps',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({ url: 'https://evil.example.com/maps/place/x' }),
      },
      TEST_ENV
    );
    assert.equal(badDomain.status, 400);
  });

  it('blocks SSRF redirects on POST /api/resolve-maps', async () => {
    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url === 'https://maps.app.goo.gl/ssrf') {
          return new Response(null, {
            status: 302,
            headers: { Location: 'https://internal.example.com/secret' },
          });
        }
        return new Response('unexpected', { status: 500 });
      }),
    });

    const res = await app.request(
      '/api/resolve-maps',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({ url: 'https://maps.app.goo.gl/ssrf' }),
      },
      TEST_ENV
    );
    assert.equal(res.status, 400);
  });

  it('resolves maps.app.goo.gl redirect and prioritizes !3d!4d coordinates', async () => {
    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url === 'https://maps.app.goo.gl/mbloc') {
          return new Response(null, {
            status: 302,
            headers: {
              Location:
                'https://www.google.com/maps/place/M+Bloc+Space/@-6.2400,106.7900,17z/data=!3d-6.2444!4d106.7982',
            },
          });
        }
        return new Response('ok', { status: 200 });
      }),
    });

    const res = await app.request(
      '/api/resolve-maps',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({ url: 'https://maps.app.goo.gl/mbloc' }),
      },
      TEST_ENV
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      google_maps_url:
        'https://www.google.com/maps/place/M+Bloc+Space/@-6.2400,106.7900,17z/data=!3d-6.2444!4d106.7982',
      place_name: 'M Bloc Space',
      address: null,
      latitude: -6.2444,
      longitude: 106.7982,
      fallback: false,
    });
  });

  it('returns fallback true when Google Maps link has no extractable coordinates', async () => {
    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url.startsWith('https://nominatim.openstreetmap.org/search?')) {
          return Response.json([]);
        }
        return new Response('ok', { status: 200 });
      }),
    });

    const res = await app.request(
      '/api/resolve-maps',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          url: 'https://www.google.com/maps/place/Tempat+Misterius',
        }),
      },
      TEST_ENV
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      google_maps_url: 'https://www.google.com/maps/place/Tempat+Misterius',
      place_name: 'Tempat Misterius',
      address: null,
      latitude: null,
      longitude: null,
      fallback: true,
    });
  });

  it('excludes foreign places outside Indonesia in GET /api/places/search', async () => {
    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url.startsWith('https://geocode.arcgis.com/')) {
          return Response.json({
            candidates: [
              {
                address: 'Jakarta Street, Berlin',
                location: { x: 13.405, y: 52.52 },
                attributes: { PlaceName: 'Berlin Cafe', Place_addr: 'Berlin, Germany' },
              },
            ],
          });
        }
        if (url.startsWith('https://photon.komoot.io/api/')) {
          return Response.json({
            features: [
              {
                geometry: { coordinates: [2.3522, 48.8566] },
                properties: { name: 'Paris Bistro', countrycode: 'FR' },
              },
            ],
          });
        }
        return Response.json([]);
      }),
    });

    const res = await app.request(
      '/api/places/search?q=Cafe',
      { headers: { Authorization: 'Bearer valid-token' } },
      TEST_ENV
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, results: [] });
  });

  it('enriches item title, description, category, and verified Indonesian place via Gemini AI', async () => {
    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url.startsWith('https://generativelanguage.googleapis.com/')) {
          return Response.json({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        clean_title: 'Bakmi Karet Enak di Blok M',
                        description:
                          'Bakmi karet halal dengan chili oil wangi, pas untuk makan siang santai di area Blok M.',
                        category: 'kuliner',
                        place_name: 'M Bloc Space',
                        place_query: 'M Bloc Space, Jakarta Selatan',
                      }),
                    },
                  ],
                },
              },
            ],
          });
        }
        if (url.startsWith('https://geocode.arcgis.com/')) {
          return Response.json({
            candidates: [
              {
                address: 'M Bloc Space',
                location: { x: 106.7982, y: -6.2444 },
                attributes: {
                  PlaceName: 'M Bloc Space',
                  Place_addr: 'Jl. Panglima Polim, Jakarta Selatan',
                },
              },
            ],
          });
        }
        return Response.json({ features: [] });
      }),
    });

    const noKeyRes = await app.request(
      '/api/ai/enrich-item',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({ title: 'Bakmi viral #fyp' }),
      },
      TEST_ENV
    );
    assert.equal(noKeyRes.status, 200);
    const noKeyData = (await noKeyRes.json()) as { ai_enabled: boolean };
    assert.equal(noKeyData.ai_enabled, false);

    const res = await app.request(
      '/api/ai/enrich-item',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          title: 'HIDDEN GEM BAKMI KARET BLOK M #fyp #kulinerjkt',
          author_name: 'kulinerjkt',
        }),
      },
      { ...TEST_ENV, GEMINI_API_KEY: 'test-gemini-key' }
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      ai_enabled: true,
      fallback: false,
      clean_title: 'Bakmi Karet Enak di Blok M',
      description:
        'Bakmi karet halal dengan chili oil wangi, pas untuk makan siang santai di area Blok M.',
      category: 'kuliner',
      place: {
        place_name: 'M Bloc Space',
        address: 'Jl. Panglima Polim, Jakarta Selatan',
        latitude: -6.2444,
        longitude: 106.7982,
      },
      error: null,
    });
  });

  it('rejects missing or disallowed URLs on GET /api/thumbnail with 400', async () => {
    const app = createApp({
      fetchImpl: createMockFetch(() => new Response('unexpected', { status: 500 })),
    });

    const missing = await app.request('/api/thumbnail', {}, TEST_ENV);
    assert.equal(missing.status, 400);

    const disallowed = await app.request(
      `/api/thumbnail?url=${encodeURIComponent('https://example.com/photo.jpg')}`,
      {},
      TEST_ENV
    );
    assert.equal(disallowed.status, 400);
  });

  it('proxies TikTok thumbnail bytes with long edge cache on GET /api/thumbnail', async () => {
    const fakeBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const app = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url === 'https://www.tiktok.com/@kulinerjkt/video/123456') {
          return new Response('ok', { status: 200 });
        }
        if (url.startsWith('https://www.tiktok.com/oembed?url=')) {
          return Response.json({
            title: 'Bakmi Enak',
            author_name: 'kulinerjkt',
            thumbnail_url: 'https://p16-common-sign.tiktokcdn-eu.com/cover.jpg',
          });
        }
        if (url === 'https://p16-common-sign.tiktokcdn-eu.com/cover.jpg') {
          return new Response(fakeBytes, {
            status: 200,
            headers: { 'Content-Type': 'image/jpeg' },
          });
        }
        return new Response('not found', { status: 404 });
      }),
    });

    const res = await app.request(
      `/api/thumbnail?url=${encodeURIComponent('https://www.tiktok.com/@kulinerjkt/video/123456')}`,
      {},
      TEST_ENV
    );
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Content-Type'), 'image/jpeg');
    assert.equal(res.headers.get('Cross-Origin-Resource-Policy'), 'cross-origin');
    assert.match(res.headers.get('Cache-Control') ?? '', /max-age=604800/);
    const body = new Uint8Array(await res.arrayBuffer());
    assert.deepEqual(body, fakeBytes);
  });

  it('returns 404 on GET /api/thumbnail when metadata has no thumbnail or image fetch fails', async () => {
    const noThumbApp = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url.startsWith('https://www.tiktok.com/oembed?url=')) {
          return new Response('blocked', { status: 429 });
        }
        return new Response('<html></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        });
      }),
    });
    const noThumbRes = await noThumbApp.request(
      `/api/thumbnail?url=${encodeURIComponent('https://www.tiktok.com/@u/video/1')}`,
      {},
      TEST_ENV
    );
    assert.equal(noThumbRes.status, 404);

    const badImgApp = createApp({
      fetchImpl: createMockFetch((url) => {
        if (url.startsWith('https://www.tiktok.com/oembed?url=')) {
          return Response.json({
            title: 'Test',
            thumbnail_url: 'https://p16-common-sign.tiktokcdn-eu.com/expired.jpg',
          });
        }
        if (url === 'https://p16-common-sign.tiktokcdn-eu.com/expired.jpg') {
          return new Response('forbidden', { status: 403 });
        }
        return new Response('ok', { status: 200 });
      }),
    });
    const badImgRes = await badImgApp.request(
      `/api/thumbnail?url=${encodeURIComponent('https://www.tiktok.com/@u/video/2')}`,
      {},
      TEST_ENV
    );
    assert.equal(badImgRes.status, 404);
  });
});
