import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowSquareOut,
  InstagramLogo,
  Sparkle,
  Star,
  TiktokLogo,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { enrichItemWithAI } from '../../lib/api.ts';
import { supabase } from '../../lib/supabase.ts';
import {
  CATEGORIES,
  type ItemCategory,
  type ItemStatus,
  type WishlistItem,
} from '../../types.ts';
import {
  BottomSheet,
  StickerBadge,
  StickerButton,
  StickerInput,
} from '../ui/StickerPrimitives.tsx';
import { LocationPicker, type LocationValue } from '../maps/LocationPicker.tsx';
import type { Coordinates } from '../../lib/geo.ts';

interface ItemDetailModalProps {
  item: WishlistItem | null;
  initialStatusOverride?: ItemStatus | null;
  userCoords?: Coordinates | null;
  onClose: () => void;
  onUpdated: (item: WishlistItem) => void;
  onDeleted: (itemId: string) => void;
}

export function ItemDetailModal({
  item,
  initialStatusOverride,
  userCoords,
  onClose,
  onUpdated,
  onDeleted,
}: ItemDetailModalProps) {
  const { session } = useAuth();
  const [title, setTitle] = useState('');
  const [enriching, setEnriching] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [category, setCategory] = useState<ItemCategory>('lainnya');
  const [status, setStatus] = useState<ItemStatus>('wishlist');
  const [plannedDate, setPlannedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [review, setReview] = useState('');
  const [location, setLocation] = useState<LocationValue>({
    place_name: null,
    address: null,
    latitude: null,
    longitude: null,
    google_maps_url: null,
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setTitle(item.title);
    setCategory(item.category);
    setStatus(initialStatusOverride ?? item.status);
    setPlannedDate(item.planned_date ?? '');
    setNotes(item.notes ?? '');
    setRating(item.rating);
    setReview(item.review ?? '');
    setLocation({
      place_name: item.place_name,
      address: item.address,
      latitude: item.latitude,
      longitude: item.longitude,
      google_maps_url: item.google_maps_url,
    });
    setConfirmDelete(false);
    setError(null);
    setAiNotice(null);
  }, [initialStatusOverride, item]);

  if (!item) return null;

  const openUrl = item.canonical_url ?? item.original_url;

  async function handleAiEnrich() {
    if (!item || !session?.access_token) return;
    setEnriching(true);
    setAiNotice(null);
    try {
      const ai = await enrichItemWithAI(
        {
          title,
          author_name: item.author_name,
          url: openUrl,
          notes,
          coords: userCoords,
        },
        session.access_token
      );
      if (!ai.ai_enabled) {
        setAiNotice(
          'Gemini AI belum aktif di server (GEMINI_API_KEY belum dipasang).'
        );
        return;
      }
      if (ai.clean_title) setTitle(ai.clean_title);
      if (ai.description) setNotes(ai.description);
      if (ai.category) setCategory(ai.category);
      if (ai.place) {
        setLocation({
          place_name: ai.place.place_name,
          address: ai.place.address,
          latitude: ai.place.latitude,
          longitude: ai.place.longitude,
          google_maps_url: ai.place.google_maps_url ?? null,
        });
      }
      setAiNotice(
        ai.fallback
          ? ai.error
            ? `AI gagal: ${ai.error}`
            : 'AI belum menemukan info tambahan dari teks item ini.'
          : ai.place
            ? `✨ AI melengkapi deskripsi & pin lokasi (${ai.place.place_name})!`
            : '✨ AI merapikan judul & deskripsi!'
      );
    } finally {
      setEnriching(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !item) return;
    setError(null);

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Judul wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const { data, error: updateError } = await supabase
        .from('items')
        .update({
          title: cleanTitle,
          category,
          status,
          planned_date: status === 'planned' && plannedDate ? plannedDate : null,
          notes: status === 'planned' || notes.trim() ? notes.trim() || null : null,
          rating: status === 'done' ? rating : null,
          review: status === 'done' && review.trim() ? review.trim() : null,
          place_name: location.place_name,
          address: location.address,
          latitude: location.latitude,
          longitude: location.longitude,
          google_maps_url: location.google_maps_url,
        })
        .eq('id', item.id)
        .select('*')
        .single();

      if (updateError || !data) {
        setError(updateError?.message ?? 'Gagal memperbarui item.');
        return;
      }

      onUpdated(data as WishlistItem);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!supabase || !item) return;
    setDeleting(true);
    setError(null);
    try {
      const { error: deleteError } = await supabase
        .from('items')
        .delete()
        .eq('id', item.id);

      if (deleteError) {
        setError(deleteError.message);
        return;
      }

      onDeleted(item.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <BottomSheet open={Boolean(item)} onClose={onClose} title="Detail & Rencana">
      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <StickerBadge tone={item.platform === 'instagram' ? 'pink' : 'sand'}>
            {item.platform === 'instagram' ? (
              <InstagramLogo size={13} weight="duotone" />
            ) : (
              <TiktokLogo size={13} weight="duotone" />
            )}
            {item.platform === 'instagram' ? 'Instagram' : 'TikTok'}
          </StickerBadge>

          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full border-2 border-espresso bg-cream-soft px-3 py-1 font-display text-xs font-semibold text-espresso"
          >
            Buka Link
            <ArrowSquareOut size={14} weight="duotone" />
          </a>
        </div>

        {error ? (
          <div className="rounded-2xl border-2 border-espresso bg-pink/40 px-3.5 py-2.5 text-xs font-bold text-espresso flex items-start gap-2">
            <WarningCircle size={16} weight="duotone" className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 pl-1">
            <label className="text-xs font-bold text-espresso/80">Judul</label>
            <button
              type="button"
              disabled={enriching}
              onClick={() => void handleAiEnrich()}
              className="inline-flex items-center gap-1 rounded-full border-2 border-espresso bg-butter px-2.5 py-0.5 font-display text-[11px] font-semibold text-espresso cursor-pointer disabled:opacity-50"
            >
              <Sparkle size={12} weight="duotone" />
              {enriching ? 'AI bekerja...' : 'Rapikan & Cari Peta (AI)'}
            </button>
          </div>
          <StickerInput
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={300}
            required
          />
          {aiNotice ? (
            <p className="text-[11px] font-bold text-espresso/80 rounded-xl bg-sage/40 border border-espresso/30 px-2.5 py-1.5">
              {aiNotice}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-espresso/80 pl-1">
            Kategori
          </label>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-full border-2 border-espresso px-3 py-1 font-display text-xs font-semibold cursor-pointer ${
                  category === cat.id
                    ? `${cat.bgClass} shadow-sticker-dark`
                    : 'bg-cream text-espresso/75'
                }`}
              >
                {cat.emoji} {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-espresso/80 pl-1">
            Status Pipeline
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'wishlist', label: 'Wishlist', bg: 'bg-pink' },
                { id: 'planned', label: 'Rencana', bg: 'bg-butter' },
                { id: 'done', label: 'Selesai', bg: 'bg-sage' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatus(opt.id)}
                className={`rounded-2xl border-2 border-espresso py-2 font-display text-xs font-semibold cursor-pointer ${
                  status === opt.id ? `${opt.bg} shadow-sticker-dark` : 'bg-cream'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {status === 'planned' ? (
          <div className="space-y-3 rounded-2xl border-2 border-dashed border-sand bg-cream-soft p-3.5">
            <div className="space-y-1">
              <label className="text-xs font-bold text-espresso/80 pl-1">
                Tanggal Rencana
              </label>
              <StickerInput
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-espresso/80 pl-1">
                Catatan Tambahan
              </label>
              <textarea
                rows={2}
                placeholder="Bawa jaket, reservasi dulu, atau patungan..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-2xl border-2 border-espresso bg-cream px-4 py-2.5 text-sm font-semibold text-espresso placeholder:text-espresso/45 focus:outline-none focus:ring-2 focus:ring-pink"
              />
            </div>
          </div>
        ) : null}

        {status === 'done' ? (
          <div className="space-y-3 rounded-2xl border-2 border-dashed border-sand bg-sage/25 p-3.5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-espresso/80 pl-1">
                Rating (1–5 bintang)
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Beri ${star} bintang`}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 border-espresso cursor-pointer sticker-press ${
                      star <= (rating ?? 0) ? 'bg-butter' : 'bg-cream'
                    }`}
                  >
                    <Star
                      size={20}
                      weight={star <= (rating ?? 0) ? 'fill' : 'duotone'}
                      className="text-espresso"
                    />
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-espresso/80 pl-1">
                Ulasan Singkat
              </label>
              <textarea
                rows={2}
                placeholder="Worth it banget gak? Menu favorit?"
                value={review}
                onChange={(e) => setReview(e.target.value)}
                className="w-full rounded-2xl border-2 border-espresso bg-cream px-4 py-2.5 text-sm font-semibold text-espresso placeholder:text-espresso/45 focus:outline-none focus:ring-2 focus:ring-pink"
              />
            </div>
          </div>
        ) : null}

        <LocationPicker
          value={location}
          onChange={setLocation}
          userCoords={userCoords}
          emoji={(CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[4]).emoji}
        />

        <div className="flex items-center gap-2 pt-1">
          <StickerButton
            type="submit"
            variant="sage"
            size="lg"
            loading={saving}
            className="flex-1"
          >
            Simpan Perubahan
          </StickerButton>
          {confirmDelete ? (
            <StickerButton
              type="button"
              variant="pink"
              size="lg"
              loading={deleting}
              onClick={() => void handleDelete()}
            >
              Yakin Hapus
            </StickerButton>
          ) : (
            <StickerButton
              type="button"
              variant="cream"
              size="lg"
              aria-label="Hapus item"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash size={18} weight="duotone" />
            </StickerButton>
          )}
        </div>
      </form>
    </BottomSheet>
  );
}
