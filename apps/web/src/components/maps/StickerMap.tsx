import { useEffect, useRef } from 'react';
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
  label?: string;
}

interface StickerMapProps {
  markers: StickerMapMarker[];
  userLocation?: Coordinates | null;
  routePoints?: Coordinates[];
  onSelectMarker?: (id: string) => void;
  onMapClick?: (coords: Coordinates) => void;
  focusCoords?: Coordinates | null;
  heightClass?: string;
  className?: string;
}

const DEFAULT_CENTER: [number, number] = [-6.2088, 106.8456]; // Jakarta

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

  const onSelectMarkerRef = useRef(onSelectMarker);
  const onMapClickRef = useRef(onMapClick);
  onSelectMarkerRef.current = onSelectMarker;
  onMapClickRef.current = onMapClick;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 12,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      {
        attribution: '&copy; OSM &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 19,
      }
    ).addTo(map);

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

    window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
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
    if (!map || !focusCoords) return;
    map.setView([focusCoords.latitude, focusCoords.longitude], Math.max(map.getZoom(), 14), {
      animate: true,
    });
  }, [focusCoords]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-3xl border-2 border-espresso bg-cream shadow-sticker ${heightClass} ${className}`}
    >
      <div ref={containerRef} className="h-full w-full z-0" />
    </div>
  );
}

export default StickerMap;
