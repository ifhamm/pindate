import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '../lib/supabase.ts';
import type { Space, SpaceMembership, SpaceRole } from '../types.ts';
import { useAuth } from './AuthContext.tsx';

const ACTIVE_SPACE_STORAGE_KEY = 'pindate:active_space_id';

interface RawSpaceMemberRow {
  role: string;
  joined_at: string;
  space: Space | Space[] | null;
}

interface SpaceActionResult {
  space: Space | null;
  error: string | null;
}

interface SpaceContextValue {
  memberships: SpaceMembership[];
  activeSpace: Space | null;
  activeRole: SpaceRole | null;
  loading: boolean;
  error: string | null;
  selectSpace: (spaceId: string) => void;
  refreshSpaces: () => Promise<void>;
  createSpace: (name: string) => Promise<SpaceActionResult>;
  joinSpace: (inviteCode: string) => Promise<SpaceActionResult>;
}

const SpaceContext = createContext<SpaceContextValue | null>(null);

export function SpaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [memberships, setMemberships] = useState<SpaceMembership[]>([]);
  const [activeSpaceId, setActiveSpaceId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(ACTIVE_SPACE_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const persistActiveSpaceId = useCallback((id: string | null) => {
    setActiveSpaceId(id);
    try {
      if (id) {
        window.localStorage.setItem(ACTIVE_SPACE_STORAGE_KEY, id);
      } else {
        window.localStorage.removeItem(ACTIVE_SPACE_STORAGE_KEY);
      }
    } catch {
      // Abaikan jika penyimpanan lokal dibatasi browser.
    }
  }, []);

  const refreshSpaces = useCallback(async () => {
    if (!supabase || !user) {
      setMemberships([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const { data, error: queryError } = await supabase
      .from('space_members')
      .select(
        'role, joined_at, space:spaces(id, name, invite_code, created_by, created_at)'
      )
      .order('joined_at', { ascending: true });

    if (queryError) {
      setError('Gagal memuat daftar Space. Coba muat ulang sebentar lagi.');
      setLoading(false);
      return;
    }

    const parsed: SpaceMembership[] = [];
    for (const row of (data ?? []) as unknown as RawSpaceMemberRow[]) {
      const spaceObj = Array.isArray(row.space) ? row.space[0] : row.space;
      if (!spaceObj) continue;
      parsed.push({
        role: row.role === 'owner' ? 'owner' : 'member',
        joined_at: row.joined_at,
        space: spaceObj,
      });
    }

    setMemberships(parsed);

    if (parsed.length === 0) {
      persistActiveSpaceId(null);
    } else if (!parsed.some((item) => item.space.id === activeSpaceId)) {
      persistActiveSpaceId(parsed[0].space.id);
    }

    setLoading(false);
  }, [activeSpaceId, persistActiveSpaceId, user]);

  useEffect(() => {
    void refreshSpaces();
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectSpace = useCallback(
    (spaceId: string) => {
      if (memberships.some((item) => item.space.id === spaceId)) {
        persistActiveSpaceId(spaceId);
      }
    },
    [memberships, persistActiveSpaceId]
  );

  const createSpace = useCallback(
    async (name: string): Promise<SpaceActionResult> => {
      if (!supabase || !user) {
        return { space: null, error: 'Silakan login terlebih dahulu.' };
      }

      const trimmed = name.trim();
      if (!trimmed) {
        return { space: null, error: 'Nama Space wajib diisi.' };
      }

      const { data, error: rpcError } = await supabase.rpc('create_space', {
        p_name: trimmed,
      });

      if (rpcError || !data) {
        return {
          space: null,
          error: rpcError?.message ?? 'Gagal membuat Space baru.',
        };
      }

      const created = data as Space;
      persistActiveSpaceId(created.id);
      await refreshSpaces();
      return { space: created, error: null };
    },
    [persistActiveSpaceId, refreshSpaces, user]
  );

  const joinSpace = useCallback(
    async (inviteCode: string): Promise<SpaceActionResult> => {
      if (!supabase || !user) {
        return { space: null, error: 'Silakan login terlebih dahulu.' };
      }

      const normalized = inviteCode.trim().toUpperCase();
      if (normalized.length !== 6) {
        return {
          space: null,
          error: 'Kode undangan harus berisi tepat 6 karakter.',
        };
      }

      const { data, error: rpcError } = await supabase.rpc(
        'join_space_by_invite_code',
        {
          p_invite_code: normalized,
        }
      );

      if (rpcError || !data) {
        return {
          space: null,
          error:
            rpcError?.message ??
            'Kode undangan tidak ditemukan. Periksa kembali ya!',
        };
      }

      const joined = data as Space;
      persistActiveSpaceId(joined.id);
      await refreshSpaces();
      return { space: joined, error: null };
    },
    [persistActiveSpaceId, refreshSpaces, user]
  );

  const activeMembership = useMemo(
    () =>
      memberships.find((item) => item.space.id === activeSpaceId) ??
      memberships[0] ??
      null,
    [activeSpaceId, memberships]
  );

  return (
    <SpaceContext.Provider
      value={{
        memberships,
        activeSpace: activeMembership?.space ?? null,
        activeRole: activeMembership?.role ?? null,
        loading,
        error,
        selectSpace,
        refreshSpaces,
        createSpace,
        joinSpace,
      }}
    >
      {children}
    </SpaceContext.Provider>
  );
}

export function useSpaces(): SpaceContextValue {
  const ctx = useContext(SpaceContext);
  if (!ctx) throw new Error('useSpaces harus dipakai di dalam SpaceProvider.');
  return ctx;
}
