import { useCallback, useEffect, useState } from 'react';
import {
  ArrowSquareOut,
  ArrowsClockwise,
  CalendarBlank,
  DiceFive,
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
    <BottomSheet open={open} onClose={onClose} title="Acak Ide Kencan">
      {candidates.length === 0 ? (
        <div className="rounded-2xl bg-[#F9F5F2] p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF0F4] text-[#E85D7A]">
            <DiceFive size={24} weight="duotone" />
          </div>
          <h3 className="text-[17px] font-bold tracking-[-0.025em] text-[#2D1F22]">
            Wishlist masih kosong
          </h3>
          <p className="text-sm text-[#7E686C] leading-relaxed">
            Belum ada item berstatus Wishlist pada filter kategori ini. Tambahkan link dulu atau pilih kategori &ldquo;Semua&rdquo; ya!
          </p>
          <StickerButton type="button" variant="pink" onClick={onClose}>
            Oke, mengerti
          </StickerButton>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className={`relative mx-auto max-w-[260px] rounded-[14px] border border-[#EFE6E2] bg-white p-2.5 pb-4 text-center space-y-3 shadow-paper transition-transform duration-150 ${
              rolling ? 'scale-[0.98] opacity-90' : 'scale-100 -rotate-1'
            }`}
          >
            <div className="flex justify-center">
              <StickerBadge tone={rolling ? 'cream' : 'pink'}>
                <Sparkle size={12} weight="fill" />
                {rolling ? 'Mengocok pilihan...' : 'Pilihan Takdir'}
              </StickerBadge>
            </div>

            {selected ? (
              <>
                <div className="aspect-[4/3] w-full overflow-hidden rounded-[9px] bg-[#F9F5F2] ring-1 ring-[#2D1F22]/5">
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

                <div className="space-y-1 px-0.5">
                  <h3 className="text-[15px] font-semibold leading-snug text-[#2D1F22]">
                    {selected.title}
                  </h3>
                  <p className="text-[11.5px] font-medium text-[#7E686C]">
                    {category.label}
                  </p>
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
              <ArrowsClockwise size={16} weight="bold" />
              Putar Lagi
            </StickerButton>
            <StickerButton
              type="button"
              variant="tactile"
              size="md"
              disabled={rolling || !selected}
              onClick={() => {
                if (selected) {
                  onClose();
                  onPlanItem(selected);
                }
              }}
            >
              <CalendarBlank size={16} weight="duotone" />
              Jadwalkan
            </StickerButton>
          </div>

          {selected ? (
            <a
              href={selected.canonical_url ?? selected.original_url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#EFE6E2] bg-white px-4 py-2.5 text-sm font-semibold text-[#2D1F22] hover:bg-[#F9F5F2] transition-colors"
            >
              Buka Tautan {selected.platform === 'instagram' ? 'Instagram' : 'TikTok'}
              <ArrowSquareOut size={15} weight="duotone" className="text-[#7E686C]" />
            </a>
          ) : null}
        </div>
      )}
    </BottomSheet>
  );
}
