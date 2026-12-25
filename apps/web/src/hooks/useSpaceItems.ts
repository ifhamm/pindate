import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.ts';
import type { ItemReview, WishlistItem } from '../types.ts';

type MemberProfile = {
  display_name: string | null;
  avatar_url: string | null;
};

export interface UpsertReviewInput {
  item_id: string;
  space_id: string;
  user_id: string;
  rating: number | null;
  review: string | null;
}

function normalizeJoinedProfile(raw: unknown): MemberProfile | null {
  if (!raw) return null;
  const candidate = Array.isArray(raw) ? raw[0] : raw;
  if (!candidate || typeof candidate !== 'object') return null;
  const obj = candidate as { display_name?: unknown; avatar_url?: unknown };
  return {
    display_name: typeof obj.display_name === 'string' ? obj.display_name : null,
    avatar_url: typeof obj.avatar_url === 'string' ? obj.avatar_url : null,
  };
}

function normalizeReviewRow(
  row: Record<string, unknown>,
  profilesMap: Record<string, MemberProfile>
): ItemReview {
  const userId = String(row.user_id ?? '');
  const joined = normalizeJoinedProfile(row.profile);
  const profile = joined ?? profilesMap[userId] ?? null;
  return {
    id: String(row.id),
    item_id: String(row.item_id),
    space_id: String(row.space_id),
    user_id: userId,
    rating: typeof row.rating === 'number' ? row.rating : null,
    review: typeof row.review === 'string' ? row.review : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    profile,
  };
}

export function useSpaceItems(spaceId: string | null) {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [reviews, setReviews] = useState<ItemReview[]>([]);
  const [loading, setLoading] = useState(Boolean(spaceId));
  const [error, setError] = useState<string | null>(null);
  const profilesRef = useRef<Record<string, MemberProfile>>({});

  const refresh = useCallback(async () => {
    if (!supabase || !spaceId) {
      setItems([]);
      setReviews([]);
      profilesRef.current = {};
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const [itemsRes, reviewsRes, membersRes] = await Promise.all([
      supabase
        .from('items')
        .select('*')
        .eq('space_id', spaceId)
        .order('created_at', { ascending: false }),
      supabase
        .from('item_reviews')
        .select('*, profile:pindate_profiles(display_name, avatar_url)')
        .eq('space_id', spaceId)
        .order('updated_at', { ascending: false }),
      supabase
        .from('space_members')
        .select('user_id, profile:pindate_profiles(display_name, avatar_url)')
        .eq('space_id', spaceId),
    ]);

    if (itemsRes.error) {
      setError('Gagal memuat wishlist. Coba tarik/muat ulang sebentar lagi.');
      setLoading(false);
      return;
    }

    const nextProfiles: Record<string, MemberProfile> = {};
    if (!membersRes.error && membersRes.data) {
      for (const member of membersRes.data as Array<Record<string, unknown>>) {
        const uid = typeof member.user_id === 'string' ? member.user_id : null;
        const prof = normalizeJoinedProfile(member.profile);
        if (uid && prof) {
          nextProfiles[uid] = prof;
        }
      }
    }
    profilesRef.current = nextProfiles;

    setItems((itemsRes.data ?? []) as WishlistItem[]);

    if (!reviewsRes.error && reviewsRes.data) {
      const normalized = (reviewsRes.data as Array<Record<string, unknown>>).map(
        (row) => {
          const item = normalizeReviewRow(row, nextProfiles);
          if (item.profile) {
            nextProfiles[item.user_id] = item.profile;
          }
          return item;
        }
      );
      profilesRef.current = nextProfiles;
      setReviews(normalized);
    } else {
      setReviews([]);
    }

    setLoading(false);
  }, [spaceId]);

  const upsertLocalItem = useCallback((nextItem: WishlistItem) => {
    setItems((prev) => {
      const idx = prev.findIndex((item) => item.id === nextItem.id);
      if (idx === -1) {
        return [nextItem, ...prev];
      }
      const copy = [...prev];
      copy[idx] = nextItem;
      return copy;
    });
  }, []);

  const removeLocalItem = useCallback((itemId: string) => {
    setItems((prev) => prev.filter((item) => item.id !== itemId));
    setReviews((prev) => prev.filter((rev) => rev.item_id !== itemId));
  }, []);

  const upsertLocalReview = useCallback((nextReview: ItemReview) => {
    setReviews((prev) => {
      const enriched: ItemReview = {
        ...nextReview,
        profile:
          nextReview.profile ?? profilesRef.current[nextReview.user_id] ?? null,
      };
      if (enriched.profile) {
        profilesRef.current[enriched.user_id] = enriched.profile;
      }
      const idx = prev.findIndex(
        (r) =>
          r.id === enriched.id ||
          (r.item_id === enriched.item_id && r.user_id === enriched.user_id)
      );
      if (idx === -1) {
        return [enriched, ...prev];
      }
      const copy = [...prev];
      copy[idx] = enriched;
      return copy;
    });
  }, []);

  const removeLocalReview = useCallback((reviewId: string) => {
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
  }, []);

  const upsertReview = useCallback(
    async (input: UpsertReviewInput): Promise<{ data: ItemReview | null; error: string | null }> => {
      if (!supabase) {
        return { data: null, error: 'Supabase belum terkonfigurasi.' };
      }
      const cleanReview = input.review?.trim() || null;
      const { data, error: upsertError } = await supabase
        .from('item_reviews')
        .upsert(
          {
            item_id: input.item_id,
            space_id: input.space_id,
            user_id: input.user_id,
            rating: input.rating,
            review: cleanReview,
          },
          { onConflict: 'item_id,user_id' }
        )
        .select('*, profile:pindate_profiles(display_name, avatar_url)')
        .single();

      if (upsertError || !data) {
        return {
          data: null,
          error: upsertError?.message ?? 'Gagal menyimpan rating & ulasan.',
        };
      }

      const normalized = normalizeReviewRow(
        data as Record<string, unknown>,
        profilesRef.current
      );
      upsertLocalReview(normalized);
      return { data: normalized, error: null };
    },
    [upsertLocalReview]
  );

  const deleteReview = useCallback(
    async (reviewId: string): Promise<{ error: string | null }> => {
      if (!supabase) {
        return { error: 'Supabase belum terkonfigurasi.' };
      }
      const { error: deleteError } = await supabase
        .from('item_reviews')
        .delete()
        .eq('id', reviewId);

      if (deleteError) {
        return { error: deleteError.message };
      }
      removeLocalReview(reviewId);
      return { error: null };
    },
    [removeLocalReview]
  );

  const reviewsByItemId = useMemo(() => {
    const grouped: Record<string, ItemReview[]> = {};
    for (const rev of reviews) {
      if (!grouped[rev.item_id]) {
        grouped[rev.item_id] = [];
      }
      grouped[rev.item_id].push(rev);
    }
    return grouped;
  }, [reviews]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!supabase || !spaceId) return;

    const client = supabase;
    const channel = client
      .channel(`items:space:${spaceId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'items',
          filter: `space_id=eq.${spaceId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            upsertLocalItem(payload.new as WishlistItem);
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id?: string };
            if (oldRow?.id) {
              removeLocalItem(oldRow.id);
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'item_reviews',
          filter: `space_id=eq.${spaceId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            upsertLocalReview(
              normalizeReviewRow(
                payload.new as Record<string, unknown>,
                profilesRef.current
              )
            );
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id?: string };
            if (oldRow?.id) {
              removeLocalReview(oldRow.id);
            }
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [
    removeLocalItem,
    removeLocalReview,
    spaceId,
    upsertLocalItem,
    upsertLocalReview,
  ]);

  return {
    items,
    reviewsByItemId,
    loading,
    error,
    refresh,
    upsertLocalItem,
    removeLocalItem,
    upsertReview,
    deleteReview,
  };
}
