import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CircleNotch,
  Crosshair,
  MagnifyingGlass,
  MapPin,
  MapTrifold,
  NavigationArrow,
  Path,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { searchPlaces } from '../../lib/api.ts';
import {
  buildGoogleMapsPlaceUrl,
  formatDistance,
  haversineDistanceKm,
  type Coordinates,
} from '../../lib/geo.ts';
import { supabase } from '../../lib/supabase.ts';
import {
  CATEGORIES,
  type ItemCategory,
  type PlaceCandidate,
  type WishlistItem,
} from '../../types.ts';
import {
  StickerBadge,
  StickerButton,
  StickerCard,
} from '../ui/StickerPrimitives.tsx';
import { StickerMap, type StickerMapMarker } from './StickerMap.tsx';

interface MapsViewProps {
  items: WishlistItem[];
  userCoords: Coordinates | null;
  geoLoading: boolean;
  geoError: string | null;
  onRequestLocation: () => Promise<Coordinates | null>;
  onSelectItem: (item: WishlistItem) => void;
  onAddToItinerary: (item: WishlistItem) => void;
  onItemUpdated: (item: WishlistItem) => void;
}

export function MapsView({
  items,
  userCoords,
  geoLoading,
  geoError,
  onRequestLocation,
  onSelectItem,
  onAddToItinerary,
  onItemUpdated,
}: MapsViewProps) {
  const { session } = useAuth();
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusCoords, setFocusCoords] = useState<Coordinates | null>(null);

  // Search bar langsung di tab Maps
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlaceCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const searchSeqRef = useRef(0);

  // Mode pasang pin di peta utama untuk item yang belum punya koordinat
  const [pinningItem, setPinningItem] = useState<WishlistItem | null>(null);
  const [draftPinCoords, setDraftPinCoords] = useState<Coordinates | null>(null);
  const [savingPin, setSavingPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      return;
    }

    const seq = ++searchSeqRef.current;
    const timer = window.setTimeout(() => {
      setSearching(true);
      void searchPlaces(trimmed, session?.access_token, userCoords).then(
        (res) => {
          if (searchSeqRef.current !== seq) return;
          setSearchResults(res);
          setSearching(false);
        }
      );
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchQuery, session?.access_token, userCoords]);

  const mappedItems = useMemo(
    () =>
      items.filter(
        (item) =>
          item.latitude !== null &&
          item.longitude !== null &&
          (categoryFilter === 'all' || item.category === categoryFilter)
      ),
    [categoryFilter, items]
  );

  const unmappedItems = useMemo(
    () => items.filter((item) => item.latitude === null || item.longitude === null),
    [items]
  );

  const selectedItem = useMemo(
    () => mappedItems.find((item) => item.id === selectedId) ?? mappedItems[0] ?? null,
    [mappedItems, selectedId]
  );

  const markers = useMemo<StickerMapMarker[]>(
    () =>
      mappedItems.map((item) => {
        const cat = CATEGORIES.find((c) => c.id === item.category) ?? CATEGORIES[4];
        return {
          id: item.id,
          latitude: item.latitude as number,
          longitude: item.longitude as number,
          emoji: cat.emoji,
          bgHex: cat.hex,
          selected: !pinningItem && selectedItem?.id === item.id,
          label: item.place_name ?? item.title,
        };
      }),
    [mappedItems, pinningItem, selectedItem?.id]
  );

  const handleSelectSearchPlace = useCallback((place: PlaceCandidate) => {
    searchSeqRef.current += 1;
    setSearchResults([]);
    setSearchQuery(place.place_name);
    setFocusCoords({ latitude: place.latitude, longitude: place.longitude });
  }, []);

  async function handleLocateMe() {
    const next = await onRequestLocation();
    if (next) {
      setFocusCoords(next);
    }
  }

  function startPinning(item: WishlistItem) {
    setPinningItem(item);
    setDraftPinCoords(userCoords ?? null);
    setPinError(null);
    if (userCoords) {
      setFocusCoords(userCoords);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelPinning() {
    setPinningItem(null);
    setDraftPinCoords(null);
    setPinError(null);
  }

  async function handleSaveDirectPin() {
    if (!supabase || !pinningItem || !draftPinCoords) return;
    setSavingPin(true);
    setPinError(null);
    try {
      const { data, error } = await supabase
        .from('items')
        .update({
          latitude: draftPinCoords.latitude,
          longitude: draftPinCoords.longitude,
          place_name: pinningItem.place_name ?? pinningItem.title,
        })
        .eq('id', pinningItem.id)
        .select('*')
        .single();

      if (error || !data) {
        setPinError(error?.message ?? 'Gagal menyimpan titik lokasi.');
        return;
      }

      const updated = data as WishlistItem;
      onItemUpdated(updated);
      setSelectedId(updated.id);
      setFocusCoords({
        latitude: draftPinCoords.latitude,
        longitude: draftPinCoords.longitude,
      });
      setPinningItem(null);
      setDraftPinCoords(null);
    } finally {
      setSavingPin(false);
    }
  }

  const selectedDistance =
    selectedItem &&
    userCoords &&
    selectedItem.latitude !== null &&
    selectedItem.longitude !== null
      ? formatDistance(
          haversineDistanceKm(userCoords, {
            latitude: selectedItem.latitude,
            longitude: selectedItem.longitude,
          })
        )
      : null;

  const pinningEmoji = pinningItem
    ? (CATEGORIES.find((c) => c.id === pinningItem.category) ?? CATEGORIES[4]).emoji
    : '📍';

  return (
    <div className="space-y-3.5">
      <div className="relative">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="Cari tempat / daerah (misal: Blok M, PIK, Braga)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-[#EFE6E2] bg-white py-2.5 pl-9 pr-9 text-xs font-medium text-[#2D1F22] placeholder:text-[#7E686C]/75 shadow-paper-sm focus:border-[#E85D7A] focus:ring-2 focus:ring-[#E85D7A]/15 outline-none transition"
            />
            <MagnifyingGlass
              size={15}
              weight="duotone"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7E686C]"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                }}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7E686C] hover:text-[#2D1F22] cursor-pointer"
              >
                <X size={14} weight="bold" />
              </button>
            ) : null}
          </div>
          {searching ? (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#EFE6E2] bg-white shadow-paper-sm">
              <CircleNotch size={16} weight="bold" className="animate-spin text-[#E85D7A]" />
            </div>
          ) : null}
        </div>

        {searchResults.length > 0 ? (
          <ul className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-56 overflow-y-auto paper-scrollbar rounded-xl border border-[#EFE6E2] bg-white shadow-paper divide-y divide-[#EFE6E2]">
            {searchResults.map((place, idx) => (
              <li key={`${place.latitude}-${place.longitude}-${idx}`}>
                <button
                  type="button"
                  onClick={() => handleSelectSearchPlace(place)}
                  className="w-full px-3.5 py-2.5 text-left cursor-pointer hover:bg-[#F9F5F2] transition-colors"
                >
                  <p className="text-xs font-semibold text-[#2D1F22] truncate">
                    {place.place_name}
                  </p>
                  <p className="text-[11px] text-[#7E686C] truncate">
                    {place.address}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="-mx-4 px-4 overflow-x-auto no-scrollbar">
        <div className="flex gap-2 w-max">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              categoryFilter === 'all'
                ? 'bg-[#2D1F22] text-white'
                : 'bg-white/90 border border-[#EFE6E2] text-[#6E5B5F] hover:border-[#E85D7A]/40'
            }`}
          >
            Semua
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                categoryFilter === cat.id
                  ? 'bg-[#2D1F22] text-white'
                  : 'bg-white/90 border border-[#EFE6E2] text-[#6E5B5F] hover:border-[#E85D7A]/40'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {pinningItem ? (
        <StickerCard tone="pink" className="p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#C8405D] flex items-center gap-1">
                <MapPin size={13} weight="fill" />
                Geser Peta ke Lokasi
              </p>
              <p className="text-xs text-[#6E5B5F] truncate">
                Arahkan pin tengah ke:{' '}
                <span className="font-semibold text-[#2D1F22]">{pinningItem.title}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={cancelPinning}
              aria-label="Batal pasang titik"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white border border-[#EFE6E2] text-[#7E686C] hover:text-[#2D1F22] cursor-pointer transition-colors"
            >
              <X size={14} weight="bold" />
            </button>
          </div>

          {pinError ? (
            <p className="text-[11px] font-medium text-[#C8405D] bg-white rounded-xl px-3 py-1.5">
              {pinError}
            </p>
          ) : null}

          <div className="flex items-center justify-between gap-2">
            <span className="tabular-nums text-[11px] text-[#7E686C] truncate">
              {draftPinCoords
                ? `${draftPinCoords.latitude.toFixed(5)}, ${draftPinCoords.longitude.toFixed(5)}`
                : 'Geser peta untuk memilih titik'}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <StickerButton
                type="button"
                variant="cream"
                size="sm"
                onClick={cancelPinning}
              >
                Batal
              </StickerButton>
              <StickerButton
                type="button"
                variant="tactile"
                size="sm"
                loading={savingPin}
                disabled={!draftPinCoords}
                onClick={() => void handleSaveDirectPin()}
              >
                <Check size={14} weight="bold" />
                Simpan Titik
              </StickerButton>
            </div>
          </div>
        </StickerCard>
      ) : null}

      <div className="relative">
        <StickerMap
          markers={markers}
          userLocation={userCoords}
          focusCoords={focusCoords}
          centerPin={pinningItem ? { active: true, emoji: pinningEmoji } : undefined}
          onCenterChange={pinningItem ? (coords) => setDraftPinCoords(coords) : undefined}
          onSelectMarker={(id) => {
            if (pinningItem) return;
            setSelectedId(id);
            const found = mappedItems.find((i) => i.id === id);
            if (found && found.latitude !== null && found.longitude !== null) {
              setFocusCoords({ latitude: found.latitude, longitude: found.longitude });
            }
          }}
        />

        <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
          <span className="pointer-events-auto inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#EFE6E2] bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#2D1F22] shadow-paper-sm">
            <MapPin size={13} weight="fill" className="text-[#E85D7A]" />
            <span className="tabular-nums">{mappedItems.length}</span> titik lokasi
          </span>

          <StickerButton
            type="button"
            variant="pink"
            size="sm"
            loading={geoLoading}
            onClick={() => void handleLocateMe()}
            className="pointer-events-auto shadow-paper-sm"
          >
            <Crosshair size={14} weight="duotone" />
            Lokasi Saya
          </StickerButton>
        </div>
      </div>

      {geoError ? (
        <StickerCard
          tone="butter"
          className="px-4 py-3 flex items-start gap-2 text-xs font-medium text-[#C47318]"
        >
          <WarningCircle size={16} weight="duotone" className="shrink-0 mt-0.5" />
          <span>{geoError}</span>
        </StickerCard>
      ) : null}

      {selectedItem && !pinningItem ? (
        <StickerCard className="p-4 space-y-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <StickerBadge tone="pink">
                {(CATEGORIES.find((c) => c.id === selectedItem.category) ?? CATEGORIES[4]).label}
              </StickerBadge>
              {selectedDistance ? (
                <StickerBadge tone="sage">{selectedDistance} dari kamu</StickerBadge>
              ) : null}
            </div>
            <h3 className="text-[15px] font-bold tracking-[-0.015em] text-[#2D1F22] leading-snug">
              {selectedItem.title}
            </h3>
            {selectedItem.place_name ? (
              <p className="text-xs text-[#7E686C] flex items-center gap-1 truncate">
                <MapPin size={13} weight="fill" className="shrink-0 text-[#E85D7A]" />
                {selectedItem.place_name}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <StickerButton
              type="button"
              variant="cream"
              size="sm"
              onClick={() => onSelectItem(selectedItem)}
            >
              Detail
            </StickerButton>
            <StickerButton
              type="button"
              variant="pink"
              size="sm"
              onClick={() => onAddToItinerary(selectedItem)}
            >
              <Path size={14} weight="duotone" />
              Itinerary
            </StickerButton>
            <a
              href={
                selectedItem.google_maps_url ??
                buildGoogleMapsPlaceUrl(
                  {
                    latitude: selectedItem.latitude as number,
                    longitude: selectedItem.longitude as number,
                  },
                  selectedItem.place_name ?? selectedItem.title
                )
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full border border-[#EFE6E2] bg-[#F9F5F2] px-3 py-1.5 text-xs font-semibold text-[#2D1F22] hover:bg-[#FFF0F4] hover:text-[#C8405D] transition-colors"
            >
              <NavigationArrow size={13} weight="duotone" />
              Maps
            </a>
          </div>
        </StickerCard>
      ) : !pinningItem ? (
        <StickerCard className="p-5 text-center space-y-2">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF0F4] text-[#E85D7A]">
            <MapTrifold size={22} weight="duotone" />
          </div>
          <p className="text-[15px] font-bold tracking-[-0.02em] text-[#2D1F22]">
            Belum ada pin di peta
          </p>
          <p className="text-xs text-[#7E686C]">
            Cari lokasi di atas atau ketuk{' '}
            <span className="font-semibold text-[#2D1F22]">+ Pin di Peta</span>{' '}
            pada item di bawah.
          </p>
        </StickerCard>
      ) : null}

      {unmappedItems.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-[11.5px] font-semibold text-[#7E686C] px-1">
            Belum ada koordinat ({unmappedItems.length})
          </h3>
          <div className="space-y-2">
            {unmappedItems.slice(0, 10).map((item) => {
              const isPinningThis = pinningItem?.id === item.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-paper-sm transition-colors ${
                    isPinningThis
                      ? 'border-[#E85D7A]/45 bg-[#FFF0F4]'
                      : 'border-[#EFE6E2] bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="min-w-0 flex-1 text-left truncate text-xs font-semibold text-[#2D1F22] cursor-pointer"
                  >
                    {item.title}
                  </button>
                  <StickerButton
                    type="button"
                    variant={isPinningThis ? 'cream' : 'pink'}
                    size="sm"
                    onClick={() =>
                      isPinningThis ? cancelPinning() : startPinning(item)
                    }
                    className="shrink-0"
                  >
                    <MapPin size={12} weight="duotone" />
                    {isPinningThis ? 'Batal' : '+ Pin di Peta'}
                  </StickerButton>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default MapsView;
