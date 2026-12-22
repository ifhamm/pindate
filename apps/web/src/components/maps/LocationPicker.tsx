import { useState } from 'react';
import {
  Crosshair,
  MagnifyingGlass,
  MapPin,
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
}

function looksLikeGoogleMapsUrl(text: string): boolean {
  return /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.com|([a-z0-9-]+\.)?google\.com\/maps)/i.test(
    text.trim()
  );
}

export function LocationPicker({
  value,
  onChange,
  userCoords,
  emoji = '📍',
}: LocationPickerProps) {
  const { session } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const hasCoords = value.latitude !== null && value.longitude !== null;

  async function handleSearch() {
    const trimmed = query.trim();
    if (!trimmed) return;
    setMessage(null);
    setResults([]);
    setSearching(true);

    try {
      if (looksLikeGoogleMapsUrl(trimmed)) {
        const resolved = await resolveGoogleMapsLink(
          trimmed,
          session?.access_token
        );
        onChange({
          place_name: resolved.place_name ?? value.place_name ?? 'Lokasi Pin',
          address: resolved.address ?? value.address,
          latitude: resolved.latitude,
          longitude: resolved.longitude,
          google_maps_url: resolved.google_maps_url,
        });
        if (resolved.fallback) {
          setShowMap(true);
          setMessage(
            'Link tersimpan, tapi koordinat belum ketemu. Ketuk titik lokasi di peta mini di bawah ya!'
          );
        } else {
          setMessage('Koordinat dari link Google Maps berhasil diambil!');
          setQuery('');
        }
        return;
      }

      if (trimmed.length < 2) {
        setMessage('Ketik minimal 2 huruf nama tempat.');
        return;
      }

      const candidates = await searchPlaces(
        trimmed,
        session?.access_token,
        userCoords
      );
      if (candidates.length === 0) {
        setMessage('Tempat tidak ditemukan. Coba tempel link Google Maps atau ketuk pin manual di peta.');
        setShowMap(true);
      } else {
        setResults(candidates);
      }
    } finally {
      setSearching(false);
    }
  }

  function handleSelectCandidate(candidate: PlaceCandidate) {
    onChange({
      place_name: candidate.place_name,
      address: candidate.address,
      latitude: candidate.latitude,
      longitude: candidate.longitude,
      google_maps_url: candidate.google_maps_url ?? null,
    });
    setResults([]);
    setQuery('');
    setMessage(null);
  }

  function handleMapClick(coords: Coordinates) {
    onChange({
      place_name: value.place_name ?? 'Lokasi Pin',
      address: value.address,
      latitude: coords.latitude,
      longitude: coords.longitude,
      google_maps_url: value.google_maps_url,
    });
    setMessage('Pin dipindahkan ke titik pilihanmu!');
  }

  return (
    <div className="space-y-2.5 rounded-2xl border-2 border-dashed border-sand bg-cream-soft p-3.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-bold text-espresso/80 flex items-center gap-1">
          <MapPin size={14} weight="duotone" />
          Lokasi Tempat (opsional)
        </label>
        <button
          type="button"
          onClick={() => setShowMap((prev) => !prev)}
          className="text-[11px] font-bold text-espresso underline cursor-pointer inline-flex items-center gap-1"
        >
          <Crosshair size={13} weight="duotone" />
          {showMap ? 'Tutup Peta' : 'Pin di Peta'}
        </button>
      </div>

      <div className="flex gap-2">
        <StickerInput
          type="text"
          placeholder="Cari nama tempat atau tempel link Google Maps"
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
        <ul className="space-y-1.5 max-h-40 overflow-y-auto">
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
        <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-espresso bg-cream px-3 py-2">
          <div className="min-w-0">
            <p className="font-display text-xs font-bold text-espresso truncate">
              {emoji} {value.place_name ?? 'Lokasi Pin'}
            </p>
            {hasCoords ? (
              <p className="text-[10px] font-bold text-espresso/60">
                {value.latitude?.toFixed(4)}, {value.longitude?.toFixed(4)}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() =>
              onChange({
                place_name: null,
                address: null,
                latitude: null,
                longitude: null,
                google_maps_url: null,
              })
            }
            aria-label="Hapus lokasi"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-espresso/50 bg-cream-soft text-espresso cursor-pointer shrink-0"
          >
            <X size={13} weight="duotone" />
          </button>
        </div>
      ) : null}

      {showMap ? (
        <div className="space-y-1">
          <p className="text-[11px] font-bold text-espresso/65">
            Ketuk area peta untuk menempatkan pin secara manual:
          </p>
          <StickerMap
            heightClass="h-44"
            markers={
              hasCoords
                ? [
                    {
                      id: 'picked',
                      latitude: value.latitude as number,
                      longitude: value.longitude as number,
                      emoji,
                      bgHex: '#FFB5C2',
                      selected: true,
                    },
                  ]
                : []
            }
            userLocation={userCoords}
            focusCoords={
              hasCoords
                ? {
                    latitude: value.latitude as number,
                    longitude: value.longitude as number,
                  }
                : userCoords
            }
            onMapClick={handleMapClick}
          />
        </div>
      ) : null}
    </div>
  );
}
