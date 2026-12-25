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
      <div className="grid grid-cols-2 gap-1 rounded-full bg-[#FDEBF1] p-1">
        <button
          type="button"
          onClick={() => {
            setMode('wishlist');
            setWinnerCustom(null);
            setNotice(null);
          }}
          className={`rounded-full py-2 text-xs whitespace-nowrap cursor-pointer transition-all ${
            mode === 'wishlist'
              ? 'bg-white text-[#3A232B] font-semibold shadow-soft-sm'
              : 'text-[#8A6A74] font-medium hover:text-[#3A232B]'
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
          className={`rounded-full py-2 text-xs whitespace-nowrap cursor-pointer transition-all ${
            mode === 'custom'
              ? 'bg-white text-[#3A232B] font-semibold shadow-soft-sm'
              : 'text-[#8A6A74] font-medium hover:text-[#3A232B]'
          }`}
        >
          Pilihan Cepat
        </button>
      </div>

      {mode === 'wishlist' ? (
        <div className="space-y-2.5">
          <div className="-mx-4 px-4 overflow-x-auto no-scrollbar pb-0.5">
            <div className="flex gap-2 w-max">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`rounded-full px-3.5 py-1.5 text-xs cursor-pointer whitespace-nowrap transition-colors ${
                  categoryFilter === 'all'
                    ? 'bg-[#3A232B] text-white font-semibold'
                    : 'bg-white border border-[#F3DCE4] text-[#6E505A] font-medium hover:border-[#F26A8D]/40'
                }`}
              >
                Semua
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs cursor-pointer whitespace-nowrap transition-colors ${
                    categoryFilter === cat.id
                      ? 'bg-[#3A232B] text-white font-semibold'
                      : 'bg-white border border-[#F3DCE4] text-[#6E505A] font-medium hover:border-[#F26A8D]/40'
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
                className={`rounded-full px-3 py-1 text-[11px] whitespace-nowrap cursor-pointer inline-flex items-center gap-1 transition-colors ${
                  radiusKm === opt.value
                    ? 'bg-[#FFE2EB] text-[#B83258] ring-1 ring-[#F26A8D]/40 font-semibold'
                    : 'bg-white border border-[#F3DCE4] text-[#6E505A] font-medium hover:border-[#F26A8D]/40'
                }`}
              >
                {opt.value > 0 ? <Crosshair size={12} weight="duotone" /> : null}
                {opt.label}
              </button>
            ))}
          </div>

          {geoLoading ? (
            <p className="text-xs font-medium text-[#8A6A74]">
              Sedang mengambil lokasi GPS kamu...
            </p>
          ) : null}

          {geoError && radiusKm > 0 ? (
            <StickerCard tone="butter" className="px-4 py-3 text-xs font-medium text-[#B86A14] flex items-start gap-2">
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
              variant="pink"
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
                className="inline-flex items-center gap-1 rounded-full bg-[#FFE2EB] px-3 py-1 text-xs font-semibold text-[#B83258]"
              >
                {opt}
                <button
                  type="button"
                  onClick={() =>
                    setCustomOptions((prev) => prev.filter((item) => item !== opt))
                  }
                  aria-label={`Hapus ${opt}`}
                  className="cursor-pointer hover:text-[#3A232B]"
                >
                  <X size={12} weight="bold" />
                </button>
              </span>
            ))}
          </div>
        </StickerCard>
      )}

      {/* Mesin Kapsul Gacha Sakura Plush */}
      <StickerCard className="p-5 text-center space-y-4">
        <div className="flex justify-center">
          <StickerBadge tone="pink">
            <Sparkle size={13} weight="fill" />
            {mode === 'wishlist'
              ? `${wishlistCandidates.length} kapsul siap diundi`
              : `${customOptions.length} pilihan siap diundi`}
          </StickerBadge>
        </div>

        <div
          className={`relative mx-auto flex h-36 w-52 items-center justify-center overflow-hidden rounded-[2.25rem] border border-[#F3DCE4] bg-[#FFF7FA] transition-transform duration-150 ${
            rolling ? 'animate-bounce' : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-center gap-2.5 p-4">
            {[
              { bg: 'bg-[#FFE2EB]', emoji: '🍜' },
              { bg: 'bg-[#FFF3E0]', emoji: '☕' },
              { bg: 'bg-[#E6F5EC]', emoji: '🎬' },
              { bg: 'bg-[#EFE8FA]', emoji: '🛍️' },
              { bg: 'bg-[#FFF0F5]', emoji: '✨' },
              { bg: 'bg-[#FCE8EF]', emoji: '💖' },
            ].map((cap, idx) => (
              <span
                key={idx}
                className={`flex h-11 w-11 items-center justify-center rounded-full ring-2 ring-white shadow-soft-sm text-lg transition-transform ${cap.bg} ${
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
          variant="plush"
          size="lg"
          loading={rolling}
          onClick={handlePullGacha}
          className="w-full rounded-2xl py-3.5"
        >
          <DiceFive size={21} weight="duotone" />
          {rolling ? 'Mengocok Kapsul...' : 'Tarik Gacha!'}
        </StickerButton>

        {notice ? (
          <div className="rounded-2xl bg-[#FFF3E0] px-4 py-3 text-xs font-medium text-[#B86A14]">
            {notice}
          </div>
        ) : null}
      </StickerCard>

      {mode === 'wishlist' && winnerItem ? (
        <StickerCard
          className={`border-[#F26A8D]/40 p-5 space-y-3 text-center transition-all ${
            rolling ? 'opacity-80 scale-[0.98]' : 'opacity-100 scale-100'
          }`}
        >
          <StickerBadge tone="pink">
            <Sparkle size={13} weight="fill" />
            {rolling ? 'Kapsul keluar...' : 'Kamu Dapat Ini!'}
          </StickerBadge>

          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-[#3A232B] leading-snug">
              {winnerItem.title}
            </h2>
            <p className="text-xs font-medium text-[#8A6A74]">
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
                  variant="pink"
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
                className="w-full inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-[#F3DCE4] bg-[#FFF7FA] px-3 py-2.5 font-display text-xs font-medium text-[#3A232B] hover:bg-[#FFE2EB] hover:text-[#B83258] transition-colors"
              >
                Buka Lokasi / Link
                <ArrowSquareOut size={14} weight="duotone" />
              </a>
            </div>
          ) : null}
        </StickerCard>
      ) : null}

      {mode === 'custom' && winnerCustom ? (
        <StickerCard className="border-[#F26A8D]/40 p-5 space-y-2 text-center">
          <StickerBadge tone="sage">
            <Sparkle size={13} weight="fill" />
            {rolling ? 'Mengundi...' : 'Takdir Memilih:'}
          </StickerBadge>
          <h2 className="font-display text-2xl font-semibold text-[#3A232B]">
            {winnerCustom}
          </h2>
        </StickerCard>
      ) : null}
    </div>
  );
}

export default GachaView;
