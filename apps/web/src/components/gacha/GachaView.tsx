import { useEffect, useMemo, useState } from 'react';
import {
  ArrowSquareOut,
  CalendarBlank,
  Crosshair,
  DiceFive,
  Path,
  Plus,
  Sparkle,
  WarningCircle,
  X,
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
  StickerInput,
} from '../ui/StickerPrimitives.tsx';

const CUSTOM_OPTIONS_KEY = 'pindate:gacha_custom_options';
const RADIUS_OPTIONS = [
  { value: 0, label: 'Semua Jarak' },
  { value: 3, label: '≤ 3 km' },
  { value: 5, label: '≤ 5 km' },
  { value: 10, label: '≤ 10 km' },
] as const;

interface GachaViewProps {
  items: WishlistItem[];
  userCoords: Coordinates | null;
  geoLoading: boolean;
  geoError: string | null;
  onRequestLocation: () => Promise<Coordinates | null>;
  onPlanItem: (item: WishlistItem) => void;
  onAddToItinerary: (item: WishlistItem) => void;
}

export function GachaView({
  items,
  userCoords,
  geoLoading,
  geoError,
  onRequestLocation,
  onPlanItem,
  onAddToItinerary,
}: GachaViewProps) {
  const [mode, setMode] = useState<'wishlist' | 'custom'>('wishlist');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');
  const [radiusKm, setRadiusKm] = useState<number>(0);

  const [customOptions, setCustomOptions] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(CUSTOM_OPTIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
        }
      }
    } catch {
      // Abaikan bila localStorage tidak tersedia.
    }
    return ['Ramen', 'Sushi', 'Nasi Goreng'];
  });
  const [optionInput, setOptionInput] = useState('');

  const [rolling, setRolling] = useState(false);
  const [winnerItem, setWinnerItem] = useState<WishlistItem | null>(null);
  const [winnerCustom, setWinnerCustom] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_OPTIONS_KEY, JSON.stringify(customOptions));
    } catch {
      // Abaikan bila localStorage dibatasi.
    }
  }, [customOptions]);

  const wishlistCandidates = useMemo(() => {
    return items.filter((item) => {
      if (item.status !== 'wishlist') return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (radiusKm > 0) {
        if (!userCoords || item.latitude === null || item.longitude === null) return false;
        const dist = haversineDistanceKm(userCoords, {
          latitude: item.latitude,
          longitude: item.longitude,
        });
        if (dist > radiusKm) return false;
      }
      return true;
    });
  }, [categoryFilter, items, radiusKm, userCoords]);

  async function handleSelectRadius(nextKm: number) {
    setRadiusKm(nextKm);
    setNotice(null);
    if (nextKm > 0 && !userCoords) {
      await onRequestLocation();
    }
  }

  function handleAddCustomOption() {
    const parts = optionInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    setCustomOptions((prev) => {
      const next = [...prev];
      for (const part of parts) {
        if (!next.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
          next.push(part);
        }
      }
      return next;
    });
    setOptionInput('');
    setNotice(null);
  }

  function handlePullGacha() {
    setNotice(null);
    setWinnerItem(null);
    setWinnerCustom(null);

    if (mode === 'wishlist') {
      if (radiusKm > 0 && !userCoords) {
        setNotice('Aktifkan lokasi GPS dulu untuk mengacak tempat di radius terdekat ya!');
        return;
      }
      if (wishlistCandidates.length === 0) {
        setNotice(
          radiusKm > 0
            ? 'Belum ada item wishlist berkoordinat di dalam radius ini. Coba perluas jarak atau pilih "Semua Jarak".'
            : 'Belum ada item wishlist untuk kategori ini. Tambahkan link dulu ya!'
        );
        return;
      }

      setRolling(true);
      let ticks = 0;
      const timer = window.setInterval(() => {
        const idx = Math.floor(Math.random() * wishlistCandidates.length);
        setWinnerItem(wishlistCandidates[idx]);
        ticks += 1;
        if (ticks >= 10) {
          window.clearInterval(timer);
          const finalIdx = Math.floor(Math.random() * wishlistCandidates.length);
          setWinnerItem(wishlistCandidates[finalIdx]);
          setRolling(false);
        }
      }, 90);
      return;
    }

    if (customOptions.length < 2) {
      setNotice('Masukkan minimal 2 pilihan dadakan sebelum menarik gacha!');
      return;
    }

    setRolling(true);
    let ticks = 0;
    const timer = window.setInterval(() => {
      const idx = Math.floor(Math.random() * customOptions.length);
      setWinnerCustom(customOptions[idx]);
      ticks += 1;
      if (ticks >= 10) {
        window.clearInterval(timer);
        const finalIdx = Math.floor(Math.random() * customOptions.length);
        setWinnerCustom(customOptions[finalIdx]);
        setRolling(false);
      }
    }, 90);
  }

  const winnerDistance =
    winnerItem && userCoords && winnerItem.latitude !== null && winnerItem.longitude !== null
      ? formatDistance(
          haversineDistanceKm(userCoords, {
            latitude: winnerItem.latitude,
            longitude: winnerItem.longitude,
          })
        )
      : null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-2xl border-2 border-espresso bg-cream p-1 shadow-sticker">
        <button
          type="button"
          onClick={() => {
            setMode('wishlist');
            setWinnerCustom(null);
            setNotice(null);
          }}
          className={`rounded-xl py-2 font-display text-xs font-semibold cursor-pointer ${
            mode === 'wishlist'
              ? 'bg-pink border-2 border-espresso text-espresso'
              : 'border-2 border-transparent text-espresso/65'
          }`}
        >
          Dari Wishlist
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('custom');
            setWinnerItem(null);
            setNotice(null);
          }}
          className={`rounded-xl py-2 font-display text-xs font-semibold cursor-pointer ${
            mode === 'custom'
              ? 'bg-butter border-2 border-espresso text-espresso'
              : 'border-2 border-transparent text-espresso/65'
          }`}
        >
          Pilihan Cepat
        </button>
      </div>

      {mode === 'wishlist' ? (
        <div className="space-y-2.5">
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

          <div className="flex flex-wrap items-center gap-1.5">
            {RADIUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => void handleSelectRadius(opt.value)}
                className={`rounded-full border-2 border-espresso px-2.5 py-1 font-display text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 ${
                  radiusKm === opt.value
                    ? 'bg-sage shadow-sticker-dark'
                    : 'bg-cream text-espresso/80'
                }`}
              >
                {opt.value > 0 ? <Crosshair size={12} weight="duotone" /> : null}
                {opt.label}
              </button>
            ))}
          </div>

          {geoLoading ? (
            <p className="text-[11px] font-bold text-espresso/70">
              Sedang mengambil lokasi GPS kamu...
            </p>
          ) : null}

          {geoError && radiusKm > 0 ? (
            <StickerCard tone="butter" className="px-3.5 py-2.5 text-xs font-bold flex items-start gap-2">
              <WarningCircle size={15} weight="duotone" className="shrink-0 mt-0.5" />
              {geoError}
            </StickerCard>
          ) : null}
        </div>
      ) : (
        <StickerCard className="p-4 space-y-3">
          <div className="flex gap-2">
            <StickerInput
              type="text"
              placeholder="Ketik opsi (bisa dipisah koma)"
              value={optionInput}
              onChange={(e) => setOptionInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomOption();
                }
              }}
            />
            <StickerButton
              type="button"
              variant="sage"
              size="md"
              onClick={handleAddCustomOption}
              aria-label="Tambah opsi"
              className="shrink-0"
            >
              <Plus size={18} weight="bold" />
            </StickerButton>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {customOptions.map((opt) => (
              <span
                key={opt}
                className="inline-flex items-center gap-1 rounded-full border-2 border-espresso bg-butter/70 px-3 py-1 font-display text-xs font-semibold text-espresso"
              >
                {opt}
                <button
                  type="button"
                  onClick={() =>
                    setCustomOptions((prev) => prev.filter((item) => item !== opt))
                  }
                  aria-label={`Hapus ${opt}`}
                  className="cursor-pointer"
                >
                  <X size={12} weight="bold" />
                </button>
              </span>
            ))}
          </div>
        </StickerCard>
      )}

      {/* Mesin Kapsul Gacha Soft Sticker */}
      <StickerCard tone="cream" className="p-5 text-center space-y-4">
        <div className="flex justify-center">
          <StickerBadge tone="butter">
            <Sparkle size={13} weight="duotone" />
            {mode === 'wishlist'
              ? `${wishlistCandidates.length} kapsul siap diundi`
              : `${customOptions.length} pilihan siap diundi`}
          </StickerBadge>
        </div>

        <div
          className={`relative mx-auto flex h-36 w-48 items-center justify-center overflow-hidden rounded-[2.5rem] border-[3px] border-espresso bg-cream-soft shadow-sticker-dark transition-transform duration-150 ${
            rolling ? 'animate-bounce' : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-center gap-2 p-4">
            {[
              { bg: 'bg-pink', emoji: '🍜' },
              { bg: 'bg-butter', emoji: '☕' },
              { bg: 'bg-sage', emoji: '🎬' },
              { bg: 'bg-sand', emoji: '🛍️' },
              { bg: 'bg-pink', emoji: '✨' },
              { bg: 'bg-butter', emoji: '💖' },
            ].map((cap, idx) => (
              <span
                key={idx}
                className={`flex h-11 w-11 items-center justify-center rounded-full border-2 border-espresso text-lg shadow-sticker ${cap.bg} ${
                  rolling ? 'rotate-12 scale-95' : ''
                }`}
              >
                {cap.emoji}
              </span>
            ))}
          </div>
        </div>

        <StickerButton
          type="button"
          variant="pink"
          size="lg"
          loading={rolling}
          onClick={handlePullGacha}
          className="w-full"
        >
          <DiceFive size={22} weight="duotone" />
          {rolling ? 'Mengocok Kapsul...' : 'Tarik Gacha!'}
        </StickerButton>

        {notice ? (
          <div className="rounded-2xl border-2 border-espresso bg-butter/60 px-3.5 py-2.5 text-xs font-bold text-espresso">
            {notice}
          </div>
        ) : null}
      </StickerCard>

      {mode === 'wishlist' && winnerItem ? (
        <StickerCard
          tone="butter"
          darkShadow
          className={`p-5 space-y-3 text-center transition-all ${
            rolling ? 'opacity-80 scale-[0.98]' : 'opacity-100 scale-100'
          }`}
        >
          <StickerBadge tone="pink">
            <Sparkle size={13} weight="duotone" />
            {rolling ? 'Kapsul keluar...' : 'Kamu Dapat Ini!'}
          </StickerBadge>

          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-espresso leading-snug">
              {winnerItem.title}
            </h2>
            <p className="text-xs font-bold text-espresso/75">
              {(CATEGORIES.find((c) => c.id === winnerItem.category) ?? CATEGORIES[4]).emoji}{' '}
              {(CATEGORIES.find((c) => c.id === winnerItem.category) ?? CATEGORIES[4]).label}
              {winnerDistance ? ` · ${winnerDistance} dari kamu` : ''}
            </p>
          </div>

          {!rolling ? (
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-2 gap-2">
                <StickerButton
                  type="button"
                  variant="sage"
                  size="sm"
                  onClick={() => onAddToItinerary(winnerItem)}
                >
                  <Path size={15} weight="duotone" />
                  + Itinerary
                </StickerButton>
                <StickerButton
                  type="button"
                  variant="cream"
                  size="sm"
                  onClick={() => onPlanItem(winnerItem)}
                >
                  <CalendarBlank size={15} weight="duotone" />
                  Jadwalkan
                </StickerButton>
              </div>
              <a
                href={
                  winnerItem.google_maps_url ??
                  (winnerItem.latitude !== null && winnerItem.longitude !== null
                    ? buildGoogleMapsPlaceUrl(
                        {
                          latitude: winnerItem.latitude,
                          longitude: winnerItem.longitude,
                        },
                        winnerItem.place_name ?? winnerItem.title
                      )
                    : winnerItem.canonical_url ?? winnerItem.original_url)
                }
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-espresso bg-pink px-3 py-2 font-display text-xs font-semibold text-espresso shadow-sticker-dark sticker-press"
              >
                Buka Lokasi / Link
                <ArrowSquareOut size={14} weight="duotone" />
              </a>
            </div>
          ) : null}
        </StickerCard>
      ) : null}

      {mode === 'custom' && winnerCustom ? (
        <StickerCard
          tone="butter"
          darkShadow
          className="p-5 space-y-2 text-center"
        >
          <StickerBadge tone="sage">
            <Sparkle size={13} weight="duotone" />
            {rolling ? 'Mengundi...' : 'Takdir Memilih:'}
          </StickerBadge>
          <h2 className="font-display text-2xl font-bold text-espresso">
            {winnerCustom}
          </h2>
        </StickerCard>
      ) : null}
    </div>
  );
}

export default GachaView;
