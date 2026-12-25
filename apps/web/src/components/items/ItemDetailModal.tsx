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
import { ItemThumbnail, STATUS_STAMP_META } from './ItemCard.tsx';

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

const STICKY_TAPE_TINTS = [
  'rgba(248, 178, 198, 0.58)',
  'rgba(176, 222, 198, 0.58)',
] as const;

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
        className="h-7 w-7 shrink-0 rounded-full object-cover bg-[#FFF0F4]"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFF0F4] text-xs font-bold text-[#C8405D]"
    >
      {initial}
    </span>
  );
}

const STATUS_OPTIONS = [
  { id: 'wishlist' as const, label: 'Wishlist', activeClass: 'text-[#D94B69]' },
  { id: 'planned' as const, label: 'Rencana', activeClass: 'text-[#C47318]' },
  { id: 'done' as const, label: 'Selesai', activeClass: 'text-[#2F7D57]' },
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
  const [stampKey, setStampKey] = useState(0);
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
    setStampKey(0);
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
  const stampMeta = STATUS_STAMP_META[status];

  function handleStatusChange(nextStatus: ItemStatus) {
    if (nextStatus !== status) {
      setStatus(nextStatus);
      setStampKey((k) => k + 1);
    }
  }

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
            ? `AI melengkapi deskripsi & pin lokasi (${ai.place.place_name})!`
            : 'AI merapikan judul & deskripsi!'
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
        variant="tactile"
        size="lg"
        loading={saving}
        className="flex-1 rounded-xl py-3 text-sm font-semibold"
      >
        Simpan Perubahan
      </StickerButton>
      {confirmDelete ? (
        <button
          type="button"
          disabled={deleting}
          onClick={() => void handleDelete()}
          className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-[#D94B69] px-3.5 text-xs font-semibold text-white hover:bg-[#C83B59] transition-colors cursor-pointer disabled:opacity-55"
        >
          {deleting ? 'Menghapus...' : 'Yakin Hapus'}
        </button>
      ) : (
        <button
          type="button"
          aria-label="Hapus item"
          onClick={() => setConfirmDelete(true)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F4] text-[#D94B69] hover:bg-[#FFE3EB] transition-colors cursor-pointer"
        >
          <Trash size={18} weight="duotone" />
        </button>
      )}
    </div>
  );

  return (
    <BottomSheet
      open={Boolean(item)}
      onClose={onClose}
      title="Detail & Rencana"
      hideHeader
      footer={footer}
    >
      <form id="item-detail-form" onSubmit={handleSave}>
        <div className="relative h-48 sm:h-56 w-full overflow-hidden bg-[#F9F5F2]">
          <ItemThumbnail
            thumbnailUrl={item.thumbnail_url}
            sourceUrl={openUrl}
            title={title || item.title}
            category={category}
            platform={item.platform}
            loading="eager"
            className="h-full w-full"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#2D1F22]/55 via-[#2D1F22]/15 to-transparent"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 h-1 w-10 rounded-full bg-white/75 sm:hidden"
          />

          <div className="absolute bottom-3 left-3.5 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white/92 backdrop-blur-sm px-2.5 py-1 text-[11px] font-semibold text-[#2D1F22] shadow-paper-sm">
              {item.platform === 'instagram' ? (
                <InstagramLogo size={13} weight="duotone" className="text-[#E85D7A]" />
              ) : (
                <TiktokLogo size={13} weight="duotone" className="text-[#2D1F22]" />
              )}
              {item.platform === 'instagram' ? 'Instagram' : 'TikTok'}
            </span>

            <a
              href={openUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white/92 backdrop-blur-sm px-2.5 py-1 text-[11px] font-semibold text-[#2D1F22] hover:bg-white shadow-paper-sm transition-colors"
            >
              Buka Link
              <ArrowSquareOut size={13} weight="duotone" className="text-[#7E686C]" />
            </a>
          </div>

          <span
            key={`${item.id}-${status}-${stampKey}`}
            style={{ color: stampMeta.color, backgroundColor: stampMeta.bg }}
            className="ink-stamp animate-stamp-down pointer-events-none absolute bottom-3 right-3.5 inline-block rounded-[5px] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] leading-none"
          >
            {stampMeta.label}
          </span>
        </div>

        <div className="p-5 space-y-6">
          {error ? (
            <div className="rounded-xl bg-[#FFF0F4] px-3.5 py-2.5 text-xs font-semibold text-[#C8405D] flex items-start gap-2">
              <WarningCircle size={16} weight="duotone" className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11.5px] font-semibold text-[#7E686C]">
                Judul
              </label>
              <button
                type="button"
                disabled={enriching}
                onClick={() => void handleAiEnrich()}
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full bg-[#FFF0F4] px-3 py-1 text-xs font-semibold text-[#C8405D] hover:bg-[#FFE3EB] transition-colors cursor-pointer disabled:opacity-50"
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
              <p className="rounded-xl bg-[#EAF7F0] px-3 py-2 text-xs font-medium text-[#2F7D57]">
                {aiNotice}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="text-[11.5px] font-semibold text-[#7E686C]">
              Kategori
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    category === cat.id
                      ? 'bg-[#2D1F22] text-white'
                      : 'bg-[#F9F5F2] border border-[#EFE6E2] text-[#6E5B5F] hover:border-[#E85D7A]/40'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11.5px] font-semibold text-[#7E686C]">
              Status
            </label>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F7F1EE] p-1">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleStatusChange(opt.id)}
                  className={`rounded-lg py-2 text-xs whitespace-nowrap cursor-pointer transition-all ${
                    status === opt.id
                      ? `bg-white shadow-paper-sm font-semibold ${opt.activeClass}`
                      : 'text-[#8F7B7F] font-medium hover:text-[#2D1F22]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {status === 'planned' ? (
            <div className="border-t border-[#EFE6E2] pt-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11.5px] font-semibold text-[#7E686C]">
                  Tanggal Rencana
                </label>
                <input
                  type="date"
                  value={plannedDate}
                  onChange={(e) => setPlannedDate(e.target.value)}
                  className="w-full rounded-xl border border-[#EFE6E2] bg-[#F9F5F2] px-3.5 py-2.5 text-sm font-medium text-[#2D1F22] focus:bg-white focus:border-[#E85D7A] focus:ring-2 focus:ring-[#E85D7A]/15 outline-none transition"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11.5px] font-semibold text-[#7E686C]">
                  Catatan Tambahan
                </label>
                <textarea
                  rows={2}
                  placeholder="Bawa jaket, reservasi dulu, atau patungan..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#EFE6E2] bg-[#F9F5F2] px-3.5 py-2.5 text-sm text-[#2D1F22] placeholder:text-[#7E686C]/70 focus:bg-white focus:border-[#E85D7A] focus:ring-2 focus:ring-[#E85D7A]/15 outline-none transition"
                />
              </div>
            </div>
          ) : null}

          {status === 'done' ? (
            <>
              <div className="border-t border-[#EFE6E2] pt-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11.5px] font-semibold text-[#7E686C]">
                    Rating &amp; Ulasan Kamu
                  </label>
                  {myReview ? (
                    <button
                      type="button"
                      disabled={deletingReview}
                      onClick={() => void handleDeleteMyReview()}
                      className="text-xs font-semibold text-[#D94B69] hover:underline whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      {deletingReview ? 'Menghapus...' : 'Hapus ulasanku'}
                    </button>
                  ) : null}
                </div>

                <div className="flex items-center gap-1">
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
                            ? 'text-[#F2AE30]'
                            : 'text-[#E8DFDC]'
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
                  className="w-full rounded-xl border border-[#EFE6E2] bg-[#F9F5F2] px-3.5 py-2.5 text-sm text-[#2D1F22] placeholder:text-[#7E686C]/70 focus:bg-white focus:border-[#E85D7A] focus:ring-2 focus:ring-[#E85D7A]/15 outline-none transition"
                />
              </div>

              <div className="border-t border-[#EFE6E2] pt-5 space-y-3.5">
                <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#7E686C]">
                  <UsersThree size={15} weight="duotone" className="text-[#E85D7A]" />
                  <span>Ulasan Anggota Space ({reviews.length})</span>
                </div>

                {reviews.length === 0 ? (
                  <p className="text-xs text-[#7E686C] leading-relaxed">
                    Belum ada ulasan tersimpan. Isi rating &amp; ulasanmu di atas — pasangan atau teman satu Space juga bisa menambahkan versinya sendiri!
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {reviews.map((rev, idx) => {
                      const isMine = Boolean(user && rev.user_id === user.id);
                      const displayName =
                        rev.profile?.display_name?.trim() || 'Anggota';
                      const tapeColor =
                        STICKY_TAPE_TINTS[idx % STICKY_TAPE_TINTS.length];
                      const tapeRotate = idx % 2 === 0 ? '-rotate-2' : 'rotate-2';

                      return (
                        <div
                          key={rev.id}
                          className="relative rounded-xl border border-[#F3E7B3] bg-[#FFF9DC] p-3.5 shadow-paper-sm space-y-2"
                        >
                          <span
                            aria-hidden="true"
                            style={{ backgroundColor: tapeColor }}
                            className={`pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 h-3 w-9 rounded-[2px] ${tapeRotate}`}
                          />

                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <ReviewAvatar
                                name={displayName}
                                avatarUrl={rev.profile?.avatar_url}
                              />
                              <span className="truncate text-xs font-semibold text-[#4A3F25]">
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
                                        ? 'text-[#F2AE30]'
                                        : 'text-[#E3D49C]'
                                    }
                                  />
                                ))}
                              </div>
                            ) : null}
                          </div>

                          {rev.review ? (
                            <p className="text-[13px] leading-relaxed text-[#4A3F25]">
                              “{rev.review}”
                            </p>
                          ) : null}
                        </div>
                      );
                    })}

                    {otherReviewsCount === 0 ? (
                      <p className="text-[11px] text-[#7E686C]">
                        Anggota lain di Space ini juga bisa memberi rating &amp; ulasannya sendiri.
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
            </>
          ) : null}

          <LocationPicker
            value={location}
            onChange={setLocation}
            userCoords={userCoords}
            emoji={(CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[4]).emoji}
          />
        </div>
      </form>
    </BottomSheet>
  );
}
