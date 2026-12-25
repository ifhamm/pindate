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
  { id: 'wishlist' as const, label: 'Wishlist', activeClass: 'text-[#D94B69]' },
  { id: 'planned' as const, label: 'Rencana', activeClass: 'text-[#C47318]' },
  { id: 'done' as const, label: 'Selesai', activeClass: 'text-[#2F7D57]' },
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
              ? `AI mengisi deskripsi, kategori & pin lokasi (${ai.place.place_name})!`
              : 'AI merapikan judul, deskripsi & kategori!'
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
      variant="tactile"
      size="lg"
      loading={submitting}
      className="w-full rounded-xl py-3"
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
          <div className="rounded-xl bg-[#FFF5E6] px-3.5 py-2.5 text-xs font-medium text-[#C47318]">
            {initialNotice}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl bg-[#FFF0F4] px-3.5 py-2.5 text-xs font-semibold text-[#C8405D] flex items-start gap-2">
            <WarningCircle size={16} weight="duotone" className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="space-y-2">
          <label className="text-[11.5px] font-semibold text-[#7E686C] flex items-center gap-1.5">
            <LinkSimple size={14} weight="duotone" className="text-[#E85D7A]" />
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

        <div className="flex items-center gap-3 py-3 border-y border-[#EFE6E2]">
          <div className="h-[68px] w-[68px] shrink-0 overflow-hidden rounded-[10px] bg-[#F9F5F2] ring-1 ring-[#2D1F22]/5">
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
            <p className="text-xs text-[#6E5B5F] leading-snug">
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
            <label className="text-[11.5px] font-semibold text-[#7E686C]">
              Judul
            </label>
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
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full bg-[#FFF0F4] px-3 py-1 text-xs font-semibold text-[#C8405D] hover:bg-[#FFE3EB] transition-colors cursor-pointer disabled:opacity-50"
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
            <p className="rounded-xl bg-[#EAF7F0] px-3 py-2 text-xs font-medium text-[#2F7D57]">
              {aiNotice}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <label className="text-[11.5px] font-semibold text-[#7E686C]">
            Deskripsi / Catatan (opsional)
          </label>
          <textarea
            rows={2}
            placeholder="Ringkasan tempat, menu wajib coba, atau catatan..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-[#EFE6E2] bg-[#F9F5F2] px-3.5 py-2.5 text-sm text-[#2D1F22] placeholder:text-[#7E686C]/70 focus:bg-white focus:border-[#E85D7A] focus:ring-2 focus:ring-[#E85D7A]/15 outline-none transition"
          />
        </div>

        <div className="space-y-2">
          <label className="text-[11.5px] font-semibold text-[#7E686C]">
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
            Status Awal
          </label>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F7F1EE] p-1">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatus(opt.id)}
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
          <div className="border-t border-[#EFE6E2] pt-5 space-y-2">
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
        ) : null}

        {status === 'done' ? (
          <div className="border-t border-[#EFE6E2] pt-5 space-y-3">
            <div className="space-y-2">
              <label className="text-[11.5px] font-semibold text-[#7E686C]">
                Rating Kamu (1–5 bintang)
              </label>
              <div className="flex items-center gap-1">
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
                          ? 'text-[#F2AE30]'
                          : 'text-[#E8DFDC]'
                      }
                    />
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[11.5px] font-semibold text-[#7E686C]">
                Ulasan Singkat Kamu
              </label>
              <textarea
                rows={2}
                placeholder="Worth it banget gak? Menu favorit? Anggota lain juga bisa tambah ulasan nanti!"
                value={review}
                onChange={(e) => setReview(e.target.value)}
                maxLength={1000}
                className="w-full rounded-xl border border-[#EFE6E2] bg-[#F9F5F2] px-3.5 py-2.5 text-sm text-[#2D1F22] placeholder:text-[#7E686C]/70 focus:bg-white focus:border-[#E85D7A] focus:ring-2 focus:ring-[#E85D7A]/15 outline-none transition"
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
