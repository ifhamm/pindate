import { useEffect, useState } from 'react';
import {
  CalendarBlank,
  InstagramLogo,
  MapPin,
  Star,
  TiktokLogo,
} from '@phosphor-icons/react';
import { buildThumbnailProxyUrl } from '../../lib/api.ts';
import { CATEGORIES, type ItemReview, type WishlistItem } from '../../types.ts';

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

export function ThumbnailPlaceholder({
  category,
  platform,
  className = '',
}: {
  category: WishlistItem['category'];
  platform: WishlistItem['platform'];
  className?: string;
}) {
  const meta = CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[4];
  return (
    <div
      className={`flex flex-col items-center justify-center gap-1 ${meta.bgClass} ${className}`}
    >
      <span className="text-2xl leading-none" aria-hidden="true">
        {meta.emoji}
      </span>
      {platform === 'instagram' ? (
        <InstagramLogo size={16} weight="duotone" className="text-[#8A6A74]" />
      ) : (
        <TiktokLogo size={16} weight="duotone" className="text-[#8A6A74]" />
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

const STATUS_META = {
  wishlist: {
    label: 'Wishlist',
    classes: 'bg-[#FFF0F5] text-[#C94568]',
  },
  planned: {
    label: 'Rencana',
    classes: 'bg-[#FFF3E0] text-[#B86A14]',
  },
  done: {
    label: 'Selesai',
    classes: 'bg-[#E6F5EC] text-[#2B7A50]',
  },
};

interface ItemCardProps {
  item: WishlistItem;
  reviews?: ItemReview[];
  onSelect: (item: WishlistItem) => void;
}

export function ItemCard({ item, reviews = [], onSelect }: ItemCardProps) {
  const category = CATEGORIES.find((c) => c.id === item.category) ?? CATEGORIES[4];
  const status = STATUS_META[item.status];
  const openUrl = item.canonical_url ?? item.original_url;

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
  const roundedStars =
    averageRating !== null ? Math.round(averageRating) : 0;
  const writtenSnippets = effectiveReviews
    .filter((r) => r.review && r.review.trim())
    .slice(0, 1);

  const metaParts = [
    item.platform === 'instagram' ? 'Instagram' : 'TikTok',
    category.label,
    item.author_name ? `@${item.author_name.replace(/^@/, '')}` : null,
  ].filter(Boolean);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onSelect(item);
      }}
      className="rounded-[22px] border border-[#F3DCE4] bg-white p-3.5 shadow-soft flex items-start gap-3.5 cursor-pointer transition hover:border-[#F26A8D]/40 active:scale-[0.99]"
    >
      <div className="h-[88px] w-[88px] shrink-0 overflow-hidden rounded-2xl bg-[#FFF7FA]">
        <ItemThumbnail
          thumbnailUrl={item.thumbnail_url}
          sourceUrl={openUrl}
          title={item.title}
          category={item.category}
          platform={item.platform}
          className="h-full w-full"
        />
      </div>

      <div className="min-w-0 flex-1 flex flex-col gap-1.5 py-0.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 flex-1 font-display text-[15px] font-semibold leading-snug text-[#3A232B] line-clamp-1">
            {item.title}
          </h3>
          <span
            className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${status.classes}`}
          >
            {status.label}
          </span>
        </div>

        <p className="text-xs text-[#8A6A74] truncate">{metaParts.join(' · ')}</p>

        {item.place_name || (item.status === 'planned' && item.planned_date) ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {item.place_name ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF0F5] px-2 py-0.5 text-[11px] font-medium text-[#B83258] truncate max-w-[170px]">
                <MapPin size={11} weight="fill" className="shrink-0" />
                <span className="truncate">{item.place_name}</span>
              </span>
            ) : null}
            {item.status === 'planned' && item.planned_date ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF3E0] px-2 py-0.5 text-[11px] font-medium text-[#B86A14] whitespace-nowrap">
                <CalendarBlank size={11} weight="duotone" />
                {formatShortDate(item.planned_date)}
              </span>
            ) : null}
          </div>
        ) : null}

        {item.status === 'done' && averageRating !== null ? (
          <div
            className="flex items-center gap-1"
            aria-label={`Rating rata-rata ${averageRating.toFixed(1)} dari 5`}
          >
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  size={14}
                  weight="fill"
                  className={
                    star <= roundedStars ? 'text-[#F6B24C]' : 'text-[#ECD8DF]'
                  }
                />
              ))}
            </div>
            <span className="text-xs font-semibold text-[#3A232B]">
              {averageRating.toFixed(1)}
              {ratedValues.length > 1 ? ` (${ratedValues.length})` : ''}
            </span>
          </div>
        ) : null}

        {item.status === 'done' && writtenSnippets.length > 0 ? (
          <p className="text-xs text-[#7A5C66] line-clamp-1">
            <span className="font-semibold text-[#3A232B]">
              {writtenSnippets[0].name}:
            </span>{' '}
            “{writtenSnippets[0].review}”
          </p>
        ) : null}

        {item.status !== 'done' && item.notes ? (
          <p className="text-xs text-[#7A5C66] line-clamp-1">{item.notes}</p>
        ) : null}
      </div>
    </div>
  );
}
