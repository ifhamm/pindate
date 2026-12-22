import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPlaceUrl,
  formatDistance,
  haversineDistanceKm,
} from './geo.ts';

describe('geo utilities', () => {
  it('computes Haversine distance accurately', () => {
    const monas = { latitude: -6.175392, longitude: 106.827153 };
    const mbloc = { latitude: -6.2444, longitude: 106.7982 };

    assert.equal(haversineDistanceKm(monas, monas), 0);

    const km = haversineDistanceKm(monas, mbloc);
    assert.ok(km > 7.5 && km < 9.0, `Expected ~8.3 km, got ${km}`);
  });

  it('formats distances in meters and kilometers', () => {
    assert.equal(formatDistance(0.452), '452 m');
    assert.equal(formatDistance(2.38), '2.4 km');
    assert.equal(formatDistance(14.7), '15 km');
  });

  it('builds Google Maps place URL', () => {
    const url = buildGoogleMapsPlaceUrl(
      { latitude: -6.2444, longitude: 106.7982 },
      'M Bloc Space'
    );
    assert.ok(url.startsWith('https://www.google.com/maps/search/?'));
    assert.match(url, /M\+Bloc\+Space/);
    assert.match(url, /-6\.2444/);
  });

  it('builds multi-stop Google Maps directions URL with and without origin', () => {
    assert.equal(buildGoogleMapsDirectionsUrl([]), null);

    const s1 = { latitude: -6.2, longitude: 106.8 };
    const s2 = { latitude: -6.24, longitude: 106.8 };
    const s3 = { latitude: -6.28, longitude: 106.82 };
    const user = { latitude: -6.18, longitude: 106.81 };

    const withoutOrigin = buildGoogleMapsDirectionsUrl([s1, s2, s3]);
    assert.ok(withoutOrigin);
    const parsedNoOrigin = new URL(withoutOrigin);
    assert.equal(parsedNoOrigin.searchParams.get('origin'), '-6.2,106.8');
    assert.equal(parsedNoOrigin.searchParams.get('waypoints'), '-6.24,106.8');
    assert.equal(parsedNoOrigin.searchParams.get('destination'), '-6.28,106.82');

    const withOrigin = buildGoogleMapsDirectionsUrl([s1, s2, s3], user);
    assert.ok(withOrigin);
    const parsedWithOrigin = new URL(withOrigin);
    assert.equal(parsedWithOrigin.searchParams.get('origin'), '-6.18,106.81');
    assert.equal(
      parsedWithOrigin.searchParams.get('waypoints'),
      '-6.2,106.8|-6.24,106.8'
    );
    assert.equal(parsedWithOrigin.searchParams.get('destination'), '-6.28,106.82');
  });
});
