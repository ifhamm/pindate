import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowsOutSimple,
  Check,
  ClipboardText,
  Crosshair,
  MagnifyingGlass,
  MapPin,
  MapTrifold,
  X,
} from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { resolveGoogleMapsLink, searchPlaces } from '../../lib/api.ts';
import type { Coordinates } from '../../lib/geo.ts';
import type { PlaceCandidate } from '../../types.ts';
import { StickerButton, StickerInput } from '../ui/StickerPrimitives.tsx';
import { StickerMap } from './StickerMap.tsx';

export interface LocationValue {
  place_name: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  google_maps_url: string | null;
}

interface LocationPickerProps {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
  userCoords?: Coordinates | null;
  emoji?: string;
  defaultShowMap?: boolean;
}

const GOOGLE_MAPS_URL_PATTERN =
  /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.com|(?:[a-z0-9-]+\.)?google\.com\/maps)[^\s<>"']*/i;

function extractGoogleMapsUrl(text: string): string | null {
  const match = GOOGLE_MAPS_URL_PATTERN.exec(text.trim());
  if (!match?.[0]) return null;
  const cleaned = match[0].replace(/[.,!?;:)\]}'"]+$/, '');
  return cleaned.replace(/^http:\/\//i, 'https://');
}

export function LocationPicker({
  value,
  onChange,
  userCoords,
  emoji = '📍',
  defaultShowMap = false,
}: LocationPickerProps) {
  const { session } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [showMap, setShowMap] = useState(defaultShowMap);
  const [expandedMap, setExpandedMap] = useState(false);
  const [focusCoords, setFocusCoords] = useState<Coordinates | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const reqSeqRef = useRef(0);
  const valueRef = useRef(value);
  valueRef.current = value;

  const hasCoords = value.latitude !== null && value.longitude !== null;

  const activeFocusCoords = useMemo(() => {
    if (focusCoords) return focusCoords;
    if (hasCoords) {
      return {
        latitude: value.latitude as number,
        longitude: value.longitude as number,
      };
    }
    return userCoords ?? null;
  }, [focusCoords, hasCoords, userCoords, value.latitude, value.longitude]);

  const runResolveMapsUrl = useCallback(
    async (mapsUrl: string) => {
      setSearching(true);
      setResults([]);
      setMessage(null);
      try {
        const resolved = await resolveGoogleMapsLink(
          mapsUrl,
          session?.access_token
        );
        onChange({
          place_name: resolved.place_name ?? valueRef.current.place_name ?? 'Lokasi Pin',
          address: resolved.address ?? valueRef.current.address,
          latitude: resolved.latitude,
          longitude: resolved.longitude,
          google_maps_url: resolved.google_maps_url,
        });
        if (resolved.latitude !== null && resolved.longitude !== null) {
          setFocusCoords({
            latitude: resolved.latitude,
            longitude: resolved.longitude,
          });
        }
        if (resolved.fallback) {
          setShowMap(true);
          setMessage(
            'Link tersimpan, tapi koordinat belum ketemu. Geser peta di bawah untuk pasang pin!'
          );
        } else {
          setMessage('Koordinat dari link Google Maps berhasil diambil!');
          setQuery('');
        }
      } finally {
        setSearching(false);
      }
    },
    [onChange, session?.access_token]
  );

  // Live debounced autocomplete untuk pencarian tempat di Indonesia
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || extractGoogleMapsUrl(trimmed) || trimmed.length < 2) {
      setResults([]);
      return;
    }

    const seq = ++reqSeqRef.current;
    const timer = window.setTimeout(() => {
      setSearching(true);
      void searchPlaces(trimmed, session?.access_token, userCoords).then(
        (candidates) => {
          if (reqSeqRef.current !== seq) return;
          setResults(candidates);
          setSearching(false);
        }
      );
    }, 350);

    return () => {
      window.clearTimeout(timer);
    };
  }, [query, session?.access_token, userCoords]);

  async function handleSearch() {
    const trimmed = query.trim();
    if (!trimmed) return;
    setMessage(null);

    const mapsUrl = extractGoogleMapsUrl(trimmed);
    if (mapsUrl) {
      await runResolveMapsUrl(mapsUrl);
      return;
    }

    if (trimmed.length < 2) {
      setMessage('Ketik minimal 2 huruf nama tempat.');
      return;
    }

    const seq = ++reqSeqRef.current;
    setSearching(true);
    try {
      const candidates = await searchPlaces(
        trimmed,
        session?.access_token,
        userCoords
      );
      if (reqSeqRef.current !== seq) return;
      if (candidates.length === 0) {
        setResults([]);
        setMessage(
          'Belum ketemu di database peta. Tempel link Google Maps atau geser pin di peta!'
        );
        setShowMap(true);
      } else {
        setResults(candidates);
      }
    } finally {
      if (reqSeqRef.current === seq) setSearching(false);
    }
  }

  async function handlePasteGoogleMaps() {
    if (!navigator.clipboard?.readText) {
      setMessage('Tempel link Google Maps langsung ke kolom pencarian di atas ya!');
      return;
    }
    try {
      const clip = await navigator.clipboard.readText();
      const mapsUrl = extractGoogleMapsUrl(clip);
      if (!mapsUrl) {
        setMessage('Belum ada link Google Maps di clipboard. Salin dari Google Maps lalu coba lagi!');
        return;
      }
      setQuery(mapsUrl);
      await runResolveMapsUrl(mapsUrl);
    } catch {
      setMessage('Izin clipboard ditolak. Tempel link Google Maps ke kolom di atas ya!');
    }
  }

  function handleSelectCandidate(candidate: PlaceCandidate) {
    reqSeqRef.current += 1;
    onChange({
      place_name: candidate.place_name,
      address: candidate.address,
      latitude: candidate.latitude,
      longitude: candidate.longitude,
      google_maps_url: candidate.google_maps_url ?? null,
    });
    setFocusCoords({
      latitude: candidate.latitude,
      longitude: candidate.longitude,
    });
    setResults([]);
    setQuery('');
    setShowMap(true);
    setMessage('Lokasi dipilih! Geser peta sedikit kalau ingin lebih presisi.');
  }

  const handleCenterPinChange = useCallback(
    (coords: Coordinates) => {
      const current = valueRef.current;
      if (
        current.latitude !== null &&
        current.longitude !== null &&
        Math.abs(current.latitude - coords.latitude) < 0.00001 &&
        Math.abs(current.longitude - coords.longitude) < 0.00001
      ) {
        return;
      }
      onChange({
        place_name: current.place_name ?? 'Lokasi Pin',
        address: current.address,
        latitude: coords.latitude,
        longitude: coords.longitude,
        google_maps_url: current.google_maps_url,
      });
    },
    [onChange]
  );

  function handleUseCurrentLocation() {
    if (!userCoords) return;
    setFocusCoords(userCoords);
    handleCenterPinChange(userCoords);
    setMessage('Pin dipindahkan ke lokasi GPS kamu!');
  }

  return (
    <div className="space-y-2.5 rounded-2xl border-2 border-dashed border-sand bg-cream-soft p-3.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-bold text-espresso/80 flex items-center gap-1">
          <MapPin size={14} weight="duotone" />
          Lokasi Tempat (opsional)
        </label>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handlePasteGoogleMaps()}
            className="inline-flex items-center gap-1 rounded-xl border-2 border-espresso bg-cream px-2.5 py-1 font-display text-[11px] font-semibold text-espresso cursor-pointer sticker-press"
          >
            <ClipboardText size={13} weight="duotone" />
            Tempel GMaps
          </button>
          <StickerButton
            type="button"
            variant={showMap ? 'cream' : 'butter'}
            size="sm"
            onClick={() => setShowMap((prev) => !prev)}
          >
            <MapTrifold size={14} weight="duotone" />
            {showMap ? 'Tutup' : 'Peta'}
          </StickerButton>
        </div>
      </div>

      <div className="flex gap-2">
        <StickerInput
          type="text"
          placeholder="Cari nama tempat / mall / area di Indo..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleSearch();
            }
          }}
        />
        <StickerButton
          type="button"
          variant="sage"
          size="md"
          loading={searching}
          onClick={() => void handleSearch()}
          aria-label="Cari lokasi"
          className="shrink-0"
        >
          <MagnifyingGlass size={18} weight="duotone" />
        </StickerButton>
      </div>

      {results.length > 0 ? (
        <ul className="space-y-1.5 max-h-48 overflow-y-auto">
          {results.map((item, idx) => (
            <li key={`${item.latitude}-${item.longitude}-${idx}`}>
              <button
                type="button"
                onClick={() => handleSelectCandidate(item)}
                className="w-full text-left rounded-xl border-2 border-espresso/70 bg-cream px-3 py-2 cursor-pointer hover:bg-butter/40"
              >
                <p className="font-display text-xs font-bold text-espresso truncate">
                  {item.place_name}
                </p>
                {item.address ? (
                  <p className="text-[11px] font-semibold text-espresso/65 truncate">
                    {item.address}
                  </p>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {message ? (
        <p className="text-[11px] font-bold text-espresso/80 rounded-xl bg-butter/60 border border-espresso/30 px-2.5 py-1.5">
          {message}
        </p>
      ) : null}

      {value.place_name || hasCoords ? (
        <div className="space-y-2 rounded-xl border-2 border-espresso bg-cream px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <span className="text-sm shrink-0" aria-hidden="true">
                {emoji}
              </span>
              <input
                type="text"
                value={value.place_name ?? ''}
                onChange={(e) =>
                  onChange({
                    ...value,
                    place_name: e.target.value || null,
                  })
                }
                placeholder="Nama tempat (misal: M Bloc Space)"
                aria-label="Nama tempat"
                className="w-full min-w-0 bg-transparent font-display text-xs font-bold text-espresso placeholder:text-espresso/40 focus:outline-none border-b border-dashed border-espresso/30 focus:border-espresso pb-0.5"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onChange({
                  place_name: null,
                  address: null,
                  latitude: null,
                  longitude: null,
                  google_maps_url: null,
                });
                setMessage(null);
              }}
              aria-label="Hapus lokasi"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-espresso/50 bg-cream-soft text-espresso cursor-pointer shrink-0"
            >
              <X size={13} weight="duotone" />
            </button>
          </div>
          {hasCoords ? (
            <p className="text-[10px] font-bold text-espresso/60">
              Titik: {value.latitude?.toFixed(5)}, {value.longitude?.toFixed(5)}
            </p>
          ) : null}
        </div>
      ) : null}

      {showMap ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-espresso/75">
              Geser peta sampai pin pas di lokasi (ala Gojek):
            </p>
            <div className="flex items-center gap-1.5 shrink-0">
              {userCoords ? (
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  className="inline-flex items-center gap-1 rounded-lg border border-espresso/60 bg-cream px-2 py-1 text-[10px] font-bold text-espresso cursor-pointer hover:bg-pink/40"
                >
                  <Crosshair size={12} weight="duotone" />
                  Lokasiku
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setExpandedMap(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-espresso/60 bg-cream px-2 py-1 text-[10px] font-bold text-espresso cursor-pointer hover:bg-butter/50"
              >
                <ArrowsOutSimple size={12} weight="duotone" />
                Perbesar
              </button>
            </div>
          </div>
          <StickerMap
            heightClass="h-64"
            markers={[]}
            userLocation={userCoords}
            focusCoords={activeFocusCoords}
            centerPin={{ active: true, emoji }}
            onCenterChange={handleCenterPinChange}
          />
        </div>
      ) : null}

      {expandedMap ? (
        <div
          className="fixed inset-0 z-[60] flex flex-col bg-cream-soft p-3 safe-top safe-bottom"
          role="dialog"
          aria-modal="true"
          aria-label="Pilih titik lokasi di peta"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-espresso">
                Geser Peta untuk Pasang Pin
              </h3>
              <p className="text-[11px] font-semibold text-espresso/70">
                Posisikan pin tepat di atas lokasi, lalu ketuk Selesai.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExpandedMap(false)}
              aria-label="Tutup peta penuh"
              className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-espresso bg-cream text-espresso cursor-pointer sticker-press shrink-0"
            >
              <X size={18} weight="duotone" />
            </button>
          </div>

          <div className="relative flex-1 min-h-0">
            <StickerMap
              heightClass="h-full"
              markers={[]}
              userLocation={userCoords}
              focusCoords={activeFocusCoords}
              centerPin={{ active: true, emoji }}
              onCenterChange={handleCenterPinChange}
            />
            {userCoords ? (
              <div className="absolute top-3 right-3 z-20">
                <StickerButton
                  type="button"
                  variant="pink"
                  size="sm"
                  onClick={handleUseCurrentLocation}
                >
                  <Crosshair size={14} weight="duotone" />
                  Lokasi Saya
                </StickerButton>
              </div>
            ) : null}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-espresso/75 truncate">
              {hasCoords
                ? `${value.latitude?.toFixed(5)}, ${value.longitude?.toFixed(5)}`
                : 'Geser peta untuk memilih titik'}
            </p>
            <StickerButton
              type="button"
              variant="sage"
              size="md"
              onClick={() => setExpandedMap(false)}
              className="shrink-0"
            >
              <Check size={16} weight="bold" />
              Selesai
            </StickerButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
