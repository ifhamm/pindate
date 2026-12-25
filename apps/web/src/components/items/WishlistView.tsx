import { useMemo, useState } from 'react';
import { Shuffle, WarningCircle } from '@phosphor-icons/react';
import {
  CATEGORIES,
  type ItemCategory,
  type ItemReview,
  type ItemStatus,
  type WishlistItem,
} from '../../types.ts';
import { StickerButton, StickerCard } from '../ui/StickerPrimitives.tsx';
import { ItemCard } from './ItemCard.tsx';
import { RandomizerModal } from './RandomizerModal.tsx';

type StatusFilter = 'all' | ItemStatus;
type CategoryFilter = 'all' | ItemCategory;

interface WishlistViewProps {
  items: WishlistItem[];
  reviewsByItemId: Record<string, ItemReview[]>;
  loading: boolean;
  error: string | null;
  onSelectItem: (item: WishlistItem) => void;
  onPlanItem: (item: WishlistItem) => void;
  onPasteClick: () => void;
}

export function WishlistView({
  items,
  reviewsByItemId,
  loading,
  error,
  onSelectItem,
  onPlanItem,
  onPasteClick,
}: WishlistViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [randomizerOpen, setRandomizerOpen] = useState(false);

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

  const randomizerCandidates = useMemo(() => {
    return items.filter((item) => {
      if (item.status !== 'wishlist') return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [categoryFilter, items]);

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => setRandomizerOpen(true)}
        className="w-full btn-plush rounded-2xl py-3.5 px-4 flex items-center justify-between gap-3 cursor-pointer text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20 text-white">
            <Shuffle size={18} weight="bold" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-[15px] font-semibold text-white leading-tight truncate">
              Bingung mau ke mana?
            </p>
            <p className="text-[11px] font-medium text-white/85 truncate">
              Ketuk buat acak ide kencan hari ini
            </p>
          </div>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-white/20 px-2.5 py-1 font-display text-xs font-semibold text-white">
          Acak ({randomizerCandidates.length})
        </span>
      </button>

      <div className="grid grid-cols-4 gap-1 rounded-full bg-[#FDEBF1] p-1">
        {(
          [
            { id: 'all', label: 'Semua', count: counts.all },
            { id: 'wishlist', label: 'Wish', count: counts.wishlist },
            { id: 'planned', label: 'Plan', count: counts.planned },
            { id: 'done', label: 'Done', count: counts.done },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`rounded-full py-1.5 text-xs whitespace-nowrap cursor-pointer transition-all ${
              statusFilter === tab.id
                ? 'bg-white text-[#3A232B] font-semibold shadow-soft-sm'
                : 'text-[#8A6A74] font-medium hover:text-[#3A232B]'
            }`}
          >
            {tab.label} <span className="opacity-65">{tab.count}</span>
          </button>
        ))}
      </div>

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

      {error ? (
        <StickerCard tone="pink" className="p-4 flex items-center gap-2 text-xs font-semibold text-[#B83258]">
          <WarningCircle size={18} weight="duotone" className="shrink-0" />
          <span>{error}</span>
        </StickerCard>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-[116px] rounded-[22px] border border-[#F3DCE4] bg-white animate-pulse"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <StickerCard className="p-6 text-center space-y-3">
          <p className="text-3xl" aria-hidden="true">
            📌
          </p>
          <h2 className="font-display text-lg font-semibold text-[#3A232B]">
            {items.length === 0 ? 'Space ini masih kosong' : 'Belum ada item yang cocok'}
          </h2>
          <p className="text-sm text-[#8A6A74] leading-relaxed">
            {items.length === 0
              ? 'Salin link video TikTok atau Reels/Post Instagram lalu tekan tombol + di bawah.'
              : 'Coba ganti filter status atau kategori untuk melihat item lainnya.'}
          </p>
          {items.length === 0 ? (
            <StickerButton type="button" variant="plush" size="md" onClick={onPasteClick}>
              + Tempel Link Pertama
            </StickerButton>
          ) : null}
        </StickerCard>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              reviews={reviewsByItemId[item.id] ?? []}
              onSelect={onSelectItem}
            />
          ))}
        </div>
      )}

      <RandomizerModal
        open={randomizerOpen}
        candidates={randomizerCandidates}
        onClose={() => setRandomizerOpen(false)}
        onPlanItem={onPlanItem}
      />
    </div>
  );
}
