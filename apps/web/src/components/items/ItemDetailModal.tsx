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
        className="h-8 w-8 shrink-0 rounded-full object-cover bg-[#FFE2EB]"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFE2EB] font-display text-xs font-semibold text-[#B83258]"
    >
      {initial}
    </span>
  );
}

const STATUS_OPTIONS = [
  { id: 'wishlist' as const, label: 'Wishlist', activeClass: 'text-[#C94568]' },
  { id: 'planned' as const, label: 'Rencana', activeClass: 'text-[#B86A14]' },
  { id: 'done' as const, label: 'Selesai', activeClass: 'text-[#2B7A50]' },
];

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

  const footer = (
    <div className="flex items-center gap-3">
      <StickerButton
        type="submit"
        form="item-detail-form"
        variant="plush"
        size="lg"
        loading={saving}
        className="flex-1 rounded-2xl py-3.5"
      >
        Simpan Perubahan
      </StickerButton>
      {confirmDelete ? (
        <StickerButton
          type="button"
          variant="danger"
          size="lg"
          loading={deleting}
          onClick={() => void handleDelete()}
          className="shrink-0"
        >
          Yakin Hapus
        </StickerButton>
      ) : (
        <button
          type="button"
          aria-label="Hapus item"
          onClick={() => setConfirmDelete(true)}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFF0F5] text-[#D94A6B] hover:bg-[#FFE0E9] transition-colors cursor-pointer"
        >
          <Trash size={19} weight="duotone" />
        </button>
      )}
    </div>
  );

  return (
    <BottomSheet
      open={Boolean(item)}
      onClose={onClose}
      title="Detail & Rencana"
      footer={footer}
    >
      <form id="item-detail-form" onSubmit={handleSave} className="space-y-6">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F5] px-3 py-1 text-xs font-semibold text-[#B83258] whitespace-nowrap">
            {item.platform === 'instagram' ? (
              <InstagramLogo size={14} weight="duotone" />
            ) : (
              <TiktokLogo size={14} weight="duotone" />
            )}
            {item.platform === 'instagram' ? 'Instagram' : 'TikTok'}
          </span>

          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#F3DCE4] bg-white px-3 py-1 text-xs font-semibold text-[#3A232B] hover:bg-[#FFF7FA] transition-colors"
          >
            Buka Link
            <ArrowSquareOut size={14} weight="duotone" className="text-[#8A6A74]" />
          </a>
        </div>

        {error ? (
          <div className="rounded-2xl bg-[#FFF0F5] px-4 py-3 text-xs font-semibold text-[#B83258] flex items-start gap-2">
            <WarningCircle size={16} weight="duotone" className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#6E505A]">Judul</label>
            <button
              type="button"
              disabled={enriching}
              onClick={() => void handleAiEnrich()}
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full bg-[#FFE2EB] px-3 py-1 text-xs font-medium text-[#B83258] hover:bg-[#FFD4E2] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Sparkle size={12} weight="fill" />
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
            <p className="rounded-xl bg-[#E6F5EC] px-3 py-2 text-xs font-medium text-[#2B7A50]">
              {aiNotice}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-[#6E505A]">Kategori</label>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs whitespace-nowrap cursor-pointer transition-colors ${
                  category === cat.id
                    ? 'bg-[#FFE2EB] text-[#B83258] ring-1 ring-[#F26A8D]/40 font-semibold'
                    : 'bg-[#FFF7FA] border border-[#F3DCE4] text-[#6E505A] font-medium hover:border-[#F26A8D]/40'
                }`}
              >
                {cat.emoji} {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-[#6E505A]">Status</label>
          <div className="grid grid-cols-3 gap-1 rounded-full bg-[#FDEBF1] p-1">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatus(opt.id)}
                className={`rounded-full py-2 text-xs whitespace-nowrap cursor-pointer transition-all ${
                  status === opt.id
                    ? `bg-white shadow-soft-sm font-semibold ${opt.activeClass}`
                    : 'text-[#8A6A74] font-medium hover:text-[#3A232B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {status === 'planned' ? (
          <div className="space-y-3.5 rounded-2xl bg-[#FFF7FA] p-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#6E505A]">
                Tanggal Rencana
              </label>
              <input
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
                className="w-full rounded-xl border border-[#F3DCE4] bg-white px-3.5 py-2.5 text-sm font-medium text-[#3A232B] focus:border-[#F26A8D] focus:ring-2 focus:ring-[#F26A8D]/20 outline-none transition"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#6E505A]">
                Catatan Tambahan
              </label>
              <textarea
                rows={2}
                placeholder="Bawa jaket, reservasi dulu, atau patungan..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-[#F3DCE4] bg-white px-3.5 py-2.5 text-sm text-[#3A232B] placeholder:text-[#8A6A74]/70 focus:border-[#F26A8D] focus:ring-2 focus:ring-[#F26A8D]/20 outline-none transition"
              />
            </div>
          </div>
        ) : null}

        {status === 'done' ? (
          <div className="space-y-6">
            <div className="space-y-3 rounded-2xl bg-[#FFF7FA] p-4">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[#6E505A]">
                  Rating & Ulasan Kamu
                </label>
                {myReview ? (
                  <button
                    type="button"
                    disabled={deletingReview}
                    onClick={() => void handleDeleteMyReview()}
                    className="text-xs font-medium text-[#C94568] hover:underline whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {deletingReview ? 'Menghapus...' : 'Hapus ulasanku'}
                  </button>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() =>
                      setRating((prev) => (prev === star ? null : star))
                    }
                    aria-label={`Beri ${star} bintang`}
                    className="p-0.5 cursor-pointer transition-transform hover:scale-110 active:scale-95"
                  >
                    <Star
                      size={28}
                      weight="fill"
                      className={
                        star <= (rating ?? 0)
                          ? 'text-[#F6B24C]'
                          : 'text-[#ECD8DF]'
                      }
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
                className="w-full rounded-xl border border-[#F3DCE4] bg-white px-3.5 py-2.5 text-sm text-[#3A232B] placeholder:text-[#8A6A74]/70 focus:border-[#F26A8D] focus:ring-2 focus:ring-[#F26A8D]/20 outline-none transition"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#6E505A]">
                <UsersThree size={15} weight="duotone" className="text-[#F26A8D]" />
                <span>Ulasan Anggota Space ({reviews.length})</span>
              </div>

              {reviews.length === 0 ? (
                <p className="text-xs text-[#8A6A74] leading-relaxed">
                  Belum ada ulasan tersimpan. Isi rating & ulasanmu di atas — pasangan atau teman satu Space juga bisa menambahkan versinya sendiri!
                </p>
              ) : (
                <div className="divide-y divide-[#F5E6EC]">
                  {reviews.map((rev) => {
                    const isMine = Boolean(user && rev.user_id === user.id);
                    const displayName =
                      rev.profile?.display_name?.trim() || 'Anggota';
                    return (
                      <div key={rev.id} className="py-3 first:pt-1 last:pb-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ReviewAvatar
                              name={displayName}
                              avatarUrl={rev.profile?.avatar_url}
                            />
                            <span className="truncate font-display text-xs font-semibold text-[#3A232B]">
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
                                  size={13}
                                  weight="fill"
                                  className={
                                    star <= (rev.rating ?? 0)
                                      ? 'text-[#F6B24C]'
                                      : 'text-[#ECD8DF]'
                                  }
                                />
                              ))}
                            </div>
                          ) : null}
                        </div>
                        {rev.review ? (
                          <p className="text-xs text-[#6E505A] pl-[42px] leading-relaxed">
                            “{rev.review}”
                          </p>
                        ) : null}
                      </div>
                    );
                  })}

                  {otherReviewsCount === 0 ? (
                    <p className="pt-2.5 text-[11px] text-[#8A6A74]">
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
      </form>
    </BottomSheet>
  );
}
