import { useCallback, useEffect, useState } from 'react';
import {
  ArrowSquareOut,
  CalendarBlank,
  Shuffle,
  Sparkle,
} from '@phosphor-icons/react';
import { CATEGORIES, type WishlistItem } from '../../types.ts';
import {
  BottomSheet,
  StickerBadge,
  StickerButton,
} from '../ui/StickerPrimitives.tsx';
import { ItemThumbnail } from './ItemCard.tsx';

interface RandomizerModalProps {
  open: boolean;
  candidates: WishlistItem[];
  onClose: () => void;
  onPlanItem: (item: WishlistItem) => void;
}

export function RandomizerModal({
  open,
  candidates,
  onClose,
  onPlanItem,
}: RandomizerModalProps) {
  const [rolling, setRolling] = useState(false);
  const [selected, setSelected] = useState<WishlistItem | null>(null);

  const pickRandom = useCallback(() => {
    if (candidates.length === 0) {
      setSelected(null);
      setRolling(false);
      return;
    }

    setRolling(true);

    if (candidates.length === 1) {
      window.setTimeout(() => {
        setSelected(candidates[0]);
        setRolling(false);
      }, 450);
      return;
    }

    let step = 0;
    const totalSteps = 10;
    const interval = window.setInterval(() => {
      const idx = Math.floor(Math.random() * candidates.length);
      setSelected(candidates[idx]);
      step += 1;

      if (step >= totalSteps) {
        window.clearInterval(interval);
        const finalIdx = Math.floor(Math.random() * candidates.length);
        setSelected(candidates[finalIdx]);
        setRolling(false);
      }
    }, 85);
  }, [candidates]);

  useEffect(() => {
    if (open) {
      pickRandom();
    }
  }, [open, pickRandom]);

  const category =
    CATEGORIES.find((c) => c.id === selected?.category) ?? CATEGORIES[4];

  return (
    <BottomSheet open={open} onClose={onClose} title="Bingung mau ke mana?">
      {candidates.length === 0 ? (
        <div className="rounded-2xl bg-[#FFF7FA] p-6 text-center space-y-3">
          <p className="text-3xl" aria-hidden="true">
            🫧
          </p>
          <h3 className="font-display text-lg font-semibold text-[#3A232B]">
            Wishlist masih kosong
          </h3>
          <p className="text-sm text-[#8A6A74] leading-relaxed">
            Belum ada item berstatus Wishlist pada filter kategori ini. Tambahkan link dulu atau pilih kategori &ldquo;Semua&rdquo; ya!
          </p>
          <StickerButton type="button" variant="pink" onClick={onClose}>
            Oke, mengerti
          </StickerButton>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className={`rounded-[24px] border border-[#F3DCE4] bg-[#FFF7FA] p-5 text-center space-y-3 transition-transform duration-150 ${
              rolling ? 'scale-[0.98] opacity-90' : 'scale-100'
            }`}
          >
            <div className="flex justify-center">
              <StickerBadge tone={rolling ? 'cream' : 'pink'}>
                <Sparkle size={13} weight="fill" />
                {rolling ? 'Mengocok pilihan...' : 'Pilihan Takdir!'}
              </StickerBadge>
            </div>

            {selected ? (
              <>
                <div className="mx-auto h-36 w-28 overflow-hidden rounded-2xl bg-white shadow-soft-sm">
                  <ItemThumbnail
                    thumbnailUrl={selected.thumbnail_url}
                    sourceUrl={selected.canonical_url ?? selected.original_url}
                    title={selected.title}
                    category={selected.category}
                    platform={selected.platform}
                    loading="eager"
                    className="h-full w-full"
                  />
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#8A6A74]">
                    {category.emoji} {category.label}
                  </p>
                  <h3 className="font-display text-lg font-semibold leading-snug text-[#3A232B]">
                    {selected.title}
                  </h3>
                </div>
              </>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <StickerButton
              type="button"
              variant="cream"
              size="md"
              disabled={rolling}
              onClick={pickRandom}
            >
              <Shuffle size={17} weight="duotone" />
              Acak Lagi
            </StickerButton>
            <StickerButton
              type="button"
              variant="plush"
              size="md"
              disabled={rolling || !selected}
              onClick={() => {
                if (selected) {
                  onClose();
                  onPlanItem(selected);
                }
              }}
            >
              <CalendarBlank size={17} weight="duotone" />
              Jadwalkan
            </StickerButton>
          </div>

          {selected ? (
            <a
              href={selected.canonical_url ?? selected.original_url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-[#F3DCE4] bg-white px-4 py-2.5 font-display text-sm font-medium text-[#3A232B] hover:bg-[#FFF7FA] transition-colors"
            >
              Buka Tautan {selected.platform === 'instagram' ? 'Instagram' : 'TikTok'}
              <ArrowSquareOut size={16} weight="duotone" className="text-[#8A6A74]" />
            </a>
          ) : null}
        </div>
      )}
    </BottomSheet>
  );
}
