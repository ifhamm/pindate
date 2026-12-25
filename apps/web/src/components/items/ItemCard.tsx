import { useEffect, useState } from 'react';
import {
  ArrowSquareOut,
  CalendarBlank,
  InstagramLogo,
  MapPin,
  Star,
  TiktokLogo,
} from '@phosphor-icons/react';
import { buildThumbnailProxyUrl } from '../../lib/api.ts';
import { CATEGORIES, type ItemReview, type WishlistItem } from '../../types.ts';
import { StickerBadge, StickerCard } from '../ui/StickerPrimitives.tsx';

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
        <InstagramLogo size={16} weight="duotone" className="text-espresso/80" />
      ) : (
        <TiktokLogo size={16} weight="duotone" className="text-espresso/80" />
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
  wishlist: { label: 'Wishlist', tone: 'cream-soft' as const },
  planned: { label: 'Rencana', tone: 'butter' as const },
  done: { label: 'Selesai', tone: 'sage' as const },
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
    .slice(0, 2);

  return (
    <StickerCard
      role="button"
      tabIndex={0}
      onClick={() => onSelect(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onSelect(item);
      }}
      className="p-3.5 cursor-pointer sticker-press flex gap-3.5"
    >
      <div className="h-24 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-espresso bg-cream-soft">
        <ItemThumbnail
          thumbnailUrl={item.thumbnail_url}
          sourceUrl={openUrl}
          title={item.title}
          category={item.category}
          platform={item.platform}
          className="h-full w-full"
        />
      </div>

      <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <StickerBadge tone={item.platform === 'instagram' ? 'pink' : 'sand'}>
              {item.platform === 'instagram' ? (
                <InstagramLogo size={12} weight="duotone" />
              ) : (
                <TiktokLogo size={12} weight="duotone" />
              )}
              {item.platform === 'instagram' ? 'Instagram' : 'TikTok'}
            </StickerBadge>
            <StickerBadge tone={status.tone}>{status.label}</StickerBadge>
          </div>

          <h3 className="font-display text-sm font-bold leading-snug text-espresso line-clamp-2">
            {item.title}
          </h3>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-espresso/65">
            <span>
              {category.emoji} {category.label}
            </span>
            {item.author_name ? (
              <span className="truncate">· @{item.author_name.replace(/^@/, '')}</span>
            ) : null}
            {item.place_name ? (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-butter/50 px-1.5 py-0.5 text-[10px] text-espresso truncate max-w-[140px]">
                <MapPin size={10} weight="duotone" className="shrink-0" />
                {item.place_name}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0 space-y-1">
            {item.status === 'planned' && item.planned_date ? (
              <p className="inline-flex items-center gap-1 rounded-full border border-espresso/40 bg-butter/50 px-2 py-0.5 text-[11px] font-bold text-espresso">
                <CalendarBlank size={12} weight="duotone" />
                {formatShortDate(item.planned_date)}
              </p>
            ) : null}

            {item.status !== 'done' && item.notes ? (
              <p className="truncate text-[11px] font-semibold text-espresso/75">
                {item.notes}
              </p>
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
                      size={13}
                      weight={star <= roundedStars ? 'fill' : 'duotone'}
                      className={
                        star <= roundedStars ? 'text-espresso' : 'text-espresso/30'
                      }
                    />
                  ))}
                </div>
                <span className="text-[11px] font-bold text-espresso">
                  {averageRating.toFixed(1)}
                  {ratedValues.length > 1 ? ` (${ratedValues.length})` : ''}
                </span>
              </div>
            ) : null}

            {item.status === 'done' && writtenSnippets.length > 0 ? (
              <div className="space-y-0.5">
                {writtenSnippets.map((r) => (
                  <p
                    key={r.id}
                    className="truncate text-[11px] font-semibold text-espresso/75"
                  >
                    <span className="font-bold text-espresso">{r.name}:</span> “
                    {r.review}”
                  </p>
                ))}
              </div>
            ) : null}
          </div>

          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            aria-label="Buka tautan sumber"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-espresso bg-cream-soft text-espresso sticker-press"
          >
            <ArrowSquareOut size={16} weight="duotone" />
          </a>
        </div>
      </div>
    </StickerCard>
  );
}
