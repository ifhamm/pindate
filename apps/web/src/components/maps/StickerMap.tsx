import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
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

interface StickerMapProps {
  markers: StickerMapMarker[];
  userLocation?: Coordinates | null;
  routePoints?: Coordinates[];
  onSelectMarker?: (id: string) => void;
  onMapClick?: (coords: Coordinates) => void;
  onMarkerDragEnd?: (id: string, coords: Coordinates) => void;
  focusCoords?: Coordinates | null;
  heightClass?: string;
  className?: string;
}

const DEFAULT_CENTER: [number, number] = [-6.2088, 106.8456]; // Jakarta

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const FALLBACK_TILE_URL =
  'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

function createStickerIcon(marker: StickerMapMarker): L.DivIcon {
  const bg = marker.bgHex ?? '#FFE599';
  const size = marker.selected ? 42 : 34;
  const shadow = marker.selected ? '3px 3px 0 #3D312A' : '2px 2px 0 #3D312A';
  const scale = marker.selected ? 'scale(1.08)' : 'scale(1)';
  const content =
    marker.number !== undefined
      ? `<span style="font-family:Fredoka,sans-serif;font-weight:700;font-size:14px;color:#3D312A;">${marker.number}</span>`
      : `<span style="font-size:${marker.selected ? 19 : 16}px;line-height:1;">${marker.emoji ?? '📍'}</span>`;

  return L.divIcon({
    className: 'pindate-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2.5px solid #3D312A;box-shadow:${shadow};display:flex;align-items:center;justify-content:center;transform:${scale};transition:transform 120ms ease;">${content}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function createUserIcon(): L.DivIcon {
  return L.divIcon({
    className: 'pindate-user-marker',
    html: `<div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;">
      <div style="position:absolute;inset:-6px;border-radius:9999px;background:rgba(255,181,194,0.45);border:1.5px solid #3D312A;"></div>
      <div style="width:14px;height:14px;border-radius:9999px;background:#FFB5C2;border:2.5px solid #3D312A;position:relative;z-index:2;"></div>
    </div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

export function StickerMap({
  markers,
  userLocation,
  routePoints,
  onSelectMarker,
  onMapClick,
  onMarkerDragEnd,
  focusCoords,
  heightClass = 'h-[52dvh] min-h-[320px]',
  className = '',
}: StickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const hasFittedRef = useRef(false);
  const [tilesLoading, setTilesLoading] = useState(true);

  const onSelectMarkerRef = useRef(onSelectMarker);
  const onMapClickRef = useRef(onMapClick);
  const onMarkerDragEndRef = useRef(onMarkerDragEnd);
  onSelectMarkerRef.current = onSelectMarker;
  onMapClickRef.current = onMapClick;
  onMarkerDragEndRef.current = onMarkerDragEnd;

  const focusLat = focusCoords?.latitude ?? null;
  const focusLng = focusCoords?.longitude ?? null;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const initialCenter: [number, number] =
      focusLat !== null && focusLng !== null
        ? [focusLat, focusLng]
        : DEFAULT_CENTER;

    const map = L.map(container, {
      center: initialCenter,
      zoom: focusLat !== null && focusLng !== null ? 15 : 12,
      zoomControl: false,
      attributionControl: true,
      tapHold: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    let tileErrors = 0;
    let anyTileLoaded = false;
    let switchedToFallback = false;

    const primaryLayer = L.tileLayer(OSM_TILE_URL, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      keepBuffer: 4,
    });

    primaryLayer.on('tileload', () => {
      anyTileLoaded = true;
      setTilesLoading(false);
    });

    primaryLayer.on('load', () => {
      setTilesLoading(false);
    });

    primaryLayer.on('tileerror', () => {
      tileErrors += 1;
      if (!anyTileLoaded && !switchedToFallback && tileErrors >= 3) {
        switchedToFallback = true;
        map.removeLayer(primaryLayer);
        const fallbackLayer = L.tileLayer(FALLBACK_TILE_URL, {
          attribution: '&copy; OpenStreetMap &copy; CARTO',
          subdomains: 'abcd',
          maxZoom: 19,
          keepBuffer: 4,
        });
        fallbackLayer.on('tileload', () => setTilesLoading(false));
        fallbackLayer.on('load', () => setTilesLoading(false));
        fallbackLayer.addTo(map);
      }
    });

    primaryLayer.addTo(map);

    const routeLayer = L.layerGroup().addTo(map);
    const markersLayer = L.layerGroup().addTo(map);
    const userLayer = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (onMapClickRef.current) {
        onMapClickRef.current({
          latitude: Number(e.latlng.lat.toFixed(6)),
          longitude: Number(e.latlng.lng.toFixed(6)),
        });
      }
    });

    mapRef.current = map;
    routeLayerRef.current = routeLayer;
    markersLayerRef.current = markersLayer;
    userLayerRef.current = userLayer;

    const invalidate = () => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ animate: false });
      }
    };

    const rafId = window.requestAnimationFrame(invalidate);
    const timer1 = window.setTimeout(invalidate, 150);
    const timer2 = window.setTimeout(invalidate, 450);
    const loadingFailSafe = window.setTimeout(() => setTilesLoading(false), 3500);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        invalidate();
      });
      resizeObserver.observe(container);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      window.clearTimeout(loadingFailSafe);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      markersLayerRef.current = null;
      userLayerRef.current = null;
      hasFittedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();
    const latLngs: L.LatLngExpression[] = [];

    for (const marker of markers) {
      const point: L.LatLngExpression = [marker.latitude, marker.longitude];
      latLngs.push(point);

      const leafMarker = L.marker(point, {
        icon: createStickerIcon(marker),
        zIndexOffset: marker.selected ? 500 : 0,
        draggable: Boolean(marker.draggable),
      });

      if (marker.label) {
        leafMarker.bindTooltip(marker.label, {
          direction: 'top',
          offset: [0, -20],
        });
      }

      if (onSelectMarkerRef.current) {
        leafMarker.on('click', () => {
          onSelectMarkerRef.current?.(marker.id);
        });
      }

      if (marker.draggable) {
        leafMarker.on('dragend', () => {
          const pos = leafMarker.getLatLng();
          onMarkerDragEndRef.current?.(marker.id, {
            latitude: Number(pos.lat.toFixed(6)),
            longitude: Number(pos.lng.toFixed(6)),
          });
        });
      }

      leafMarker.addTo(markersLayer);
    }

    if (latLngs.length > 0 && !hasFittedRef.current) {
      if (latLngs.length === 1) {
        map.setView(latLngs[0], 15, { animate: false });
      } else {
        const bounds = L.latLngBounds(latLngs);
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
      }
      hasFittedRef.current = true;
    }
  }, [markers]);

  useEffect(() => {
    const routeLayer = routeLayerRef.current;
    if (!routeLayer) return;
    routeLayer.clearLayers();

    if (routePoints && routePoints.length >= 2) {
      const latLngs: L.LatLngExpression[] = routePoints.map((p) => [
        p.latitude,
        p.longitude,
      ]);
      L.polyline(latLngs, {
        color: '#3D312A',
        weight: 4,
        dashArray: '8 8',
        opacity: 0.85,
      }).addTo(routeLayer);
    }
  }, [routePoints]);

  useEffect(() => {
    const userLayer = userLayerRef.current;
    if (!userLayer) return;
    userLayer.clearLayers();

    if (userLocation) {
      L.marker([userLocation.latitude, userLocation.longitude], {
        icon: createUserIcon(),
        zIndexOffset: 600,
      })
        .bindTooltip('Lokasi Kamu', { direction: 'top', offset: [0, -14] })
        .addTo(userLayer);
    }
  }, [userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || focusLat === null || focusLng === null) return;
    map.setView([focusLat, focusLng], Math.max(map.getZoom(), 14), {
      animate: true,
    });
  }, [focusLat, focusLng]);

  return (
    <div
      className={`relative isolate w-full overflow-hidden rounded-3xl border-2 border-espresso bg-cream-soft shadow-sticker ${heightClass} ${className}`}
    >
      <div
        ref={containerRef}
        className={`h-full w-full z-0 touch-none ${onMapClick ? 'cursor-crosshair' : ''}`}
      />
      {tilesLoading ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-cream-soft/75 backdrop-blur-[1px]">
          <div className="inline-flex items-center gap-2 rounded-full border-2 border-espresso bg-cream px-3 py-1.5 font-display text-xs font-semibold text-espresso shadow-sticker">
            <span className="h-3.5 w-3.5 rounded-full border-2 border-espresso border-t-pink animate-spin" />
            Memuat peta...
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default StickerMap;
