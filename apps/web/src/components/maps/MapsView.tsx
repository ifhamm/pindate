import { useMemo, useState } from 'react';
import {
  Check,
  Crosshair,
  MapPin,
  NavigationArrow,
  Path,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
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
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusCoords, setFocusCoords] = useState<Coordinates | null>(null);

  // Mode pasang pin langsung di peta utama untuk item yang belum punya koordinat
  const [pinningItem, setPinningItem] = useState<WishlistItem | null>(null);
  const [draftPinCoords, setDraftPinCoords] = useState<Coordinates | null>(null);
  const [savingPin, setSavingPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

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

  const markers = useMemo<StickerMapMarker[]>(() => {
    const base: StickerMapMarker[] = mappedItems.map((item) => {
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
    });

    if (pinningItem && draftPinCoords) {
      const cat =
        CATEGORIES.find((c) => c.id === pinningItem.category) ?? CATEGORIES[4];
      base.push({
        id: '__draft_pin__',
        latitude: draftPinCoords.latitude,
        longitude: draftPinCoords.longitude,
        emoji: cat.emoji,
        bgHex: '#FFB5C2',
        selected: true,
        draggable: true,
        label: `${pinningItem.title} (geser untuk ubah)`,
      });
    }

    return base;
  }, [draftPinCoords, mappedItems, pinningItem, selectedItem?.id]);

  async function handleLocateMe() {
    const next = await onRequestLocation();
    if (next) {
      setFocusCoords(next);
    }
  }

  function startPinning(item: WishlistItem) {
    setPinningItem(item);
    setDraftPinCoords(null);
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
    selectedItem && userCoords && selectedItem.latitude !== null && selectedItem.longitude !== null
      ? formatDistance(
          haversineDistanceKm(userCoords, {
            latitude: selectedItem.latitude,
            longitude: selectedItem.longitude,
          })
        )
      : null;

  return (
    <div className="space-y-3.5">
      <div className="-mx-4 px-4 overflow-x-auto pb-1">
        <div className="flex gap-2 w-max">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`rounded-full border-2 border-espresso px-3 py-1 font-display text-xs font-semibold cursor-pointer whitespace-nowrap ${
              categoryFilter === 'all' ? 'bg-espresso text-cream' : 'bg-cream text-espresso'
            }`}
          >
            Semua
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`rounded-full border-2 border-espresso px-3 py-1 font-display text-xs font-semibold cursor-pointer whitespace-nowrap ${
                categoryFilter === cat.id
                  ? `${cat.bgClass} shadow-sticker-dark`
                  : 'bg-cream text-espresso/80'
              }`}
            >
              {cat.emoji} {cat.label}
            </button>
          ))}
        </div>
      </div>

      {pinningItem ? (
        <StickerCard tone="butter" className="p-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-display text-xs font-bold text-espresso">
                📍 Mode Pasang Titik di Peta
              </p>
              <p className="text-xs font-semibold text-espresso/80 truncate">
                Ketuk area peta untuk menaruh pin: <span className="font-bold text-espresso">{pinningItem.title}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={cancelPinning}
              aria-label="Batal pasang titik"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-espresso bg-cream text-espresso cursor-pointer"
            >
              <X size={14} weight="bold" />
            </button>
          </div>

          {pinError ? (
            <p className="text-[11px] font-bold text-espresso bg-pink/50 rounded-xl px-2.5 py-1.5 border border-espresso/40">
              {pinError}
            </p>
          ) : null}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-espresso/75">
              {draftPinCoords
                ? `${draftPinCoords.latitude.toFixed(5)}, ${draftPinCoords.longitude.toFixed(5)}`
                : 'Belum ada titik diketuk'}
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
                variant="sage"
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
          onMapClick={pinningItem ? (coords) => setDraftPinCoords(coords) : undefined}
          onMarkerDragEnd={
            pinningItem
              ? (id, coords) => {
                  if (id === '__draft_pin__') {
                    setDraftPinCoords(coords);
                  }
                }
              : undefined
          }
          onSelectMarker={(id) => {
            if (id === '__draft_pin__' || pinningItem) return;
            setSelectedId(id);
            const found = mappedItems.find((i) => i.id === id);
            if (found && found.latitude !== null && found.longitude !== null) {
              setFocusCoords({ latitude: found.latitude, longitude: found.longitude });
            }
          }}
        />

        <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
          <StickerBadge tone="cream" className="pointer-events-auto shadow-sticker">
            <MapPin size={13} weight="duotone" />
            {mappedItems.length} titik lokasi
          </StickerBadge>

          <StickerButton
            type="button"
            variant="pink"
            size="sm"
            loading={geoLoading}
            onClick={() => void handleLocateMe()}
            className="pointer-events-auto"
          >
            <Crosshair size={15} weight="duotone" />
            Lokasi Saya
          </StickerButton>
        </div>
      </div>

      {geoError ? (
        <StickerCard tone="butter" className="px-3.5 py-2.5 flex items-start gap-2 text-xs font-bold">
          <WarningCircle size={16} weight="duotone" className="shrink-0 mt-0.5" />
          <span>{geoError}</span>
        </StickerCard>
      ) : null}

      {selectedItem && !pinningItem ? (
        <StickerCard className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <StickerBadge tone="butter">
                  {(CATEGORIES.find((c) => c.id === selectedItem.category) ?? CATEGORIES[4]).emoji}{' '}
                  {(CATEGORIES.find((c) => c.id === selectedItem.category) ?? CATEGORIES[4]).label}
                </StickerBadge>
                {selectedDistance ? (
                  <StickerBadge tone="sage">{selectedDistance} dari kamu</StickerBadge>
                ) : null}
              </div>
              <h3 className="font-display text-base font-bold text-espresso leading-snug">
                {selectedItem.title}
              </h3>
              {selectedItem.place_name ? (
                <p className="text-xs font-bold text-espresso/65 flex items-center gap-1 truncate">
                  <MapPin size={13} weight="duotone" className="shrink-0" />
                  {selectedItem.place_name}
                </p>
              ) : null}
            </div>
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
              variant="sage"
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
              className="inline-flex items-center justify-center gap-1 rounded-xl border-2 border-espresso bg-pink px-2 py-1.5 font-display text-xs font-semibold text-espresso shadow-sticker-dark sticker-press"
            >
              <NavigationArrow size={14} weight="duotone" />
              Maps
            </a>
          </div>
        </StickerCard>
      ) : !pinningItem ? (
        <StickerCard className="p-5 text-center space-y-1.5">
          <p className="text-2xl" aria-hidden="true">🗺️</p>
          <p className="font-display text-base font-bold text-espresso">
            Belum ada pin di peta
          </p>
          <p className="text-xs font-semibold text-espresso/75">
            Ketuk tombol <span className="font-bold text-espresso">+ Pin di Peta</span> pada item di bawah untuk langsung menaruh titiknya.
          </p>
        </StickerCard>
      ) : null}

      {unmappedItems.length > 0 ? (
        <div className="space-y-2">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-espresso/65 px-1">
            Belum ada koordinat ({unmappedItems.length})
          </h3>
          <div className="space-y-2">
            {unmappedItems.slice(0, 10).map((item) => {
              const isPinningThis = pinningItem?.id === item.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border-2 px-3 py-2 flex items-center justify-between gap-2 ${
                    isPinningThis
                      ? 'border-espresso bg-butter/50 shadow-sticker-dark'
                      : 'border-dashed border-sand bg-cream'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="min-w-0 flex-1 text-left truncate font-display text-xs font-semibold text-espresso cursor-pointer"
                  >
                    {(CATEGORIES.find((c) => c.id === item.category) ?? CATEGORIES[4]).emoji}{' '}
                    {item.title}
                  </button>
                  <StickerButton
                    type="button"
                    variant={isPinningThis ? 'cream' : 'butter'}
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
