import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowsOutSimple,
  Check,
  CircleNotch,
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
import { StickerButton } from '../ui/StickerPrimitives.tsx';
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
    <div className="space-y-3 rounded-2xl bg-[#FFF7FA] p-4">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-[#6E505A] flex items-center gap-1.5 min-w-0 truncate">
          <MapPin size={14} weight="duotone" className="shrink-0 text-[#F26A8D]" />
          <span className="truncate">Lokasi Tempat (opsional)</span>
        </label>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void handlePasteGoogleMaps()}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#F3DCE4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3A232B] hover:bg-[#FFF0F5] transition-colors cursor-pointer"
          >
            <ClipboardText size={12} weight="duotone" className="text-[#8A6A74]" />
            Tempel GMaps
          </button>
          <button
            type="button"
            onClick={() => setShowMap((prev) => !prev)}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              showMap
                ? 'border border-[#F3DCE4] bg-white text-[#6E505A] hover:bg-[#FFF0F5]'
                : 'bg-[#FFE2EB] text-[#B83258] hover:bg-[#FFD4E2]'
            }`}
          >
            <MapTrifold size={12} weight="duotone" />
            {showMap ? 'Tutup' : 'Peta'}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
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
          className="w-full min-w-0 rounded-xl border border-[#F3DCE4] bg-white px-3.5 py-2.5 text-sm text-[#3A232B] placeholder:text-[#8A6A74]/70 focus:border-[#F26A8D] focus:ring-2 focus:ring-[#F26A8D]/20 outline-none transition"
        />
        <button
          type="button"
          disabled={searching}
          onClick={() => void handleSearch()}
          aria-label="Cari lokasi"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFE2EB] text-[#B83258] hover:bg-[#FFD4E2] transition-colors cursor-pointer disabled:opacity-55"
        >
          {searching ? (
            <CircleNotch size={17} weight="bold" className="animate-spin" />
          ) : (
            <MagnifyingGlass size={17} weight="bold" />
          )}
        </button>
      </div>

      {results.length > 0 ? (
        <ul className="max-h-48 overflow-y-auto rose-scrollbar rounded-xl border border-[#F3DCE4] bg-white divide-y divide-[#F5E6EC] shadow-soft-sm">
          {results.map((item, idx) => (
            <li key={`${item.latitude}-${item.longitude}-${idx}`}>
              <button
                type="button"
                onClick={() => handleSelectCandidate(item)}
                className="w-full text-left px-3.5 py-2.5 cursor-pointer hover:bg-[#FFF7FA] transition-colors"
              >
                <p className="font-display text-xs font-semibold text-[#3A232B] truncate">
                  {item.place_name}
                </p>
                {item.address ? (
                  <p className="text-[11px] text-[#8A6A74] truncate">
                    {item.address}
                  </p>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {message ? (
        <p className="rounded-xl bg-[#FFF3E0] px-3 py-2 text-[11px] font-medium text-[#B86A14]">
          {message}
        </p>
      ) : null}

      {value.place_name || hasCoords ? (
        <div className="space-y-1.5 rounded-xl border border-[#F3DCE4] bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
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
                className="w-full min-w-0 bg-transparent font-display text-xs font-semibold text-[#3A232B] placeholder:text-[#8A6A74]/60 focus:outline-none border-b border-[#F3DCE4] focus:border-[#F26A8D] pb-0.5 transition-colors"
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
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFF0F5] text-[#8A6A74] hover:text-[#3A232B] transition-colors cursor-pointer"
            >
              <X size={13} weight="bold" />
            </button>
          </div>
          {hasCoords ? (
            <p className="text-[11px] text-[#8A6A74] pl-6">
              Titik: {value.latitude?.toFixed(5)}, {value.longitude?.toFixed(5)}
            </p>
          ) : null}
        </div>
      ) : null}

      {showMap ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-[#6E505A]">
              Geser peta sampai pin pas di lokasi (ala Gojek):
            </p>
            <div className="flex items-center gap-1.5 shrink-0">
              {userCoords ? (
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#F3DCE4] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#3A232B] hover:bg-[#FFF0F5] cursor-pointer transition-colors"
                >
                  <Crosshair size={12} weight="duotone" className="text-[#F26A8D]" />
                  Lokasiku
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setExpandedMap(true)}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#F3DCE4] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#3A232B] hover:bg-[#FFF0F5] cursor-pointer transition-colors"
              >
                <ArrowsOutSimple size={12} weight="duotone" className="text-[#F26A8D]" />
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
          className="fixed inset-0 z-[60] flex flex-col bg-[#FFF5F8] p-3 safe-top safe-bottom"
          role="dialog"
          aria-modal="true"
          aria-label="Pilih titik lokasi di peta"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
            <div>
              <h3 className="font-display text-base font-semibold text-[#3A232B]">
                Geser Peta untuk Pasang Pin
              </h3>
              <p className="text-[11px] text-[#8A6A74]">
                Posisikan pin tepat di atas lokasi, lalu ketuk Selesai.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExpandedMap(false)}
              aria-label="Tutup peta penuh"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF0F5] text-[#8A6A74] hover:text-[#3A232B] cursor-pointer transition-colors"
            >
              <X size={18} weight="bold" />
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

          <div className="mt-3 flex items-center justify-between gap-2 px-1">
            <p className="text-xs font-medium text-[#8A6A74] truncate">
              {hasCoords
                ? `${value.latitude?.toFixed(5)}, ${value.longitude?.toFixed(5)}`
                : 'Geser peta untuk memilih titik'}
            </p>
            <StickerButton
              type="button"
              variant="plush"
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
