import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.ts';
import type { Itinerary, ItineraryStop } from '../types.ts';

export interface NewStopInput {
  itinerary_id: string;
  item_id?: string | null;
  custom_title?: string | null;
  place_name?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  google_maps_url?: string | null;
  time_slot?: string | null;
  notes?: string | null;
}

export function useSpaceItineraries(spaceId: string | null, userId: string | null) {
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [stops, setStops] = useState<ItineraryStop[]>([]);
  const [loading, setLoading] = useState(Boolean(spaceId));
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!supabase || !spaceId) {
      setItineraries([]);
      setStops([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const [itinRes, stopRes] = await Promise.all([
      supabase
        .from('itineraries')
        .select('*')
        .eq('space_id', spaceId)
        .order('trip_date', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('itinerary_stops')
        .select('*')
        .eq('space_id', spaceId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
    ]);

    if (itinRes.error || stopRes.error) {
      setError('Gagal memuat Itinerary. Coba muat ulang sebentar lagi.');
      setLoading(false);
      return;
    }

    setItineraries((itinRes.data ?? []) as Itinerary[]);
    setStops((stopRes.data ?? []) as ItineraryStop[]);
    setLoading(false);
  }, [spaceId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!supabase || !spaceId) return;
    const client = supabase;

    const channel = client
      .channel(`itineraries:space:${spaceId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'itineraries',
          filter: `space_id=eq.${spaceId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const next = payload.new as Itinerary;
            setItineraries((prev) => {
              const idx = prev.findIndex((i) => i.id === next.id);
              if (idx === -1) return [next, ...prev];
              const copy = [...prev];
              copy[idx] = next;
              return copy;
            });
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id?: string };
            if (oldRow?.id) {
              setItineraries((prev) => prev.filter((i) => i.id !== oldRow.id));
              setStops((prev) => prev.filter((s) => s.itinerary_id !== oldRow.id));
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'itinerary_stops',
          filter: `space_id=eq.${spaceId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const next = payload.new as ItineraryStop;
            setStops((prev) => {
              const idx = prev.findIndex((s) => s.id === next.id);
              const updated =
                idx === -1
                  ? [...prev, next]
                  : prev.map((s, i) => (i === idx ? next : s));
              return updated.sort((a, b) => a.sort_order - b.sort_order);
            });
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id?: string };
            if (oldRow?.id) {
              setStops((prev) => prev.filter((s) => s.id !== oldRow.id));
            }
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [spaceId]);

  const createItinerary = useCallback(
    async (input: { title: string; trip_date?: string | null; notes?: string | null }) => {
      if (!supabase || !spaceId) return { data: null, error: 'Space belum aktif.' };
      const { data, error: err } = await supabase
        .from('itineraries')
        .insert({
          space_id: spaceId,
          created_by: userId,
          title: input.title.trim(),
          trip_date: input.trip_date || null,
          notes: input.notes?.trim() || null,
        })
        .select('*')
        .single();

      if (err || !data) {
        return { data: null, error: err?.message ?? 'Gagal membuat Itinerary.' };
      }
      const created = data as Itinerary;
      setItineraries((prev) =>
        prev.some((i) => i.id === created.id) ? prev : [created, ...prev]
      );
      return { data: created, error: null };
    },
    [spaceId, userId]
  );

  const deleteItinerary = useCallback(async (itineraryId: string) => {
    if (!supabase) return { error: 'Supabase belum siap.' };
    const { error: err } = await supabase
      .from('itineraries')
      .delete()
      .eq('id', itineraryId);

    if (err) return { error: err.message };
    setItineraries((prev) => prev.filter((i) => i.id !== itineraryId));
    setStops((prev) => prev.filter((s) => s.itinerary_id !== itineraryId));
    return { error: null };
  }, []);

  const addStop = useCallback(
    async (input: NewStopInput) => {
      if (!supabase || !spaceId) return { data: null, error: 'Space belum aktif.' };
      const existing = stops.filter((s) => s.itinerary_id === input.itinerary_id);
      const nextOrder =
        existing.length === 0
          ? 0
          : Math.max(...existing.map((s) => s.sort_order)) + 1;

      const { data, error: err } = await supabase
        .from('itinerary_stops')
        .insert({
          itinerary_id: input.itinerary_id,
          space_id: spaceId,
          item_id: input.item_id ?? null,
          custom_title: input.custom_title?.trim() || null,
          place_name: input.place_name?.trim() || null,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          google_maps_url: input.google_maps_url ?? null,
          time_slot: input.time_slot?.trim() || null,
          sort_order: nextOrder,
          notes: input.notes?.trim() || null,
        })
        .select('*')
        .single();

      if (err || !data) {
        return { data: null, error: err?.message ?? 'Gagal menambah pemberhentian.' };
      }

      const created = data as ItineraryStop;
      setStops((prev) =>
        prev.some((s) => s.id === created.id)
          ? prev
          : [...prev, created].sort((a, b) => a.sort_order - b.sort_order)
      );
      return { data: created, error: null };
    },
    [spaceId, stops]
  );

  const toggleVisited = useCallback(async (stop: ItineraryStop) => {
    if (!supabase) return;
    const nextVisited = !stop.is_visited;
    setStops((prev) =>
      prev.map((s) => (s.id === stop.id ? { ...s, is_visited: nextVisited } : s))
    );
    await supabase
      .from('itinerary_stops')
      .update({ is_visited: nextVisited })
      .eq('id', stop.id);
  }, []);

  const moveStop = useCallback(
    async (itineraryId: string, stopId: string, direction: 'up' | 'down') => {
      if (!supabase) return;
      const list = stops
        .filter((s) => s.itinerary_id === itineraryId)
        .sort((a, b) => a.sort_order - b.sort_order);
      const index = list.findIndex((s) => s.id === stopId);
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (index === -1 || targetIndex < 0 || targetIndex >= list.length) return;

      const current = list[index];
      const target = list[targetIndex];
      const nextCurrentOrder = target.sort_order;
      const nextTargetOrder = current.sort_order;

      setStops((prev) =>
        prev
          .map((s) => {
            if (s.id === current.id) return { ...s, sort_order: nextCurrentOrder };
            if (s.id === target.id) return { ...s, sort_order: nextTargetOrder };
            return s;
          })
          .sort((a, b) => a.sort_order - b.sort_order)
      );

      await Promise.all([
        supabase
          .from('itinerary_stops')
          .update({ sort_order: nextCurrentOrder })
          .eq('id', current.id),
        supabase
          .from('itinerary_stops')
          .update({ sort_order: nextTargetOrder })
          .eq('id', target.id),
      ]);
    },
    [stops]
  );

  const deleteStop = useCallback(async (stopId: string) => {
    if (!supabase) return;
    setStops((prev) => prev.filter((s) => s.id !== stopId));
    await supabase.from('itinerary_stops').delete().eq('id', stopId);
  }, []);

  return {
    itineraries,
    stops,
    loading,
    error,
    refresh,
    createItinerary,
    deleteItinerary,
    addStop,
    toggleVisited,
    moveStop,
    deleteStop,
  };
}
