import { useEffect, useState, type CSSProperties } from 'react';
import {
  CalendarBlank,
  Coffee,
  FilmSlate,
  ForkKnife,
  Gift,
  InstagramLogo,
  MapPin,
  Sparkle,
  Star,
  TiktokLogo,
} from '@phosphor-icons/react';
import { buildThumbnailProxyUrl } from '../../lib/api.ts';
import {
  CATEGORIES,
  type ItemCategory,
  type ItemReview,
  type ItemStatus,
  type WishlistItem,
} from '../../types.ts';

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const STATUS_STAMP_META: Record<
  ItemStatus,
  { label: string; color: string; bg: string }
> = {
  wishlist: {
    label: 'Wishlist',
    color: '#D94B69',
    bg: 'rgba(255, 240, 244, 0.92)',
  },
  planned: {
    label: 'Rencana',
    color: '#C47318',
    bg: 'rgba(255, 245, 230, 0.92)',
  },
  done: {
    label: 'Selesai',
    color: '#2F7D57',
    bg: 'rgba(234, 247, 240, 0.92)',
  },
};

const PLACEHOLDER_STYLE: Record<
  ItemCategory,
  { bg: string; iconColor: string }
> = {
  kuliner: { bg: 'bg-[#FDF3E7]', iconColor: 'text-[#C47318]' },
  date: { bg: 'bg-[#FFF0F4]', iconColor: 'text-[#D94B69]' },
  nonton: { bg: 'bg-[#F2EEFA]', iconColor: 'text-[#6E56A5]' },
  kado: { bg: 'bg-[#FBEFF3]', iconColor: 'text-[#C8405D]' },
  lainnya: { bg: 'bg-[#F9F5F2]', iconColor: 'text-[#7E686C]' },
};

function CategoryPlaceholderIcon({
  category,
  className = '',
}: {
  category: ItemCategory;
  className?: string;
}) {
  switch (category) {
    case 'kuliner':
      return <ForkKnife size={24} weight="duotone" className={className} />;
    case 'date':
      return <Coffee size={24} weight="duotone" className={className} />;
    case 'nonton':
      return <FilmSlate size={24} weight="duotone" className={className} />;
    case 'kado':
      return <Gift size={24} weight="duotone" className={className} />;
    default:
      return <Sparkle size={24} weight="duotone" className={className} />;
  }
}

export function ThumbnailPlaceholder({
  category,
  platform,
  className = '',
}: {
  category: WishlistItem['category'];
  platform: WishlistItem['platform'];
  className?: string;
}) {
  const style = PLACEHOLDER_STYLE[category] ?? PLACEHOLDER_STYLE.lainnya;
  return (
    <div
      className={`flex flex-col items-center justify-center gap-1.5 ${style.bg} ${className}`}
    >
      <CategoryPlaceholderIcon category={category} className={style.iconColor} />
      {platform === 'instagram' ? (
        <InstagramLogo size={14} weight="duotone" className="text-[#7E686C]" />
      ) : (
        <TiktokLogo size={14} weight="duotone" className="text-[#7E686C]" />
      )}
    </div>
  );
}

interface ItemThumbnailProps {
  thumbnailUrl: string | null;
  sourceUrl: string;
  title: string;
  category: WishlistItem['category'];
  platform: WishlistItem['platform'];
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function ItemThumbnail({
  thumbnailUrl,
  sourceUrl,
  title,
  category,
  platform,
  className = '',
  loading = 'lazy',
}: ItemThumbnailProps) {
  const proxyUrl = buildThumbnailProxyUrl(sourceUrl);

  const getInitialStage = (): 'direct' | 'proxy' | 'failed' => {
    if (thumbnailUrl) return 'direct';
    if (proxyUrl) return 'proxy';
    return 'failed';
  };

  const [stage, setStage] = useState<'direct' | 'proxy' | 'failed'>(
    getInitialStage
  );

  useEffect(() => {
    setStage(getInitialStage());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thumbnailUrl, proxyUrl]);

  const activeSrc =
    stage === 'direct' ? thumbnailUrl : stage === 'proxy' ? proxyUrl : null;

  if (!activeSrc || stage === 'failed') {
    return (
      <ThumbnailPlaceholder
        category={category}
        platform={platform}
        className={className}
      />
    );
  }

  return (
    <img
      src={activeSrc}
      alt={title}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => {
        if (stage === 'direct' && proxyUrl) {
          setStage('proxy');
        } else {
          setStage('failed');
        }
      }}
      className={`object-cover ${className}`}
    />
  );
}

const POLAROID_TILTS = [-1.2, 0.9, -0.7, 1.1] as const;
const WASHI_TAPE_TINTS = [
  'rgba(248, 178, 198, 0.52)',
  'rgba(249, 223, 152, 0.55)',
  'rgba(176, 222, 198, 0.52)',
] as const;

interface ItemCardProps {
  item: WishlistItem;
  index?: number;
  reviews?: ItemReview[];
  onSelect: (item: WishlistItem) => void;
}

export function ItemCard({
  item,
  index = 0,
  reviews = [],
  onSelect,
}: ItemCardProps) {
  const category = CATEGORIES.find((c) => c.id === item.category) ?? CATEGORIES[4];
  const stamp = STATUS_STAMP_META[item.status];
  const openUrl = item.canonical_url ?? item.original_url;
  const tilt = POLAROID_TILTS[index % POLAROID_TILTS.length];
  const tapeColor = WASHI_TAPE_TINTS[index % WASHI_TAPE_TINTS.length];
  const tapeRotateClass = index % 2 === 0 ? '-rotate-2' : 'rotate-2';

  const effectiveReviews: Array<{
    id: string;
    name: string;
    rating: number | null;
    review: string | null;
  }> =
    reviews.length > 0
      ? reviews.map((r) => ({
          id: r.id,
          name: r.profile?.display_name?.trim() || 'Anggota',
          rating: r.rating,
          review: r.review,
        }))
      : item.rating !== null || (item.review && item.review.trim())
        ? [
            {
              id: `legacy-${item.id}`,
              name: 'Ulasan',
              rating: item.rating,
              review: item.review,
            },
          ]
        : [];

  const ratedValues = effectiveReviews
    .map((r) => r.rating)
    .filter((v): v is number => typeof v === 'number');
  const averageRating =
    ratedValues.length > 0
      ? ratedValues.reduce((sum, v) => sum + v, 0) / ratedValues.length
      : null;
  const writtenSnippet =
    effectiveReviews.find((r) => r.review && r.review.trim())?.review?.trim() ??
    null;

  const platformLabel = item.platform === 'instagram' ? 'Instagram' : 'TikTok';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item);
        }
      }}
      style={{ '--polaroid-tilt': `${tilt}deg` } as CSSProperties}
      className="polaroid-card relative flex flex-col rounded-[14px] border border-[#EFE6E2] bg-white p-2 pb-3 shadow-paper cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D7A]/40"
    >
      <span
        aria-hidden="true"
        style={{ backgroundColor: tapeColor }}
        className={`pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 z-10 h-3.5 w-11 rounded-[2px] ${tapeRotateClass}`}
      />

      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[9px] bg-[#F9F5F2] ring-1 ring-[#2D1F22]/5">
        <ItemThumbnail
          thumbnailUrl={item.thumbnail_url}
          sourceUrl={openUrl}
          title={item.title}
          category={item.category}
          platform={item.platform}
          className="h-full w-full"
        />

        <span
          style={{ color: stamp.color, backgroundColor: stamp.bg }}
          className="ink-stamp pointer-events-none absolute bottom-1.5 right-1.5 rounded-[4px] px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] leading-none"
        >
          {stamp.label}
        </span>
      </div>

      <div className="pt-2.5 px-0.5 flex flex-1 flex-col">
        <h3 className="line-clamp-2 text-[13.5px] font-semibold leading-[1.35] tracking-[-0.01em] text-[#2D1F22]">
          {item.title}
        </h3>

        <p className="mt-1 truncate text-[11px] font-medium text-[#7E686C]">
          {platformLabel} · {category.label}
        </p>

        {item.status === 'done' && (averageRating !== null || writtenSnippet) ? (
          <div className="mt-1.5 flex items-center gap-1 min-w-0">
            {averageRating !== null ? (
              <span className="inline-flex items-center gap-0.5 shrink-0 tabular-nums text-[11px] font-semibold text-[#2D1F22]">
                <Star size={12} weight="fill" className="text-[#F2AE30]" />
                {averageRating.toFixed(1)}
              </span>
            ) : null}
            {writtenSnippet ? (
              <span className="truncate text-[11px] text-[#7E686C]">
                {averageRating !== null ? '· ' : ''}“{writtenSnippet}”
              </span>
            ) : null}
          </div>
        ) : item.status === 'planned' && item.planned_date ? (
          <p className="mt-1.5 flex items-center gap-1 truncate text-[11px] font-medium text-[#C47318]">
            <CalendarBlank size={11} weight="duotone" className="shrink-0" />
            <span className="truncate">{formatShortDate(item.planned_date)}</span>
          </p>
        ) : item.place_name ? (
          <p className="mt-1.5 flex items-center gap-1 truncate text-[11px] font-medium text-[#7E686C]">
            <MapPin size={11} weight="fill" className="shrink-0 text-[#E85D7A]" />
            <span className="truncate">{item.place_name}</span>
          </p>
        ) : item.notes ? (
          <p className="mt-1.5 line-clamp-1 text-[11px] text-[#7E686C]">
            {item.notes}
          </p>
        ) : null}
      </div>
    </div>
  );
}
