import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarBlank,
  CheckCircle,
  Circle,
  Clock,
  MapPin,
  NavigationArrow,
  Plus,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  buildGoogleMapsDirectionsUrl,
  formatDistance,
  haversineDistanceKm,
  type Coordinates,
} from '../../lib/geo.ts';
import type { NewStopInput } from '../../hooks/useSpaceItineraries.ts';
import type { Itinerary, ItineraryStop, WishlistItem } from '../../types.ts';
import { formatShortDate } from '../items/ItemCard.tsx';
import { LocationPicker, type LocationValue } from '../maps/LocationPicker.tsx';
import { StickerMap } from '../maps/StickerMap.tsx';
import {
  BottomSheet,
  StickerBadge,
  StickerButton,
  StickerCard,
  StickerInput,
} from '../ui/StickerPrimitives.tsx';

interface ItineraryViewProps {
  itineraries: Itinerary[];
  stops: ItineraryStop[];
  items: WishlistItem[];
  loading: boolean;
  error: string | null;
  userCoords: Coordinates | null;
  onCreateItinerary: (input: {
    title: string;
    trip_date?: string | null;
    notes?: string | null;
  }) => Promise<{ data: Itinerary | null; error: string | null }>;
  onDeleteItinerary: (id: string) => Promise<{ error: string | null }>;
  onAddStop: (input: NewStopInput) => Promise<{ data: ItineraryStop | null; error: string | null }>;
  onToggleVisited: (stop: ItineraryStop) => Promise<void>;
  onMoveStop: (itineraryId: string, stopId: string, direction: 'up' | 'down') => Promise<void>;
  onDeleteStop: (stopId: string) => Promise<void>;
}

export function ItineraryView({
  itineraries,
  stops,
  items,
  loading,
  error,
  userCoords,
  onCreateItinerary,
  onDeleteItinerary,
  onAddStop,
  onToggleVisited,
  onMoveStop,
  onDeleteStop,
}: ItineraryViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [addStopOpen, setAddStopOpen] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [stopMode, setStopMode] = useState<'item' | 'custom'>('item');
  const [pickedItemId, setPickedItemId] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [stopNotes, setStopNotes] = useState('');
  const [stopLocation, setStopLocation] = useState<LocationValue>({
    place_name: null,
    address: null,
    latitude: null,
    longitude: null,
    google_maps_url: null,
  });

  const activeItinerary = useMemo(
    () => itineraries.find((i) => i.id === selectedId) ?? null,
    [itineraries, selectedId]
  );

  const activeStops = useMemo(() => {
    if (!activeItinerary) return [];
    return stops
      .filter((s) => s.itinerary_id === activeItinerary.id)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [activeItinerary, stops]);

  const itemMap = useMemo(() => {
    const map = new Map<string, WishlistItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

  const routeStopsWithCoords = useMemo(() => {
    const list: Array<{ stop: ItineraryStop; lat: number; lng: number; label: string; index: number }> = [];
    activeStops.forEach((stop, idx) => {
      const linked = stop.item_id ? itemMap.get(stop.item_id) : undefined;
      const lat = stop.latitude ?? linked?.latitude ?? null;
      const lng = stop.longitude ?? linked?.longitude ?? null;
      if (lat !== null && lng !== null) {
        list.push({
          stop,
          lat,
          lng,
          label: stop.custom_title ?? linked?.title ?? stop.place_name ?? `Stop ${idx + 1}`,
          index: idx + 1,
        });
      }
    });
    return list;
  }, [activeStops, itemMap]);

  const directionsUrl = useMemo(
    () =>
      buildGoogleMapsDirectionsUrl(
        routeStopsWithCoords.map((r) => ({ latitude: r.lat, longitude: r.lng })),
        userCoords
      ),
    [routeStopsWithCoords, userCoords]
  );

  async function handleCreateItinerary(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!newTitle.trim()) {
      setFormError('Judul Itinerary wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await onCreateItinerary({
        title: newTitle,
        trip_date: newDate || null,
        notes: newNotes || null,
      });
      if (res.error) {
        setFormError(res.error);
      } else if (res.data) {
        setCreateOpen(false);
        setNewTitle('');
        setNewDate('');
        setNewNotes('');
        setSelectedId(res.data.id);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddStop(e: FormEvent) {
    e.preventDefault();
    if (!activeItinerary) return;
    setFormError(null);
    setSubmitting(true);

    try {
      if (stopMode === 'item') {
        const picked = itemMap.get(pickedItemId);
        if (!picked) {
          setFormError('Pilih salah satu item wishlist terlebih dahulu.');
          return;
        }
        const res = await onAddStop({
          itinerary_id: activeItinerary.id,
          item_id: picked.id,
          custom_title: null,
          place_name: picked.place_name ?? picked.title,
          latitude: picked.latitude,
          longitude: picked.longitude,
          google_maps_url: picked.google_maps_url,
          time_slot: timeSlot || null,
          notes: stopNotes || null,
        });
        if (res.error) {
          setFormError(res.error);
          return;
        }
      } else {
        if (!customTitle.trim()) {
          setFormError('Nama pemberhentian wajib diisi.');
          return;
        }
        const res = await onAddStop({
          itinerary_id: activeItinerary.id,
          custom_title: customTitle,
          place_name: stopLocation.place_name,
          latitude: stopLocation.latitude,
          longitude: stopLocation.longitude,
          google_maps_url: stopLocation.google_maps_url,
          time_slot: timeSlot || null,
          notes: stopNotes || null,
        });
        if (res.error) {
          setFormError(res.error);
          return;
        }
      }

      setAddStopOpen(false);
      setPickedItemId('');
      setCustomTitle('');
      setTimeSlot('');
      setStopNotes('');
      setStopLocation({
        place_name: null,
        address: null,
        latitude: null,
        longitude: null,
        google_maps_url: null,
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (activeItinerary) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="inline-flex items-center gap-1 rounded-full border-2 border-espresso bg-cream px-3 py-1 font-display text-xs font-semibold text-espresso cursor-pointer"
          >
            <ArrowLeft size={14} weight="duotone" />
            Daftar
          </button>

          <button
            type="button"
            onClick={() => {
              void onDeleteItinerary(activeItinerary.id);
              setSelectedId(null);
            }}
            aria-label="Hapus Itinerary"
            className="inline-flex items-center gap-1 rounded-full border-2 border-espresso bg-pink/60 px-3 py-1 font-display text-xs font-semibold text-espresso cursor-pointer"
          >
            <Trash size={14} weight="duotone" />
            Hapus
          </button>
        </div>

        <StickerCard tone="butter" className="p-4 space-y-1.5">
          <h2 className="font-display text-xl font-bold text-espresso">
            {activeItinerary.title}
          </h2>
          {activeItinerary.trip_date ? (
            <p className="inline-flex items-center gap-1 text-xs font-bold text-espresso/75">
              <CalendarBlank size={14} weight="duotone" />
              {formatShortDate(activeItinerary.trip_date)}
            </p>
          ) : null}
          {activeItinerary.notes ? (
            <p className="text-xs font-semibold text-espresso/80">
              {activeItinerary.notes}
            </p>
          ) : null}
        </StickerCard>

        {routeStopsWithCoords.length > 0 ? (
          <div className="space-y-2.5">
            <StickerMap
              heightClass="h-56"
              markers={routeStopsWithCoords.map((r) => ({
                id: r.stop.id,
                latitude: r.lat,
                longitude: r.lng,
                number: r.index,
                bgHex: r.stop.is_visited ? '#B8D8BA' : '#FFB5C2',
                label: `${r.index}. ${r.label}`,
              }))}
              routePoints={routeStopsWithCoords.map((r) => ({
                latitude: r.lat,
                longitude: r.lng,
              }))}
              userLocation={userCoords}
            />

            {directionsUrl ? (
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-espresso bg-sage px-4 py-3 font-display text-sm font-bold text-espresso shadow-sticker-dark sticker-press"
              >
                <NavigationArrow size={18} weight="duotone" />
                Buka Rute di Google Maps ({routeStopsWithCoords.length} titik)
              </a>
            ) : null}
          </div>
        ) : null}

        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-espresso">
            Pemberhentian ({activeStops.length})
          </h3>
          <StickerButton
            type="button"
            variant="pink"
            size="sm"
            onClick={() => {
              setFormError(null);
              setAddStopOpen(true);
            }}
          >
            <Plus size={15} weight="duotone" />
            Tambah Stop
          </StickerButton>
        </div>

        {activeStops.length === 0 ? (
          <StickerCard className="p-5 text-center space-y-1.5">
            <p className="text-2xl" aria-hidden="true">🧭</p>
            <p className="font-display text-sm font-bold text-espresso">
              Belum ada titik pemberhentian
            </p>
            <p className="text-xs font-semibold text-espresso/75">
              Ketuk &ldquo;Tambah Stop&rdquo; untuk menyusun urutan tempat dari Wishlist atau lokasi baru.
            </p>
          </StickerCard>
        ) : (
          <div className="space-y-2.5">
            {activeStops.map((stop, idx) => {
              const linked = stop.item_id ? itemMap.get(stop.item_id) : undefined;
              const title =
                stop.custom_title ?? linked?.title ?? stop.place_name ?? 'Pemberhentian';
              const lat = stop.latitude ?? linked?.latitude ?? null;
              const lng = stop.longitude ?? linked?.longitude ?? null;

              const nextStop = activeStops[idx + 1];
              const nextLinked = nextStop?.item_id
                ? itemMap.get(nextStop.item_id)
                : undefined;
              const nextLat = nextStop?.latitude ?? nextLinked?.latitude ?? null;
              const nextLng = nextStop?.longitude ?? nextLinked?.longitude ?? null;

              const legDistance =
                lat !== null && lng !== null && nextLat !== null && nextLng !== null
                  ? formatDistance(
                      haversineDistanceKm(
                        { latitude: lat, longitude: lng },
                        { latitude: nextLat, longitude: nextLng }
                      )
                    )
                  : null;

              return (
                <div key={stop.id} className="space-y-1.5">
                  <StickerCard
                    tone={stop.is_visited ? 'sage' : 'cream'}
                    className="p-3.5 flex items-start gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => void onToggleVisited(stop)}
                      aria-label={stop.is_visited ? 'Tandai belum dikunjungi' : 'Tandai selesai'}
                      className="mt-0.5 shrink-0 cursor-pointer text-espresso"
                    >
                      {stop.is_visited ? (
                        <CheckCircle size={22} weight="fill" />
                      ) : (
                        <Circle size={22} weight="duotone" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StickerBadge tone="butter">#{idx + 1}</StickerBadge>
                        {stop.time_slot ? (
                          <StickerBadge tone="cream-soft">
                            <Clock size={11} weight="duotone" />
                            {stop.time_slot}
                          </StickerBadge>
                        ) : null}
                      </div>
                      <h4
                        className={`font-display text-sm font-bold text-espresso ${
                          stop.is_visited ? 'line-through opacity-70' : ''
                        }`}
                      >
                        {title}
                      </h4>
                      {stop.place_name && stop.place_name !== title ? (
                        <p className="text-[11px] font-bold text-espresso/65 flex items-center gap-1">
                          <MapPin size={12} weight="duotone" />
                          {stop.place_name}
                        </p>
                      ) : null}
                      {stop.notes ? (
                        <p className="text-xs font-semibold text-espresso/75">
                          {stop.notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void onMoveStop(activeItinerary.id, stop.id, 'up')}
                        aria-label="Naikkan urutan"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-espresso bg-cream-soft disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowUp size={13} weight="bold" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === activeStops.length - 1}
                        onClick={() => void onMoveStop(activeItinerary.id, stop.id, 'down')}
                        aria-label="Turunkan urutan"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-espresso bg-cream-soft disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowDown size={13} weight="bold" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteStop(stop.id)}
                        aria-label="Hapus stop"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-espresso bg-pink/50 cursor-pointer"
                      >
                        <Trash size={13} weight="duotone" />
                      </button>
                    </div>
                  </StickerCard>

                  {legDistance ? (
                    <p className="pl-9 text-[11px] font-bold text-espresso/65">
                      ↳ {legDistance} ke pemberhentian berikutnya
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}

        <BottomSheet
          open={addStopOpen}
          onClose={() => setAddStopOpen(false)}
          title="Tambah Pemberhentian"
        >
          <form onSubmit={handleAddStop} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2 rounded-2xl border-2 border-espresso bg-cream-soft p-1">
              <button
                type="button"
                onClick={() => setStopMode('item')}
                className={`rounded-xl py-2 font-display text-xs font-semibold cursor-pointer ${
                  stopMode === 'item'
                    ? 'bg-pink border-2 border-espresso text-espresso'
                    : 'text-espresso/65 border-2 border-transparent'
                }`}
              >
                Dari Wishlist
              </button>
              <button
                type="button"
                onClick={() => setStopMode('custom')}
                className={`rounded-xl py-2 font-display text-xs font-semibold cursor-pointer ${
                  stopMode === 'custom'
                    ? 'bg-butter border-2 border-espresso text-espresso'
                    : 'text-espresso/65 border-2 border-transparent'
                }`}
              >
                Lokasi Custom
              </button>
            </div>

            {formError ? (
              <div className="rounded-2xl border-2 border-espresso bg-pink/40 px-3 py-2 text-xs font-bold flex items-center gap-2">
                <WarningCircle size={15} weight="duotone" />
                {formError}
              </div>
            ) : null}

            {stopMode === 'item' ? (
              <div className="space-y-1">
                <label className="text-xs font-bold text-espresso/80 pl-1">
                  Pilih Item Space
                </label>
                <select
                  value={pickedItemId}
                  onChange={(e) => setPickedItemId(e.target.value)}
                  className="w-full rounded-2xl border-2 border-espresso bg-cream px-4 py-3 text-sm font-semibold text-espresso"
                  required
                >
                  <option value="">-- Pilih item --</option>
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.title} {it.place_name ? `(${it.place_name})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-espresso/80 pl-1">
                    Nama Tempat / Aktivitas
                  </label>
                  <StickerInput
                    type="text"
                    placeholder="Contoh: Sunset di Rooftop"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    required
                  />
                </div>
                <LocationPicker
                  value={stopLocation}
                  onChange={setStopLocation}
                  userCoords={userCoords}
                />
              </>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold text-espresso/80 pl-1">
                Jam Kunjungan (opsional)
              </label>
              <StickerInput
                type="time"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-espresso/80 pl-1">
                Catatan (opsional)
              </label>
              <StickerInput
                type="text"
                placeholder="Misal: pesan kopi aren dulu"
                value={stopNotes}
                onChange={(e) => setStopNotes(e.target.value)}
              />
            </div>

            <StickerButton
              type="submit"
              variant="sage"
              size="lg"
              loading={submitting}
              className="w-full"
            >
              Masukkan ke Rute
            </StickerButton>
          </form>
        </BottomSheet>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold text-espresso">
            Itinerary
          </h1>
          <p className="text-xs font-semibold text-espresso/70">
            Susun rute jalan berurutan &amp; sinkron bareng anggota Space.
          </p>
        </div>
        <StickerButton
          type="button"
          variant="butter"
          size="sm"
          onClick={() => {
            setFormError(null);
            setCreateOpen(true);
          }}
        >
          <Plus size={15} weight="duotone" />
          Buat Baru
        </StickerButton>
      </div>

      {error ? (
        <StickerCard tone="pink" className="p-3.5 text-xs font-bold flex items-center gap-2">
          <WarningCircle size={16} weight="duotone" />
          {error}
        </StickerCard>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-24 rounded-3xl border-2 border-espresso/20 bg-cream animate-pulse"
            />
          ))}
        </div>
      ) : itineraries.length === 0 ? (
        <StickerCard className="p-6 text-center space-y-3">
          <p className="text-3xl" aria-hidden="true">🗺️</p>
          <h2 className="font-display text-lg font-bold text-espresso">
            Belum ada rencana rute
          </h2>
          <p className="text-sm font-semibold text-espresso/75">
            Buat Itinerary pertamamu untuk menyusun urutan tempat makan, ngopi, dan jalan!
          </p>
          <StickerButton
            type="button"
            variant="pink"
            onClick={() => setCreateOpen(true)}
          >
            <Plus size={16} weight="duotone" />
            Buat Itinerary Pertama
          </StickerButton>
        </StickerCard>
      ) : (
        <div className="space-y-3">
          {itineraries.map((itin) => {
            const count = stops.filter((s) => s.itinerary_id === itin.id).length;
            const visited = stops.filter(
              (s) => s.itinerary_id === itin.id && s.is_visited
            ).length;

            return (
              <StickerCard
                key={itin.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedId(itin.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelectedId(itin.id);
                }}
                className="p-4 cursor-pointer sticker-press space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-espresso">
                    {itin.title}
                  </h3>
                  <StickerBadge tone="sage">
                    {visited}/{count} stop
                  </StickerBadge>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-espresso/70">
                  {itin.trip_date ? (
                    <span className="inline-flex items-center gap-1">
                      <CalendarBlank size={13} weight="duotone" />
                      {formatShortDate(itin.trip_date)}
                    </span>
                  ) : (
                    <span>Belum ditentukan tanggal</span>
                  )}
                </div>
              </StickerCard>
            );
          })}
        </div>
      )}

      <BottomSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Itinerary Baru"
      >
        <form onSubmit={handleCreateItinerary} className="space-y-3.5">
          {formError ? (
            <div className="rounded-2xl border-2 border-espresso bg-pink/40 px-3 py-2 text-xs font-bold flex items-center gap-2">
              <WarningCircle size={15} weight="duotone" />
              {formError}
            </div>
          ) : null}

          <div className="space-y-1">
            <label className="text-xs font-bold text-espresso/80 pl-1">
              Judul Rute
            </label>
            <StickerInput
              type="text"
              placeholder="Contoh: Saturday Date Blok M"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              maxLength={120}
              autoFocus
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-espresso/80 pl-1">
              Tanggal (opsional)
            </label>
            <StickerInput
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-espresso/80 pl-1">
              Catatan (opsional)
            </label>
            <textarea
              rows={2}
              placeholder="Misal: kumpul jam 1 siang, bawa kamera..."
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              className="w-full rounded-2xl border-2 border-espresso bg-cream px-4 py-2.5 text-sm font-semibold text-espresso placeholder:text-espresso/45 focus:outline-none focus:ring-2 focus:ring-pink"
            />
          </div>

          <StickerButton
            type="submit"
            variant="sage"
            size="lg"
            loading={submitting}
            className="w-full"
          >
            Simpan Itinerary
          </StickerButton>
        </form>
      </BottomSheet>
    </div>
  );
}

export default ItineraryView;
