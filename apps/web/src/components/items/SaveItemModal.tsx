import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  InstagramLogo,
  LinkSimple,
  MagicWand,
  Sparkle,
  Star,
  TiktokLogo,
  WarningCircle,
} from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import type { UpsertReviewInput } from '../../hooks/useSpaceItems.ts';
import { enrichItemWithAI, resolveLinkMetadata } from '../../lib/api.ts';
import type { Coordinates } from '../../lib/geo.ts';
import { extractSupportedLink } from '../../lib/link-parser.ts';
import { supabase } from '../../lib/supabase.ts';
import {
  CATEGORIES,
  type ItemCategory,
  type ItemStatus,
  type Platform,
  type WishlistItem,
} from '../../types.ts';
import { LocationPicker, type LocationValue } from '../maps/LocationPicker.tsx';
import {
  BottomSheet,
  StickerBadge,
  StickerButton,
  StickerInput,
} from '../ui/StickerPrimitives.tsx';
import { ItemThumbnail } from './ItemCard.tsx';

interface SaveItemModalProps {
  open: boolean;
  spaceId: string;
  initialUrl: string;
  initialNotice?: string | null;
  userCoords?: Coordinates | null;
  onClose: () => void;
  onSaved: (item: WishlistItem) => void;
  onUpsertReview?: (input: UpsertReviewInput) => Promise<unknown>;
}

const STATUS_OPTIONS = [
  { id: 'wishlist' as const, label: 'Wishlist', activeClass: 'text-[#C94568]' },
  { id: 'planned' as const, label: 'Rencana', activeClass: 'text-[#B86A14]' },
  { id: 'done' as const, label: 'Selesai', activeClass: 'text-[#2B7A50]' },
];

export function SaveItemModal({
  open,
  spaceId,
  initialUrl,
  initialNotice,
  userCoords,
  onClose,
  onSaved,
  onUpsertReview,
}: SaveItemModalProps) {
  const { user, session } = useAuth();
  const [urlInput, setUrlInput] = useState('');
  const [platform, setPlatform] = useState<Platform>('tiktok');
  const [canonicalUrl, setCanonicalUrl] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [category, setCategory] = useState<ItemCategory>('kuliner');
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

  const [resolving, setResolving] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runAiEnrich = useCallback(
    async (
      source: {
        title?: string | null;
        author_name?: string | null;
        url?: string | null;
        notes?: string | null;
      },
      silent = false
    ) => {
      if (!session?.access_token) return;
      setEnriching(true);
      if (!silent) setAiNotice(null);
      try {
        const ai = await enrichItemWithAI(
          { ...source, coords: userCoords },
          session.access_token
        );
        if (!ai.ai_enabled) {
          if (!silent) {
            setAiNotice(
              'Gemini AI belum aktif di server (GEMINI_API_KEY belum dipasang).'
            );
          }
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
        if (!ai.fallback) {
          setAiNotice(
            ai.place
              ? `✨ AI mengisi deskripsi, kategori & pin lokasi (${ai.place.place_name})!`
              : '✨ AI merapikan judul, deskripsi & kategori!'
          );
        } else if (!silent) {
          setAiNotice(
            ai.error
              ? `AI gagal: ${ai.error}`
              : 'AI belum bisa membaca detail tambahan dari teks ini.'
          );
        }
      } finally {
        setEnriching(false);
      }
    },
    [session?.access_token, userCoords]
  );

  const runResolve = useCallback(
    async (raw: string) => {
      const parsed = extractSupportedLink(raw);
      if (!parsed) {
        setError('Masukkan tautan HTTPS dari TikTok atau Instagram yang valid.');
        return;
      }

      setError(null);
      setAiNotice(null);
      setUrlInput(parsed.url);
      setPlatform(parsed.platform);
      setResolving(true);
      setUsedFallback(false);

      const meta = await resolveLinkMetadata(
        parsed.url,
        session?.access_token,
        parsed.platform
      );

      setPlatform(meta.platform);
      setCanonicalUrl(meta.canonical_url);
      if (meta.title) setTitle(meta.title);
      if (meta.author_name) setAuthorName(meta.author_name);
      setThumbnailUrl(meta.thumbnail_url);
      setUsedFallback(meta.fallback);
      setResolving(false);

      if (meta.title || meta.author_name) {
        void runAiEnrich(
          {
            title: meta.title,
            author_name: meta.author_name,
            url: meta.canonical_url,
          },
          true
        );
      }
    },
    [runAiEnrich, session?.access_token]
  );

  useEffect(() => {
    if (!open) return;

    setError(null);
    setAiNotice(null);
    setTitle('');
    setAuthorName('');
    setThumbnailUrl(null);
    setCanonicalUrl(null);
    setCategory('kuliner');
    setStatus('wishlist');
    setPlannedDate('');
    setNotes('');
    setRating(null);
    setReview('');
    setLocation({
      place_name: null,
      address: null,
      latitude: null,
      longitude: null,
      google_maps_url: null,
    });
    setUsedFallback(false);

    if (initialUrl) {
      setUrlInput(initialUrl);
      void runResolve(initialUrl);
    } else {
      setUrlInput('');
      setPlatform('tiktok');
      setResolving(false);
    }
  }, [initialUrl, open, runResolve]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!supabase || !user) {
      setError('Sesi tidak ditemukan. Silakan masuk ulang.');
      return;
    }

    const parsed = extractSupportedLink(urlInput);
    if (!parsed) {
      setError('Masukkan tautan HTTPS dari TikTok atau Instagram yang valid.');
      return;
    }

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Judul item wajib diisi agar mudah diingat.');
      return;
    }

    const cleanReview = review.trim() || null;

    setSubmitting(true);
    try {
      const { data, error: insertError } = await supabase
        .from('items')
        .insert({
          space_id: spaceId,
          added_by: user.id,
          platform: parsed.platform,
          original_url: parsed.url,
          canonical_url: canonicalUrl ?? parsed.url,
          title: cleanTitle,
          author_name: authorName.trim() || null,
          thumbnail_url: thumbnailUrl,
          category,
          status,
          planned_date: status === 'planned' && plannedDate ? plannedDate : null,
          notes: notes.trim() || null,
          rating: status === 'done' ? rating : null,
          review: status === 'done' ? cleanReview : null,
          place_name: location.place_name,
          address: location.address,
          latitude: location.latitude,
          longitude: location.longitude,
          google_maps_url: location.google_maps_url,
        })
        .select('*')
        .single();

      if (insertError || !data) {
        setError(insertError?.message ?? 'Gagal menyimpan item.');
        return;
      }

      const savedItem = data as WishlistItem;

      if (
        status === 'done' &&
        (rating !== null || cleanReview !== null) &&
        onUpsertReview
      ) {
        await onUpsertReview({
          item_id: savedItem.id,
          space_id: spaceId,
          user_id: user.id,
          rating,
          review: cleanReview,
        });
      }

      onSaved(savedItem);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  const footer = (
    <StickerButton
      type="submit"
      form="save-item-form"
      variant="plush"
      size="lg"
      loading={submitting}
      className="w-full rounded-2xl py-3.5"
    >
      {status === 'done' ? 'Simpan sebagai Selesai' : 'Simpan Item'}
    </StickerButton>
  );

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Simpan ke Wishlist"
      footer={footer}
    >
      <form id="save-item-form" onSubmit={handleSubmit} className="space-y-5">
        {initialNotice ? (
          <div className="rounded-2xl bg-[#FFF3E0] px-4 py-3 text-xs font-medium text-[#B86A14]">
            {initialNotice}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-2xl bg-[#FFF0F5] px-4 py-3 text-xs font-semibold text-[#B83258] flex items-start gap-2">
            <WarningCircle size={16} weight="duotone" className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="space-y-2">
          <label className="text-xs font-semibold text-[#6E505A] flex items-center gap-1.5">
            <LinkSimple size={14} weight="duotone" className="text-[#F26A8D]" />
            Link TikTok / Instagram
          </label>
          <div className="flex gap-2">
            <StickerInput
              type="text"
              placeholder="Tempel link vt.tiktok.com atau instagram.com/reel/..."
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onPaste={(e) => {
                const pasted = e.clipboardData?.getData('text') ?? '';
                if (extractSupportedLink(pasted)) {
                  e.preventDefault();
                  void runResolve(pasted);
                }
              }}
              autoFocus={!initialUrl}
              required
            />
            <StickerButton
              type="button"
              variant="pink"
              size="md"
              loading={resolving}
              onClick={() => void runResolve(urlInput)}
              aria-label="Ambil info tautan"
              className="shrink-0"
            >
              <MagicWand size={18} weight="duotone" />
            </StickerButton>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-[#FFF7FA] p-3">
          <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl bg-white">
            <ItemThumbnail
              thumbnailUrl={thumbnailUrl}
              sourceUrl={canonicalUrl ?? urlInput}
              title={title || 'Preview'}
              category={category}
              platform={platform}
              loading="eager"
              className="h-full w-full"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <StickerBadge tone="pink">
              {platform === 'instagram' ? (
                <InstagramLogo size={12} weight="duotone" />
              ) : (
                <TiktokLogo size={12} weight="duotone" />
              )}
              {platform === 'instagram' ? 'Instagram' : 'TikTok'}
            </StickerBadge>
            <p className="text-xs text-[#6E505A] leading-snug">
              {resolving
                ? 'Sedang mengambil detail tautan...'
                : usedFallback
                  ? 'Info otomatis belum tersedia — isi judul manual saja ya!'
                  : title
                    ? 'Info berhasil diambil! Silakan cek atau ubah bila perlu.'
                    : 'Ketuk ikon tongkat untuk mengambil caption & thumbnail otomatis.'}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#6E505A]">Judul</label>
            <button
              type="button"
              disabled={enriching || (!title.trim() && !notes.trim())}
              onClick={() =>
                void runAiEnrich(
                  {
                    title,
                    author_name: authorName,
                    url: canonicalUrl ?? urlInput,
                    notes,
                  },
                  false
                )
              }
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full bg-[#FFE2EB] px-3 py-1 text-xs font-medium text-[#B83258] hover:bg-[#FFD4E2] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Sparkle size={12} weight="fill" />
              {enriching ? 'AI bekerja...' : 'Isi Deskripsi & Peta (AI)'}
            </button>
          </div>
          <StickerInput
            type="text"
            placeholder="Contoh: Ramen hidden gem di Blok M"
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
          <label className="text-xs font-semibold text-[#6E505A]">
            Deskripsi / Catatan (opsional)
          </label>
          <textarea
            rows={2}
            placeholder="Ringkasan tempat, menu wajib coba, atau catatan..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-2xl border border-[#F3DCE4] bg-[#FFF7FA] px-4 py-3 text-sm text-[#3A232B] placeholder:text-[#8A6A74]/70 focus:bg-white focus:border-[#F26A8D] focus:ring-2 focus:ring-[#F26A8D]/20 outline-none transition"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-[#6E505A]">
            Kreator (opsional)
          </label>
          <StickerInput
            type="text"
            placeholder="@username"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
          />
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
          <label className="text-xs font-semibold text-[#6E505A]">Status Awal</label>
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
          <div className="space-y-2 rounded-2xl bg-[#FFF7FA] p-4">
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
        ) : null}

        {status === 'done' ? (
          <div className="space-y-3 rounded-2xl bg-[#FFF7FA] p-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[#6E505A]">
                Rating Kamu (1–5 bintang)
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating((prev) => (prev === star ? null : star))}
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
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#6E505A]">
                Ulasan Singkat Kamu
              </label>
              <textarea
                rows={2}
                placeholder="Worth it banget gak? Menu favorit? Anggota lain juga bisa tambah ulasan nanti!"
                value={review}
                onChange={(e) => setReview(e.target.value)}
                maxLength={1000}
                className="w-full rounded-xl border border-[#F3DCE4] bg-white px-3.5 py-2.5 text-sm text-[#3A232B] placeholder:text-[#8A6A74]/70 focus:border-[#F26A8D] focus:ring-2 focus:ring-[#F26A8D]/20 outline-none transition"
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
      </form>
    </BottomSheet>
  );
}
