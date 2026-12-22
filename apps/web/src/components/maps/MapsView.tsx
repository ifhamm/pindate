import { useMemo, useState } from 'react';
import {
  Crosshair,
  MapPin,
  NavigationArrow,
  Path,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  buildGoogleMapsPlaceUrl,
  formatDistance,
  haversineDistanceKm,
  type Coordinates,
} from '../../lib/geo.ts';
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
import { StickerMap } from './StickerMap.tsx';

interface MapsViewProps {
  items: WishlistItem[];
  userCoords: Coordinates | null;
  geoLoading: boolean;
  geoError: string | null;
  onRequestLocation: () => Promise<Coordinates | null>;
  onSelectItem: (item: WishlistItem) => void;
  onAddToItinerary: (item: WishlistItem) => void;
}

export function MapsView({
  items,
  userCoords,
  geoLoading,
  geoError,
  onRequestLocation,
  onSelectItem,
  onAddToItinerary,
}: MapsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusCoords, setFocusCoords] = useState<Coordinates | null>(null);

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

  const markers = useMemo(
    () =>
      mappedItems.map((item) => {
        const cat = CATEGORIES.find((c) => c.id === item.category) ?? CATEGORIES[4];
        return {
          id: item.id,
          latitude: item.latitude as number,
          longitude: item.longitude as number,
          emoji: cat.emoji,
          bgHex: cat.hex,
          selected: selectedItem?.id === item.id,
          label: item.place_name ?? item.title,
        };
      }),
    [mappedItems, selectedItem?.id]
  );

  async function handleLocateMe() {
    const next = await onRequestLocation();
    if (next) {
      setFocusCoords(next);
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

      <div className="relative">
        <StickerMap
          markers={markers}
          userLocation={userCoords}
          focusCoords={focusCoords}
          onSelectMarker={(id) => {
            setSelectedId(id);
            const found = mappedItems.find((i) => i.id === id);
            if (found && found.latitude !== null && found.longitude !== null) {
              setFocusCoords({ latitude: found.latitude, longitude: found.longitude });
            }
          }}
        />

        <div className="pointer-events-none absolute top-3 left-3 right-3 z-[400] flex items-center justify-between gap-2">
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

      {selectedItem ? (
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
      ) : (
        <StickerCard className="p-5 text-center space-y-1.5">
          <p className="text-2xl" aria-hidden="true">🗺️</p>
          <p className="font-display text-base font-bold text-espresso">
            Belum ada pin di peta
          </p>
          <p className="text-xs font-semibold text-espresso/75">
            Ketuk salah satu item wishlist di bawah untuk menyematkan lokasinya.
          </p>
        </StickerCard>
      )}

      {unmappedItems.length > 0 ? (
        <div className="space-y-2">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-espresso/65 px-1">
            Belum ada koordinat ({unmappedItems.length})
          </h3>
          <div className="space-y-2">
            {unmappedItems.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectItem(item)}
                className="w-full text-left rounded-2xl border-2 border-dashed border-sand bg-cream px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="truncate font-display text-xs font-semibold text-espresso">
                  {(CATEGORIES.find((c) => c.id === item.category) ?? CATEGORIES[4]).emoji} {item.title}
                </span>
                <span className="shrink-0 rounded-full border border-espresso/40 bg-butter/60 px-2 py-0.5 text-[10px] font-bold text-espresso">
                  + Lokasi
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default MapsView;
