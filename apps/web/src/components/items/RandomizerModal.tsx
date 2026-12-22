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
import { ThumbnailPlaceholder } from './ItemCard.tsx';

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
  const [imgFailed, setImgFailed] = useState(false);

  const pickRandom = useCallback(() => {
    if (candidates.length === 0) {
      setSelected(null);
      setRolling(false);
      return;
    }

    setRolling(true);
    setImgFailed(false);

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
        <div className="rounded-3xl border-2 border-dashed border-sand bg-cream-soft p-6 text-center space-y-3">
          <p className="text-3xl" aria-hidden="true">
            🫧
          </p>
          <h3 className="font-display text-lg font-bold text-espresso">
            Wishlist masih kosong
          </h3>
          <p className="text-sm font-semibold text-espresso/75">
            Belum ada item berstatus Wishlist pada filter kategori ini. Tambahkan link dulu atau pilih kategori &ldquo;Semua&rdquo; ya!
          </p>
          <StickerButton type="button" variant="butter" onClick={onClose}>
            Oke, mengerti
          </StickerButton>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className={`rounded-3xl border-2 border-espresso p-5 text-center space-y-3 transition-transform duration-150 ${
              rolling ? 'bg-butter/60 scale-[0.98] -rotate-1' : 'bg-butter shadow-sticker-dark scale-100 rotate-0'
            }`}
          >
            <div className="flex justify-center">
              <StickerBadge tone={rolling ? 'cream' : 'pink'}>
                <Sparkle size={13} weight="duotone" />
                {rolling ? 'Mengocok pilihan...' : 'Pilihan Takdir!'}
              </StickerBadge>
            </div>

            {selected ? (
              <>
                <div className="mx-auto h-36 w-28 overflow-hidden rounded-2xl border-2 border-espresso bg-cream">
                  {selected.thumbnail_url && !imgFailed ? (
                    <img
                      src={selected.thumbnail_url}
                      alt={selected.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ThumbnailPlaceholder
                      category={selected.category}
                      platform={selected.platform}
                      className="h-full w-full"
                    />
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-bold text-espresso/75">
                    {category.emoji} {category.label}
                  </p>
                  <h3 className="font-display text-lg font-bold leading-snug text-espresso">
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
              variant="sage"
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
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-espresso bg-pink px-4 py-2.5 font-display text-sm font-semibold text-espresso shadow-sticker-dark sticker-press"
            >
              Buka Tautan {selected.platform === 'instagram' ? 'Instagram' : 'TikTok'}
              <ArrowSquareOut size={16} weight="duotone" />
            </a>
          ) : null}
        </div>
      )}
    </BottomSheet>
  );
}
