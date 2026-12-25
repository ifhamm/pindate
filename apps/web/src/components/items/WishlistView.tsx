import { useMemo, useState } from 'react';
import { BookmarkSimple, WarningCircle } from '@phosphor-icons/react';
import {
  CATEGORIES,
  type ItemCategory,
  type ItemReview,
  type ItemStatus,
  type WishlistItem,
} from '../../types.ts';
import { StickerButton, StickerCard } from '../ui/StickerPrimitives.tsx';
import { ItemCard } from './ItemCard.tsx';

type StatusFilter = 'all' | ItemStatus;
type CategoryFilter = 'all' | ItemCategory;

interface WishlistViewProps {
  items: WishlistItem[];
  reviewsByItemId: Record<string, ItemReview[]>;
  loading: boolean;
  error: string | null;
  onSelectItem: (item: WishlistItem) => void;
  onPlanItem?: (item: WishlistItem) => void;
  onPasteClick: () => void;
}

export function WishlistView({
  items,
  reviewsByItemId,
  loading,
  error,
  onSelectItem,
  onPlanItem: _onPlanItem,
  onPasteClick,
}: WishlistViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const counts = useMemo(() => {
    const result = { all: items.length, wishlist: 0, planned: 0, done: 0 };
    for (const item of items) {
      result[item.status] += 1;
    }
    return result;
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [categoryFilter, items, statusFilter]);

  return (
    <div className="space-y-3.5">
      <div
        role="tablist"
        aria-label="Filter status"
        className="flex items-center border-b border-[#EFE6E2]"
      >
        {(
          [
            { id: 'all', label: 'Semua', count: counts.all },
            { id: 'wishlist', label: 'Wish', count: counts.wishlist },
            { id: 'planned', label: 'Plan', count: counts.planned },
            { id: 'done', label: 'Done', count: counts.done },
          ] as const
        ).map((tab) => {
          const isActive = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setStatusFilter(tab.id)}
              className={`relative flex-1 py-2.5 text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
                isActive
                  ? 'text-[#2D1F22] font-semibold'
                  : 'text-[#8F7B7F] font-medium hover:text-[#2D1F22]'
              }`}
            >
              {tab.label}{' '}
              <span
                className={`tabular-nums text-[11.5px] ${
                  isActive ? 'text-[#E85D7A] font-semibold' : 'text-[#8F7B7F]/75'
                }`}
              >
                {tab.count}
              </span>
              {isActive ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-[#E85D7A]"
                />
              ) : null}
            </button>
          );
        })}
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

      {error ? (
        <StickerCard
          tone="pink"
          className="p-4 flex items-center gap-2 text-xs font-semibold text-[#C8405D]"
        >
          <WarningCircle size={18} weight="duotone" className="shrink-0" />
          <span>{error}</span>
        </StickerCard>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-5 pt-2 pb-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="rounded-[14px] border border-[#EFE6E2] bg-white p-2 pb-3 shadow-paper animate-pulse space-y-2.5"
            >
              <div className="aspect-[4/3] w-full rounded-[9px] bg-[#F9F5F2]" />
              <div className="space-y-1.5 px-0.5">
                <div className="h-3.5 w-4/5 rounded bg-[#F9F5F2]" />
                <div className="h-2.5 w-1/2 rounded bg-[#F9F5F2]" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <StickerCard className="p-6 text-center space-y-3 mt-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF0F4] text-[#E85D7A]">
            <BookmarkSimple size={24} weight="duotone" />
          </div>
          <h2 className="text-[17px] font-bold tracking-[-0.025em] text-[#2D1F22]">
            {items.length === 0 ? 'Space ini masih kosong' : 'Belum ada item yang cocok'}
          </h2>
          <p className="text-sm text-[#7E686C] leading-relaxed">
            {items.length === 0
              ? 'Salin link video TikTok atau Reels/Post Instagram lalu tekan tombol + di bawah.'
              : 'Coba ganti filter status atau kategori untuk melihat item lainnya.'}
          </p>
          {items.length === 0 ? (
            <StickerButton type="button" variant="tactile" size="md" onClick={onPasteClick}>
              + Tempel Link Pertama
            </StickerButton>
          ) : null}
        </StickerCard>
      ) : (
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-5 pt-2 pb-2">
          {filteredItems.map((item, idx) => (
            <ItemCard
              key={item.id}
              item={item}
              index={idx}
              reviews={reviewsByItemId[item.id] ?? []}
              onSelect={onSelectItem}
            />
          ))}
        </div>
      )}
    </div>
  );
}
