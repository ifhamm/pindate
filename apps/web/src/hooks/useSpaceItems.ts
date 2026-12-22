import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.ts';
import type { WishlistItem } from '../types.ts';

export function useSpaceItems(spaceId: string | null) {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(Boolean(spaceId));
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!supabase || !spaceId) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const { data, error: queryError } = await supabase
      .from('items')
      .select('*')
      .eq('space_id', spaceId)
      .order('created_at', { ascending: false });

    if (queryError) {
      setError('Gagal memuat wishlist. Coba tarik/muat ulang sebentar lagi.');
      setLoading(false);
      return;
    }

    setItems((data ?? []) as WishlistItem[]);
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
  }, []);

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
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [removeLocalItem, spaceId, upsertLocalItem]);

  return {
    items,
    loading,
    error,
    refresh,
    upsertLocalItem,
    removeLocalItem,
  };
}
