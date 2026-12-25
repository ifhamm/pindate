import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { CircleNotch, WarningCircle } from '@phosphor-icons/react';
import type { Coordinates } from '../../lib/geo.ts';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

export interface StickerMapMarker {
  id: string;
  latitude: number;
  longitude: number;
  emoji?: string;
  number?: number;
  bgHex?: string;
  selected?: boolean;
  draggable?: boolean;
  label?: string;
}

export interface CenterPinConfig {
  active: boolean;
  emoji?: string;
  label?: string;
}

interface StickerMapProps {
  markers: StickerMapMarker[];
  userLocation?: Coordinates | null;
  routePoints?: Coordinates[];
  onSelectMarker?: (id: string) => void;
  onMapClick?: (coords: Coordinates) => void;
  onMarkerDragEnd?: (id: string, coords: Coordinates) => void;
  centerPin?: CenterPinConfig;
  onCenterChange?: (coords: Coordinates) => void;
  focusCoords?: Coordinates | null;
  heightClass?: string;
  className?: string;
}

const DEFAULT_CENTER: [number, number] = [106.8456, -6.2088]; // Jakarta [lng, lat]
// Batas wilayah Indonesia (Sabang–Merauke, Miangas–Rote)
const INDONESIA_MAX_BOUNDS: [[number, number], [number, number]] = [
  [94.8, -11.2],
  [141.1, 6.2],
];
const ROUTE_SOURCE_ID = 'pindate-route-source';
const ROUTE_LAYER_ID = 'pindate-route-layer';
const GREEN_LANDUSE_LAYER_ID = 'pindate-landuse-green';
const BUILDINGS_3D_LAYER_ID = 'pindate-buildings-3d';

const MAP_STYLES = {
  pastel: 'https://tiles.openfreemap.org/styles/positron',
  detail: 'https://tiles.openfreemap.org/styles/liberty',
} as const;

type MapTheme = keyof typeof MAP_STYLES;

const HIDDEN_SHIELD_LAYERS = [
  'highway-shield-non-us',
  'highway-shield-us-interstate',
  'road_shield_us',
];

function safeSetPaint(
  map: maplibregl.Map,
  layerId: string,
  property: Parameters<maplibregl.Map['setPaintProperty']>[1],
  value: Parameters<maplibregl.Map['setPaintProperty']>[2]
) {
  if (!map.getLayer(layerId)) return;
  try {
    map.setPaintProperty(layerId, property, value);
  } catch {
    // Abaikan jika tipe layer atau ekspresi tidak mendukung nilai ini.
  }
}

function safeSetLayout(
  map: maplibregl.Map,
  layerId: string,
  property: Parameters<maplibregl.Map['setLayoutProperty']>[1],
  value: Parameters<maplibregl.Map['setLayoutProperty']>[2]
) {
  if (!map.getLayer(layerId)) return;
  try {
    map.setLayoutProperty(layerId, property, value);
  } catch {
    // Abaikan jika properti layout tidak didukung.
  }
}

function syncBuildings3DLayer(map: maplibregl.Map, enabled: boolean) {
  if (!map.getSource('openmaptiles')) return;

  if (!map.getLayer(BUILDINGS_3D_LAYER_ID)) {
    const labelLayerId = map
      .getStyle()
      ?.layers?.find(
        (l) => l.type === 'symbol' && (l.layout as Record<string, unknown> | undefined)?.['text-field']
      )?.id;

    try {
      map.addLayer(
        {
          id: BUILDINGS_3D_LAYER_ID,
          type: 'fill-extrusion',
          source: 'openmaptiles',
          'source-layer': 'building',
          minzoom: 14,
          layout: {
            visibility: enabled ? 'visible' : 'none',
          },
          paint: {
            'fill-extrusion-color': '#EAE5DF',
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
            'fill-extrusion-opacity': 0.85,
          },
        },
        labelLayerId
      );
    } catch {
      // Abaikan jika source layer tidak tersedia.
    }
    return;
  }

  safeSetLayout(
    map,
    BUILDINGS_3D_LAYER_ID,
    'visibility',
    enabled ? 'visible' : 'none'
  );
}

function applyCutePastelPalette(map: maplibregl.Map, enable3D: boolean) {
  // Sembunyikan perisai jalan AS agar bersih & bebas peringatan style
  for (const id of HIDDEN_SHIELD_LAYERS) {
    safeSetLayout(map, id, 'visibility', 'none');
  }

  // Warna tanah & area hijau
  safeSetPaint(map, 'background', 'background-color', '#F4F3EF');
  safeSetPaint(map, 'landuse_residential', 'fill-color', '#F7F5F1');
  safeSetPaint(map, 'park', 'fill-color', '#DCEDD6');
  safeSetPaint(map, 'landcover_wood', 'fill-color', '#D2E7CB');

  // Layer area hijau tambahan agar taman & lapangan Jakarta tampil mint pastel
  if (map.getSource('openmaptiles') && !map.getLayer(GREEN_LANDUSE_LAYER_ID)) {
    const beforeId = map.getLayer('water')
      ? 'water'
      : map.getLayer('building')
        ? 'building'
        : undefined;
    try {
      map.addLayer(
        {
          id: GREEN_LANDUSE_LAYER_ID,
          type: 'fill',
          source: 'openmaptiles',
          'source-layer': 'landuse',
          filter: [
            'in',
            'class',
            'park',
            'grass',
            'cemetery',
            'stadium',
            'pitch',
            'playground',
            'recreation_ground',
          ],
          paint: {
            'fill-color': '#DCEDD6',
            'fill-opacity': 0.9,
          },
        },
        beforeId
      );
    } catch {
      // Abaikan jika style belum memiliki source openmaptiles.
    }
  }

  // Perairan biru pastel lembut
  safeSetPaint(map, 'water', 'fill-color', '#C5E3FA');
  safeSetPaint(map, 'waterway', 'line-color', '#C5E3FA');

  // Bangunan 2D krem hangat lembut
  safeSetPaint(map, 'building', 'fill-color', '#EAE5DF');
  safeSetPaint(map, 'building', 'fill-outline-color', '#DFD9D1');

  // Jalan putih bersih dengan casing abu-krem lembut ala trafik.live
  for (const id of [
    'highway_minor',
    'highway_major_inner',
    'highway_motorway_inner',
    'highway_motorway_bridge_inner',
    'tunnel_motorway_inner',
  ]) {
    safeSetPaint(map, id, 'line-color', '#FFFFFF');
  }

  for (const id of ['highway_major_casing', 'tunnel_motorway_casing']) {
    safeSetPaint(map, id, 'line-color', '#DCD7D0');
  }

  for (const id of [
    'highway_motorway_casing',
    'highway_motorway_bridge_casing',
  ]) {
    safeSetPaint(map, id, 'line-color', '#CBC5BD');
  }

  for (const id of [
    'highway_major_subtle',
    'highway_motorway_subtle',
    'highway_path',
  ]) {
    safeSetPaint(map, id, 'line-color', '#E5E0D8');
  }

  for (const id of ['railway', 'railway_transit', 'railway_service']) {
    safeSetPaint(map, id, 'line-color', '#D6D0C9');
  }

  // Label bersih & terbaca lembut
  const style = map.getStyle();
  if (style?.layers) {
    for (const layer of style.layers) {
      if (layer.type !== 'symbol') continue;
      if (layer.id.startsWith('highway-name-')) {
        safeSetPaint(map, layer.id, 'text-color', '#6E6367');
        safeSetPaint(map, layer.id, 'text-halo-color', '#FFFFFF');
        safeSetPaint(map, layer.id, 'text-halo-width', 1.5);
      } else if (layer.id.startsWith('label_')) {
        safeSetPaint(map, layer.id, 'text-color', '#4E4347');
        safeSetPaint(map, layer.id, 'text-halo-color', '#FFFFFF');
        safeSetPaint(map, layer.id, 'text-halo-width', 1.5);
      }
    }
  }

  syncBuildings3DLayer(map, enable3D);
}

function applyDetailPalette(map: maplibregl.Map, enable3D: boolean) {
  for (const id of HIDDEN_SHIELD_LAYERS) {
    safeSetLayout(map, id, 'visibility', 'none');
  }

  const style = map.getStyle();
  if (style?.layers) {
    for (const layer of style.layers) {
      const id = layer.id.toLowerCase();
      if (layer.type === 'background') {
        safeSetPaint(map, layer.id, 'background-color', '#FDFBF7');
      } else if (layer.type === 'fill') {
        if (id.includes('water')) {
          safeSetPaint(map, layer.id, 'fill-color', '#C5E3FA');
        } else if (
          id.includes('park') ||
          id.includes('grass') ||
          id.includes('wood') ||
          id.includes('green') ||
          id.includes('meadow')
        ) {
          safeSetPaint(map, layer.id, 'fill-color', '#DCEDD6');
        } else if (id.includes('building')) {
          safeSetPaint(map, layer.id, 'fill-color', '#F0E9E4');
        }
      }
    }
  }

  syncBuildings3DLayer(map, enable3D);
}

function createMarkerElement(marker: StickerMapMarker): HTMLDivElement {
  const bg = marker.bgHex ?? '#FFF0F4';
  const size = marker.selected ? 42 : 34;
  const shadow = marker.selected
    ? '0 0 0 4px rgba(232, 93, 122, 0.28), 0 6px 14px rgba(45, 31, 34, 0.18)'
    : '0 4px 12px rgba(45, 31, 34, 0.18)';
  const scale = marker.selected ? 'scale(1.08)' : 'scale(1)';

  const el = document.createElement('div');
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.borderRadius = '9999px';
  el.style.background = bg;
  el.style.border = '2.5px solid #FFFFFF';
  el.style.boxShadow = shadow;
  el.style.display = 'flex';
  el.style.alignItems = 'center';
  el.style.justifyContent = 'center';
  el.style.cursor = 'pointer';
  el.style.transform = scale;
  el.style.transition = 'transform 120ms ease, box-shadow 120ms ease';

  if (marker.number !== undefined) {
    const span = document.createElement('span');
    span.textContent = String(marker.number);
    span.style.fontFamily = '"Plus Jakarta Sans", sans-serif';
    span.style.fontWeight = '700';
    span.style.fontSize = '13px';
    span.style.color = '#2D1F22';
    el.appendChild(span);
  } else {
    const span = document.createElement('span');
    span.textContent = marker.emoji ?? '📍';
    span.style.fontSize = marker.selected ? '19px' : '16px';
    span.style.lineHeight = '1';
    el.appendChild(span);
  }

  return el;
}

function createUserElement(): HTMLDivElement {
  const outer = document.createElement('div');
  outer.style.position = 'relative';
  outer.style.width = '24px';
  outer.style.height = '24px';
  outer.style.display = 'flex';
  outer.style.alignItems = 'center';
  outer.style.justifyContent = 'center';

  const halo = document.createElement('div');
  halo.style.position = 'absolute';
  halo.style.inset = '-6px';
  halo.style.borderRadius = '9999px';
  halo.style.background = 'rgba(232, 93, 122, 0.25)';

  const dot = document.createElement('div');
  dot.style.position = 'relative';
  dot.style.zIndex = '2';
  dot.style.width = '14px';
  dot.style.height = '14px';
  dot.style.borderRadius = '9999px';
  dot.style.background = '#E85D7A';
  dot.style.border = '2.5px solid #FFFFFF';
  dot.style.boxShadow = '0 2px 8px rgba(232, 93, 122, 0.45)';

  outer.appendChild(halo);
  outer.appendChild(dot);
  return outer;
}

function syncRouteLayer(map: maplibregl.Map, routePoints?: Coordinates[]) {
  const coordinates =
    routePoints && routePoints.length >= 2
      ? routePoints.map((p) => [p.longitude, p.latitude])
      : [];

  const data: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
    type: 'FeatureCollection',
    features:
      coordinates.length >= 2
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates },
            },
          ]
        : [],
  };

  const existing = map.getSource(ROUTE_SOURCE_ID) as
    | maplibregl.GeoJSONSource
    | undefined;
  if (existing) {
    existing.setData(data);
    return;
  }

  try {
    map.addSource(ROUTE_SOURCE_ID, { type: 'geojson', data });
    map.addLayer({
      id: ROUTE_LAYER_ID,
      type: 'line',
      source: ROUTE_SOURCE_ID,
      layout: {
        'line-join': 'round',
        'line-cap': 'round',
      },
      paint: {
        'line-color': '#E85D7A',
        'line-width': 3.5,
        'line-dasharray': [2, 2],
        'line-opacity': 0.85,
      },
    });
  } catch {
    // Abaikan bila style belum siap.
  }
}

export function StickerMap({
  markers,
  userLocation,
  routePoints,
  onSelectMarker,
  onMapClick,
  onMarkerDragEnd,
  centerPin,
  onCenterChange,
  focusCoords,
  heightClass = 'h-[52dvh] min-h-[320px]',
  className = '',
}: StickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerInstancesRef = useRef<maplibregl.Marker[]>([]);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const hasFittedRef = useRef(false);
  const routePointsRef = useRef(routePoints);
  routePointsRef.current = routePoints;

  const [theme, setTheme] = useState<MapTheme>('pastel');
  const [enable3D, setEnable3D] = useState(false);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);
  const [isMoving, setIsMoving] = useState(false);

  const appliedThemeRef = useRef<MapTheme>(theme);
  const themeRef = useRef<MapTheme>(theme);
  themeRef.current = theme;

  const enable3DRef = useRef<boolean>(enable3D);
  enable3DRef.current = enable3D;

  const onSelectMarkerRef = useRef(onSelectMarker);
  const onMapClickRef = useRef(onMapClick);
  const onMarkerDragEndRef = useRef(onMarkerDragEnd);
  const onCenterChangeRef = useRef(onCenterChange);
  const centerPinActiveRef = useRef(Boolean(centerPin?.active));

  onSelectMarkerRef.current = onSelectMarker;
  onMapClickRef.current = onMapClick;
  onMarkerDragEndRef.current = onMarkerDragEnd;
  onCenterChangeRef.current = onCenterChange;
  centerPinActiveRef.current = Boolean(centerPin?.active);

  const focusLat = focusCoords?.latitude ?? null;
  const focusLng = focusCoords?.longitude ?? null;
  const isCenterPinActive = Boolean(centerPin?.active);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const initialCenter: [number, number] =
      focusLat !== null && focusLng !== null
        ? [focusLng, focusLat]
        : DEFAULT_CENTER;

    appliedThemeRef.current = themeRef.current;
    setMapLoading(true);
    setMapError(null);

    const map = new maplibregl.Map({
      container,
      style: MAP_STYLES[themeRef.current],
      center: initialCenter,
      zoom: focusLat !== null && focusLng !== null ? 15 : 12.2,
      minZoom: 4.5,
      maxBounds: INDONESIA_MAX_BOUNDS,
      maxPitch: centerPinActiveRef.current ? 0 : 55,
      attributionControl: { compact: true },
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: true, showZoom: true }),
      'bottom-right'
    );

    const handleStyleLoad = () => {
      const shouldShow3D = enable3DRef.current && !centerPinActiveRef.current;
      if (themeRef.current === 'pastel') {
        applyCutePastelPalette(map, shouldShow3D);
      } else {
        applyDetailPalette(map, shouldShow3D);
      }
      syncRouteLayer(map, routePointsRef.current);
      setMapError(null);
      setMapLoading(false);
    };

    map.on('style.load', handleStyleLoad);
    map.on('load', () => {
      setMapError(null);
      setMapLoading(false);
    });
    map.on('idle', () => {
      setMapLoading(false);
    });
    map.on('error', (event) => {
      const msg =
        event?.error instanceof Error
          ? event.error.message
          : typeof event?.error === 'string'
            ? event.error
            : 'Gagal memuat peta.';
      if (
        msg.toLowerCase().includes('worker') ||
        msg.toLowerCase().includes('failed to fetch') ||
        msg.toLowerCase().includes('network')
      ) {
        setMapError('Peta gagal dimuat. Periksa koneksi internet lalu coba lagi.');
        setMapLoading(false);
      }
    });

    map.on('movestart', () => {
      if (centerPinActiveRef.current) setIsMoving(true);
    });

    map.on('moveend', () => {
      if (centerPinActiveRef.current) {
        setIsMoving(false);
        const c = map.getCenter();
        onCenterChangeRef.current?.({
          latitude: Number(c.lat.toFixed(6)),
          longitude: Number(c.lng.toFixed(6)),
        });
      }
    });

    map.on('click', (e) => {
      if (centerPinActiveRef.current) {
        map.easeTo({ center: e.lngLat, duration: 280 });
      }
      if (onMapClickRef.current) {
        onMapClickRef.current({
          latitude: Number(e.lngLat.lat.toFixed(6)),
          longitude: Number(e.lngLat.lng.toFixed(6)),
        });
      }
    });

    mapRef.current = map;

    const failSafe = window.setTimeout(() => setMapLoading(false), 4500);
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        map.resize();
      });
      resizeObserver.observe(container);
    }

    return () => {
      window.clearTimeout(failSafe);
      resizeObserver?.disconnect();
      markerInstancesRef.current.forEach((m) => m.remove());
      markerInstancesRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
      hasFittedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pastikan maxPitch & 3D reset ke top-down saat mode centerPin aktif
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setMaxPitch(isCenterPinActive ? 0 : 55);
    if (isCenterPinActive) {
      if (map.getPitch() !== 0) map.easeTo({ pitch: 0, duration: 200 });
      if (map.isStyleLoaded()) syncBuildings3DLayer(map, false);
    } else if (map.isStyleLoaded()) {
      syncBuildings3DLayer(map, enable3D);
    }
  }, [enable3D, isCenterPinActive]);

  // Ganti style (Pastel / Detail) — aman terhadap React 19 StrictMode
  useEffect(() => {
    const map = mapRef.current;
    if (!map || theme === appliedThemeRef.current) return;
    appliedThemeRef.current = theme;
    setMapLoading(true);
    setMapError(null);
    map.setStyle(MAP_STYLES[theme]);
  }, [theme]);

  // Toggle bangunan 3D pastel
  useEffect(() => {
    const map = mapRef.current;
    if (!map || isCenterPinActive) return;
    if (map.isStyleLoaded()) {
      syncBuildings3DLayer(map, enable3D);
    }
    map.easeTo({ pitch: enable3D ? 45 : 0, duration: 450 });
  }, [enable3D, isCenterPinActive]);

  // Sinkronisasi marker pin stiker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markerInstancesRef.current.forEach((m) => m.remove());
    markerInstancesRef.current = [];

    const bounds = new maplibregl.LngLatBounds();
    let count = 0;

    for (const marker of markers) {
      const el = createMarkerElement(marker);
      if (onSelectMarkerRef.current) {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          onSelectMarkerRef.current?.(marker.id);
        });
      }

      const leafMarker = new maplibregl.Marker({
        element: el,
        draggable: Boolean(marker.draggable),
      })
        .setLngLat([marker.longitude, marker.latitude])
        .addTo(map);

      if (marker.label) {
        leafMarker.setPopup(
          new maplibregl.Popup({
            offset: 24,
            closeButton: false,
            className: 'pindate-popup',
          }).setText(marker.label)
        );
      }

      if (marker.draggable) {
        leafMarker.on('dragend', () => {
          const pos = leafMarker.getLngLat();
          onMarkerDragEndRef.current?.(marker.id, {
            latitude: Number(pos.lat.toFixed(6)),
            longitude: Number(pos.lng.toFixed(6)),
          });
        });
      }

      markerInstancesRef.current.push(leafMarker);
      bounds.extend([marker.longitude, marker.latitude]);
      count += 1;
    }

    if (count > 0 && !hasFittedRef.current && !isCenterPinActive) {
      if (count === 1) {
        map.jumpTo({
          center: [markers[0].longitude, markers[0].latitude],
          zoom: 15,
        });
      } else {
        map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 0 });
      }
      hasFittedRef.current = true;
    }
  }, [isCenterPinActive, markers]);

  // Sinkronisasi garis rute Itinerary
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    syncRouteLayer(map, routePoints);
  }, [routePoints]);

  // Sinkronisasi lokasi GPS user
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    userMarkerRef.current?.remove();
    userMarkerRef.current = null;

    if (userLocation) {
      userMarkerRef.current = new maplibregl.Marker({
        element: createUserElement(),
      })
        .setLngLat([userLocation.longitude, userLocation.latitude])
        .addTo(map);
    }
  }, [userLocation]);

  // Fokus kamera ketika focusCoords berubah
  useEffect(() => {
    const map = mapRef.current;
    if (!map || focusLat === null || focusLng === null) return;
    map.flyTo({
      center: [focusLng, focusLat],
      zoom: Math.max(map.getZoom(), 15),
      duration: 600,
    });
  }, [focusLat, focusLng]);

  // Emit koordinat tengah awal saat centerPin baru diaktifkan
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isCenterPinActive) return;
    const c = map.getCenter();
    onCenterChangeRef.current?.({
      latitude: Number(c.lat.toFixed(6)),
      longitude: Number(c.lng.toFixed(6)),
    });
  }, [isCenterPinActive]);

  function handleRetryLoad() {
    const map = mapRef.current;
    if (!map) return;
    setMapError(null);
    setMapLoading(true);
    appliedThemeRef.current = themeRef.current;
    map.setStyle(MAP_STYLES[themeRef.current]);
  }

  return (
    <div
      className={`relative isolate w-full overflow-hidden rounded-[18px] border border-[#EFE6E2] bg-[#F4F3EF] shadow-paper ${heightClass} ${className}`}
    >
      <div
        ref={containerRef}
        className={`h-full w-full z-0 ${onMapClick ? 'cursor-crosshair' : ''}`}
      />

      {/* Toggle Gaya Peta & 3D */}
      <div className="absolute bottom-3 left-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTheme((t) => (t === 'pastel' ? 'detail' : 'pastel'))}
          aria-label="Ganti tema peta"
          className="rounded-full border border-[#EFE6E2] bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#2D1F22] shadow-paper-sm hover:bg-[#F9F5F2] transition-colors cursor-pointer whitespace-nowrap"
        >
          {theme === 'pastel' ? 'Pastel' : 'Detail'}
        </button>

        {!isCenterPinActive ? (
          <button
            type="button"
            onClick={() => setEnable3D((prev) => !prev)}
            aria-pressed={enable3D}
            aria-label="Toggle bangunan 3D"
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold shadow-paper-sm transition-colors cursor-pointer whitespace-nowrap ${
              enable3D
                ? 'border-[#E85D7A]/40 bg-[#FFF0F4] text-[#C8405D]'
                : 'border-[#EFE6E2] bg-white/95 text-[#7E686C] hover:text-[#2D1F22]'
            }`}
          >
            3D
          </button>
        ) : null}
      </div>

      {/* Gojek/Grab-style Center Pin */}
      {centerPin?.active ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="relative flex flex-col items-center">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-white bg-[#E85D7A] center-pin-shadow transition-transform duration-150 ${
                isMoving ? '-translate-y-7 scale-110' : '-translate-y-4 scale-100'
              }`}
            >
              <span className="text-xl leading-none" aria-hidden="true">
                {centerPin.emoji ?? '📍'}
              </span>
            </div>
            <div
              className={`h-2 w-4 rounded-full bg-[#2D1F22]/25 transition-transform duration-150 ${
                isMoving ? 'scale-75 opacity-55' : 'scale-100 opacity-90'
              }`}
            />
          </div>
        </div>
      ) : null}

      {mapLoading && !mapError ? (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#FDFBF7]/75 backdrop-blur-[1px]">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#EFE6E2] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2D1F22] shadow-paper-sm">
            <CircleNotch size={14} weight="bold" className="animate-spin text-[#E85D7A]" />
            Memuat peta vektor...
          </div>
        </div>
      ) : null}

      {mapError ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#FDFBF7]/92 p-5 text-center">
          <div className="max-w-xs space-y-2.5">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF0F4] text-[#D94B69]">
              <WarningCircle size={20} weight="duotone" />
            </div>
            <p className="text-xs font-semibold text-[#2D1F22] leading-relaxed">
              {mapError}
            </p>
            <button
              type="button"
              onClick={handleRetryLoad}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-full bg-[#FFF0F4] px-3.5 py-1.5 text-xs font-semibold text-[#C8405D] hover:bg-[#FFE3EB] transition-colors cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default StickerMap;
