import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowSquareOut,
  InstagramLogo,
  Sparkle,
  Star,
  TiktokLogo,
  Trash,
  UsersThree,
  WarningCircle,
} from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import type { UpsertReviewInput } from '../../hooks/useSpaceItems.ts';
import { enrichItemWithAI } from '../../lib/api.ts';
import type { Coordinates } from '../../lib/geo.ts';
import { supabase } from '../../lib/supabase.ts';
import {
  CATEGORIES,
  type ItemCategory,
  type ItemReview,
  type ItemStatus,
  type WishlistItem,
} from '../../types.ts';
import { LocationPicker, type LocationValue } from '../maps/LocationPicker.tsx';
import {
  BottomSheet,
  StickerBadge,
  StickerButton,
  StickerInput,
} from '../ui/StickerPrimitives.tsx';

interface ItemDetailModalProps {
  item: WishlistItem | null;
  reviews: ItemReview[];
  initialStatusOverride?: ItemStatus | null;
  userCoords?: Coordinates | null;
  onClose: () => void;
  onUpdated: (item: WishlistItem) => void;
  onDeleted: (itemId: string) => void;
  onUpsertReview: (
    input: UpsertReviewInput
  ) => Promise<{ data: ItemReview | null; error: string | null }>;
  onDeleteReview: (reviewId: string) => Promise<{ error: string | null }>;
}

function ReviewAvatar({
  name,
  avatarUrl,
}: {
  name: string;
  avatarUrl?: string | null;
}) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className="h-7 w-7 shrink-0 rounded-full border-2 border-espresso object-cover bg-cream"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-espresso bg-pink font-display text-xs font-bold text-espresso"
    >
      {initial}
    </span>
  );
}

export function ItemDetailModal({
  item,
  reviews,
  initialStatusOverride,
  userCoords,
  onClose,
  onUpdated,
  onDeleted,
  onUpsertReview,
  onDeleteReview,
}: ItemDetailModalProps) {
  const { user, session } = useAuth();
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
  const [deletingReview, setDeletingReview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const myReview = user
    ? reviews.find((r) => r.user_id === user.id) ?? null
    : null;

  useEffect(() => {
    if (!item) return;
    const own = user
      ? reviews.find((r) => r.user_id === user.id) ?? null
      : null;
    const useLegacyOwn =
      !own && reviews.length === 0 && Boolean(user && item.added_by === user.id);

    setTitle(item.title);
    setCategory(item.category);
    setStatus(initialStatusOverride ?? item.status);
    setPlannedDate(item.planned_date ?? '');
    setNotes(item.notes ?? '');
    setRating(own ? own.rating : useLegacyOwn ? item.rating : null);
    setReview(own ? own.review ?? '' : useLegacyOwn ? item.review ?? '' : '');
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
    // Sync form only when switching item or opening override; avoid clobbering user typing on realtime review updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialStatusOverride, item?.id, user?.id]);

  if (!item) return null;

  const openUrl = item.canonical_url ?? item.original_url;
  const otherReviewsCount = reviews.filter((r) => r.user_id !== user?.id).length;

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

  async function handleDeleteMyReview() {
    if (!myReview) return;
    setDeletingReview(true);
    setError(null);
    try {
      const res = await onDeleteReview(myReview.id);
      if (res.error) {
        setError(res.error);
        return;
      }
      setRating(null);
      setReview('');
    } finally {
      setDeletingReview(false);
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

    const cleanReview = review.trim() || null;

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

      if (status === 'done' && user) {
        if (rating !== null || cleanReview !== null) {
          const revRes = await onUpsertReview({
            item_id: item.id,
            space_id: item.space_id,
            user_id: user.id,
            rating,
            review: cleanReview,
          });
          if (revRes.error) {
            setError(revRes.error);
            return;
          }
        } else if (myReview) {
          const delRes = await onDeleteReview(myReview.id);
          if (delRes.error) {
            setError(delRes.error);
            return;
          }
        }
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
          <div className="space-y-3">
            <div className="space-y-3 rounded-2xl border-2 border-dashed border-sand bg-sage/25 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-espresso/80 pl-1">
                  Rating & Ulasan Kamu
                </label>
                {myReview ? (
                  <button
                    type="button"
                    disabled={deletingReview}
                    onClick={() => void handleDeleteMyReview()}
                    className="text-[11px] font-bold text-espresso/65 underline cursor-pointer disabled:opacity-50"
                  >
                    {deletingReview ? 'Menghapus...' : 'Hapus ulasanku'}
                  </button>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() =>
                      setRating((prev) => (prev === star ? null : star))
                    }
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
              <textarea
                rows={2}
                placeholder="Worth it banget gak? Menu favorit menurut kamu?"
                value={review}
                onChange={(e) => setReview(e.target.value)}
                maxLength={1000}
                className="w-full rounded-2xl border-2 border-espresso bg-cream px-4 py-2.5 text-sm font-semibold text-espresso placeholder:text-espresso/45 focus:outline-none focus:ring-2 focus:ring-pink"
              />
            </div>

            <div className="space-y-2.5 rounded-2xl border-2 border-espresso bg-cream-soft p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-espresso">
                <UsersThree size={16} weight="duotone" />
                <span>Ulasan Anggota Space ({reviews.length})</span>
              </div>

              {reviews.length === 0 ? (
                <p className="text-xs font-semibold text-espresso/70">
                  Belum ada ulasan tersimpan. Isi rating & ulasanmu di atas — pasangan atau teman satu Space juga bisa menambahkan versinya sendiri!
                </p>
              ) : (
                <div className="space-y-2">
                  {reviews.map((rev) => {
                    const isMine = Boolean(user && rev.user_id === user.id);
                    const displayName =
                      rev.profile?.display_name?.trim() || 'Anggota';
                    return (
                      <div
                        key={rev.id}
                        className="rounded-xl border-2 border-espresso/80 bg-cream p-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <ReviewAvatar
                              name={displayName}
                              avatarUrl={rev.profile?.avatar_url}
                            />
                            <span className="truncate font-display text-xs font-bold text-espresso">
                              {displayName}
                              {isMine ? ' (Kamu)' : ''}
                            </span>
                          </div>
                          {rev.rating ? (
                            <div
                              className="flex items-center gap-0.5 shrink-0"
                              aria-label={`${rev.rating} dari 5 bintang`}
                            >
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  size={12}
                                  weight={
                                    star <= (rev.rating ?? 0) ? 'fill' : 'duotone'
                                  }
                                  className={
                                    star <= (rev.rating ?? 0)
                                      ? 'text-espresso'
                                      : 'text-espresso/30'
                                  }
                                />
                              ))}
                            </div>
                          ) : null}
                        </div>
                        {rev.review ? (
                          <p className="text-xs font-semibold text-espresso/80 pl-9 leading-snug">
                            “{rev.review}”
                          </p>
                        ) : null}
                      </div>
                    );
                  })}

                  {otherReviewsCount === 0 ? (
                    <p className="text-[11px] font-semibold text-espresso/65 pt-0.5">
                      Anggota lain di Space ini juga bisa memberi rating & ulasannya sendiri.
                    </p>
                  ) : null}
                </div>
              )}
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
