import { useEffect, useMemo, useState } from 'react';
import {
  ArrowSquareOut,
  ArrowsClockwise,
  Crosshair,
  DiceFive,
  Eye,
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
import { ItemThumbnail } from '../items/ItemCard.tsx';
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

function GachaponDome({ rolling }: { rolling: boolean }) {
  return (
    <div
      className={`mx-auto w-[164px] select-none ${
        rolling ? 'animate-gacha-shake' : ''
      }`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 180 176"
        className="h-auto w-full"
        style={{ filter: 'drop-shadow(0 6px 14px rgba(58, 37, 41, 0.08))' }}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Top Sakura cap */}
        <path
          d="M72 22C72 15.3726 77.3726 10 84 10H96C102.627 10 108 15.3726 108 22V28H72V22Z"
          fill="#E85D7A"
        />
        <rect x="66" y="24" width="48" height="8" rx="4" fill="#D94B69" />

        {/* Glass dome */}
        <rect
          x="26"
          y="30"
          width="128"
          height="92"
          rx="46"
          fill="#FFF8F5"
          stroke="#EFE6E2"
          strokeWidth="2.5"
        />

        {/* Pastel capsules inside dome */}
        <g>
          {/* Capsule 1 - Pink */}
          <circle cx="62" cy="94" r="16" fill="#F9B8C9" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M46 94C46 102.837 53.1634 110 62 110C70.8366 110 78 102.837 78 94H46Z" fill="#FFF0F4" />

          {/* Capsule 2 - Butter */}
          <circle cx="94" cy="98" r="16" fill="#F9DF98" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M78 98C78 106.837 85.1634 114 94 114C102.837 114 110 106.837 110 98H78Z" fill="#FFF9DC" />

          {/* Capsule 3 - Mint */}
          <circle cx="122" cy="90" r="15.5" fill="#B0DEC6" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M106.5 90C106.5 98.5604 113.44 105.5 122 105.5C130.56 105.5 137.5 98.5604 137.5 90H106.5Z" fill="#EAF7F0" />

          {/* Capsule 4 - Sakura */}
          <circle cx="78" cy="70" r="14.5" fill="#E85D7A" fillOpacity="0.72" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M63.5 70C63.5 78.0081 69.9919 84.5 78 84.5C86.0081 84.5 92.5 78.0081 92.5 70H63.5Z" fill="#FFFFFF" fillOpacity="0.88" />

          {/* Capsule 5 - Peach */}
          <circle cx="110" cy="68" r="14" fill="#F7C9B6" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M96 68C96 75.732 102.268 82 110 82C117.732 82 124 75.732 124 68H96Z" fill="#FFF5F0" />
        </g>

        {/* Glass shine */}
        <path
          d="M44 62C46.5 48.5 56.5 41 68 39"
          stroke="#FFFFFF"
          strokeWidth="5"
          strokeLinecap="round"
          strokeOpacity="0.9"
        />
        <circle cx="42" cy="72" r="3" fill="#FFFFFF" fillOpacity="0.9" />

        {/* Collar */}
        <rect x="34" y="114" width="112" height="10" rx="5" fill="#E85D7A" />

        {/* Machine body */}
        <rect
          x="38"
          y="122"
          width="104"
          height="46"
          rx="14"
          fill="#FFFFFF"
          stroke="#EFE6E2"
          strokeWidth="2.5"
        />

        {/* Turn knob */}
        <circle cx="70" cy="145" r="13" fill="#F9F5F2" stroke="#EFE6E2" strokeWidth="2" />
        <rect x="59" y="142" width="22" height="6" rx="3" fill="#E85D7A" />

        {/* Capsule chute */}
        <rect x="102" y="133" width="24" height="24" rx="8" fill="#F7F1EE" stroke="#EFE6E2" strokeWidth="1.5" />
        <rect x="106" y="137" width="16" height="5" rx="2.5" fill="#E8DCDC" />
      </svg>
    </div>
  );
}

interface GachaViewProps {
  items: WishlistItem[];
  userCoords: Coordinates | null;
  geoLoading: boolean;
  geoError: string | null;
  onRequestLocation: () => Promise<Coordinates | null>;
  onSelectItem?: (item: WishlistItem) => void;
  onPlanItem: (item: WishlistItem) => void;
  onAddToItinerary: (item: WishlistItem) => void;
}

export function GachaView({
  items,
  userCoords,
  geoLoading,
  geoError,
  onRequestLocation,
  onSelectItem,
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
          return parsed.filter(
            (x): x is string => typeof x === 'string' && x.trim().length > 0
          );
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
      window.localStorage.setItem(
        CUSTOM_OPTIONS_KEY,
        JSON.stringify(customOptions)
      );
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
        setNotice(
          'Aktifkan lokasi GPS dulu untuk mengacak tempat di radius terdekat ya!'
        );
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
      setNotice('Masukkan minimal 2 pilihan dadakan sebelum memutar gacha!');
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
    winnerItem &&
    userCoords &&
    winnerItem.latitude !== null &&
    winnerItem.longitude !== null
      ? formatDistance(
          haversineDistanceKm(userCoords, {
            latitude: winnerItem.latitude,
            longitude: winnerItem.longitude,
          })
        )
      : null;

  const winnerCategory = winnerItem
    ? CATEGORIES.find((c) => c.id === winnerItem.category) ?? CATEGORIES[4]
    : null;

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Mode gacha"
        className="flex items-center border-b border-[#EFE6E2]"
      >
        {(
          [
            { id: 'wishlist', label: 'Dari Wishlist' },
            { id: 'custom', label: 'Pilihan Cepat' },
          ] as const
        ).map((tab) => {
          const isActive = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setMode(tab.id);
                if (tab.id === 'wishlist') setWinnerCustom(null);
                else setWinnerItem(null);
                setNotice(null);
              }}
              className={`relative flex-1 py-2.5 text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
                isActive
                  ? 'text-[#2D1F22] font-semibold'
                  : 'text-[#8F7B7F] font-medium hover:text-[#2D1F22]'
              }`}
            >
              {tab.label}
              {isActive ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-4 -bottom-px h-[2px] rounded-full bg-[#E85D7A]"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      {mode === 'wishlist' ? (
        <div className="space-y-2.5">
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

          <div className="flex flex-wrap items-center gap-1.5">
            {RADIUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => void handleSelectRadius(opt.value)}
                className={`rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer inline-flex items-center gap-1 transition-colors ${
                  radiusKm === opt.value
                    ? 'bg-[#FFF0F4] text-[#C8405D] ring-1 ring-[#E85D7A]/35 font-semibold'
                    : 'bg-white border border-[#EFE6E2] text-[#6E5B5F] hover:border-[#E85D7A]/40'
                }`}
              >
                {opt.value > 0 ? <Crosshair size={12} weight="duotone" /> : null}
                {opt.label}
              </button>
            ))}
          </div>

          {geoLoading ? (
            <p className="text-xs font-medium text-[#7E686C]">
              Sedang mengambil lokasi GPS kamu...
            </p>
          ) : null}

          {geoError && radiusKm > 0 ? (
            <StickerCard
              tone="butter"
              className="px-4 py-3 text-xs font-medium text-[#C47318] flex items-start gap-2"
            >
              <WarningCircle size={15} weight="duotone" className="shrink-0 mt-0.5" />
              <span>{geoError}</span>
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
                className="inline-flex items-center gap-1 rounded-full bg-[#FFF0F4] px-3 py-1 text-xs font-semibold text-[#C8405D]"
              >
                {opt}
                <button
                  type="button"
                  onClick={() =>
                    setCustomOptions((prev) => prev.filter((item) => item !== opt))
                  }
                  aria-label={`Hapus ${opt}`}
                  className="cursor-pointer hover:text-[#2D1F22]"
                >
                  <X size={12} weight="bold" />
                </button>
              </span>
            ))}
          </div>
        </StickerCard>
      )}

      <StickerCard className="p-5 text-center space-y-4">
        <div className="flex justify-center">
          <StickerBadge tone="pink">
            <Sparkle size={12} weight="fill" />
            {mode === 'wishlist'
              ? `${wishlistCandidates.length} kapsul siap diundi`
              : `${customOptions.length} pilihan siap diundi`}
          </StickerBadge>
        </div>

        <GachaponDome rolling={rolling} />

        <StickerButton
          type="button"
          variant="tactile"
          size="lg"
          loading={rolling}
          onClick={handlePullGacha}
          className="w-full rounded-xl py-3 text-sm font-semibold"
        >
          <DiceFive size={19} weight="duotone" />
          {rolling ? 'Mengocok Kapsul...' : 'Putar Gacha!'}
        </StickerButton>

        {notice ? (
          <div className="rounded-xl bg-[#FFF5E6] px-4 py-3 text-xs font-medium text-[#C47318]">
            {notice}
          </div>
        ) : null}
      </StickerCard>

      {mode === 'wishlist' && winnerItem ? (
        <div className="pt-2 space-y-4">
          <div
            className={`relative mx-auto max-w-[272px] rounded-[14px] border border-[#EFE6E2] bg-white p-2.5 pb-4 shadow-paper transition-all duration-200 ${
              rolling ? 'opacity-80 scale-[0.97] rotate-0' : 'opacity-100 -rotate-1'
            }`}
          >
            <span
              aria-hidden="true"
              style={{ backgroundColor: 'rgba(248, 178, 198, 0.55)' }}
              className="pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 z-10 h-3.5 w-12 rounded-[2px] rotate-2"
            />

            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[9px] bg-[#F9F5F2] ring-1 ring-[#2D1F22]/5">
              <ItemThumbnail
                thumbnailUrl={winnerItem.thumbnail_url}
                sourceUrl={winnerItem.canonical_url ?? winnerItem.original_url}
                title={winnerItem.title}
                category={winnerItem.category}
                platform={winnerItem.platform}
                loading="eager"
                className="h-full w-full"
              />
              <span
                style={{
                  color: '#D94B69',
                  backgroundColor: 'rgba(255, 240, 244, 0.92)',
                }}
                className={`ink-stamp pointer-events-none absolute bottom-1.5 right-1.5 rounded-[4px] px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] leading-none ${
                  rolling ? '' : 'animate-stamp-down'
                }`}
              >
                {rolling ? 'Mengocok' : 'Pilihan Takdir'}
              </span>
            </div>

            <div className="pt-3 px-0.5 text-center space-y-1">
              <h2 className="text-[15px] font-semibold leading-snug tracking-[-0.01em] text-[#2D1F22]">
                {winnerItem.title}
              </h2>
              <p className="text-[11.5px] font-medium text-[#7E686C]">
                {winnerCategory?.label ?? 'Lainnya'}
                {winnerDistance ? ` · ${winnerDistance} dari kamu` : ''}
              </p>
            </div>
          </div>

          {!rolling ? (
            <div className="space-y-2 max-w-[300px] mx-auto">
              <div className="grid grid-cols-2 gap-2">
                <StickerButton
                  type="button"
                  variant="pink"
                  size="md"
                  onClick={() =>
                    onSelectItem
                      ? onSelectItem(winnerItem)
                      : onPlanItem(winnerItem)
                  }
                >
                  <Eye size={15} weight="duotone" />
                  Lihat Detail
                </StickerButton>
                <StickerButton
                  type="button"
                  variant="cream"
                  size="md"
                  onClick={handlePullGacha}
                >
                  <ArrowsClockwise size={15} weight="bold" />
                  Putar Lagi
                </StickerButton>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <StickerButton
                  type="button"
                  variant="sage"
                  size="sm"
                  onClick={() => onAddToItinerary(winnerItem)}
                >
                  <Path size={14} weight="duotone" />
                  + Itinerary
                </StickerButton>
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
                  className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full border border-[#EFE6E2] bg-white px-3 py-1.5 text-xs font-semibold text-[#2D1F22] hover:bg-[#F9F5F2] transition-colors"
                >
                  Buka Link
                  <ArrowSquareOut size={13} weight="duotone" className="text-[#7E686C]" />
                </a>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {mode === 'custom' && winnerCustom ? (
        <StickerCard className="p-5 space-y-3 text-center">
          <div className="flex justify-center">
            <StickerBadge tone="sage">
              <Sparkle size={12} weight="fill" />
              {rolling ? 'Mengundi...' : 'Takdir Memilih'}
            </StickerBadge>
          </div>
          <h2 className="text-2xl font-bold tracking-[-0.025em] text-[#2D1F22]">
            {winnerCustom}
          </h2>
          {!rolling ? (
            <StickerButton
              type="button"
              variant="cream"
              size="sm"
              onClick={handlePullGacha}
            >
              <ArrowsClockwise size={14} weight="bold" />
              Putar Lagi
            </StickerButton>
          ) : null}
        </StickerCard>
      ) : null}
    </div>
  );
}

export default GachaView;
