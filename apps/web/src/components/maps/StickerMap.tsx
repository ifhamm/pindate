import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { CircleNotch } from '@phosphor-icons/react';
import type { Coordinates } from '../../lib/geo.ts';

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

const MAP_STYLES = {
  cozy: 'https://tiles.openfreemap.org/styles/liberty',
  bright: 'https://tiles.openfreemap.org/styles/bright',
} as const;

type MapTheme = keyof typeof MAP_STYLES;

function applySakuraPalette(map: maplibregl.Map) {
  const style = map.getStyle();
  if (!style?.layers) return;

  for (const layer of style.layers) {
    const id = layer.id.toLowerCase();
    try {
      if (layer.type === 'background') {
        map.setPaintProperty(layer.id, 'background-color', '#FFF5F8');
      } else if (layer.type === 'fill') {
        if (id.includes('water')) {
          map.setPaintProperty(layer.id, 'fill-color', '#D2E8FA');
        } else if (
          id.includes('park') ||
          id.includes('grass') ||
          id.includes('wood') ||
          id.includes('green') ||
          id.includes('meadow')
        ) {
          map.setPaintProperty(layer.id, 'fill-color', '#DDF0DE');
        } else if (id.includes('building')) {
          map.setPaintProperty(layer.id, 'fill-color', '#F7EAEF');
        }
      }
    } catch {
      // Abaikan layer dengan ekspresi paint yang tidak menerima nilai hex statis.
    }
  }
}

function createMarkerElement(marker: StickerMapMarker): HTMLDivElement {
  const bg = marker.bgHex ?? '#FFE2EB';
  const size = marker.selected ? 42 : 34;
  const shadow = marker.selected
    ? '0 0 0 4px rgba(242, 106, 141, 0.28), 0 6px 14px rgba(58, 35, 43, 0.2)'
    : '0 4px 12px rgba(58, 35, 43, 0.2)';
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
    span.style.fontFamily = 'Fredoka, sans-serif';
    span.style.fontWeight = '600';
    span.style.fontSize = '14px';
    span.style.color = '#3A232B';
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
  halo.style.background = 'rgba(242, 106, 141, 0.28)';

  const dot = document.createElement('div');
  dot.style.position = 'relative';
  dot.style.zIndex = '2';
  dot.style.width = '14px';
  dot.style.height = '14px';
  dot.style.borderRadius = '9999px';
  dot.style.background = '#F26A8D';
  dot.style.border = '2.5px solid #FFFFFF';
  dot.style.boxShadow = '0 2px 8px rgba(242, 106, 141, 0.45)';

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
        'line-color': '#F26A8D',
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

  const [theme, setTheme] = useState<MapTheme>('cozy');
  const [mapLoading, setMapLoading] = useState(true);
  const [isMoving, setIsMoving] = useState(false);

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

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const initialCenter: [number, number] =
      focusLat !== null && focusLng !== null
        ? [focusLng, focusLat]
        : DEFAULT_CENTER;

    const map = new maplibregl.Map({
      container,
      style: MAP_STYLES[theme],
      center: initialCenter,
      zoom: focusLat !== null && focusLng !== null ? 15 : 12.2,
      minZoom: 4.5,
      maxBounds: INDONESIA_MAX_BOUNDS,
      maxPitch: 0,
      attributionControl: { compact: true },
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: true, showZoom: true }),
      'bottom-right'
    );

    const handleStyleLoad = () => {
      applySakuraPalette(map);
      syncRouteLayer(map, routePointsRef.current);
      setMapLoading(false);
    };

    map.on('style.load', handleStyleLoad);
    map.on('load', () => setMapLoading(false));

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

    const failSafe = window.setTimeout(() => setMapLoading(false), 3500);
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

  // Ganti style (Cozy / Terang)
  const firstThemeRef = useRef(true);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (firstThemeRef.current) {
      firstThemeRef.current = false;
      return;
    }
    setMapLoading(true);
    map.setStyle(MAP_STYLES[theme]);
  }, [theme]);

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

    if (count > 0 && !hasFittedRef.current && !centerPin?.active) {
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
  }, [centerPin?.active, markers]);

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
    if (!map || !centerPin?.active) return;
    const c = map.getCenter();
    onCenterChangeRef.current?.({
      latitude: Number(c.lat.toFixed(6)),
      longitude: Number(c.lng.toFixed(6)),
    });
  }, [centerPin?.active]);

  return (
    <div
      className={`relative isolate w-full overflow-hidden rounded-[24px] border border-[#F3DCE4] bg-[#FFF7FA] shadow-soft ${heightClass} ${className}`}
    >
      <div
        ref={containerRef}
        className={`h-full w-full z-0 ${onMapClick ? 'cursor-crosshair' : ''}`}
      />

      {/* Toggle Gaya Peta */}
      <button
        type="button"
        onClick={() => setTheme((t) => (t === 'cozy' ? 'bright' : 'cozy'))}
        aria-label="Ganti tema peta"
        className="absolute bottom-3 left-3 z-20 rounded-full border border-[#F3DCE4] bg-white/95 px-3 py-1 font-display text-[11px] font-medium text-[#3A232B] shadow-soft-sm hover:bg-[#FFF7FA] transition-colors cursor-pointer whitespace-nowrap"
      >
        {theme === 'cozy' ? '🎨 Cozy' : '☀️ Terang'}
      </button>

      {/* Gojek/Grab-style Center Pin */}
      {centerPin?.active ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="relative flex flex-col items-center">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-white bg-[#F26A8D] center-pin-shadow transition-transform duration-150 ${
                isMoving ? '-translate-y-7 scale-110' : '-translate-y-4 scale-100'
              }`}
            >
              <span className="text-xl leading-none" aria-hidden="true">
                {centerPin.emoji ?? '📍'}
              </span>
            </div>
            <div
              className={`h-2 w-4 rounded-full bg-[#3A232B]/25 transition-transform duration-150 ${
                isMoving ? 'scale-75 opacity-55' : 'scale-100 opacity-90'
              }`}
            />
          </div>
        </div>
      ) : null}

      {mapLoading ? (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#FFF5F8]/75 backdrop-blur-[1px]">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#F3DCE4] bg-white px-3.5 py-1.5 font-display text-xs font-medium text-[#3A232B] shadow-soft-sm">
            <CircleNotch size={14} weight="bold" className="animate-spin text-[#F26A8D]" />
            Memuat peta vektor...
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default StickerMap;
