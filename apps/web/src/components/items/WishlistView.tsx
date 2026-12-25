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
      <StickerButton
        type="button"
        variant="butter"
        size="md"
        className="w-full"
        onClick={() => setRandomizerOpen(true)}
      >
        <Shuffle size={18} weight="duotone" />
        Bingung mau ke mana? ({randomizerCandidates.length})
      </StickerButton>

      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border-2 border-espresso bg-cream p-1 shadow-sticker">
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
            className={`rounded-xl py-1.5 font-display text-xs font-semibold cursor-pointer transition ${
              statusFilter === tab.id
                ? 'bg-pink border-2 border-espresso text-espresso'
                : 'border-2 border-transparent text-espresso/65'
            }`}
          >
            {tab.label} <span className="opacity-75">{tab.count}</span>
          </button>
        ))}
      </div>

      <div className="-mx-4 px-4 overflow-x-auto pb-1">
        <div className="flex gap-2 w-max">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`rounded-full border-2 border-espresso px-3 py-1 font-display text-xs font-semibold cursor-pointer whitespace-nowrap ${
              categoryFilter === 'all'
                ? 'bg-espresso text-cream'
                : 'bg-cream text-espresso'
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

      {error ? (
        <StickerCard tone="pink" className="p-4 flex items-center gap-2 text-xs font-bold">
          <WarningCircle size={18} weight="duotone" className="shrink-0" />
          <span>{error}</span>
        </StickerCard>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 rounded-3xl border-2 border-espresso/20 bg-cream animate-pulse"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <StickerCard className="p-6 text-center space-y-3">
          <p className="text-3xl" aria-hidden="true">
            📌
          </p>
          <h2 className="font-display text-lg font-bold text-espresso">
            {items.length === 0 ? 'Space ini masih kosong' : 'Belum ada item yang cocok'}
          </h2>
          <p className="text-sm font-semibold text-espresso/75">
            {items.length === 0
              ? 'Salin link video TikTok atau Reels/Post Instagram lalu tekan tombol + Tempel Link di bawah.'
              : 'Coba ganti filter status atau kategori untuk melihat item lainnya.'}
          </p>
          {items.length === 0 ? (
            <StickerButton type="button" variant="pink" size="md" onClick={onPasteClick}>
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
