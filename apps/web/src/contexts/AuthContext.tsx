import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase.ts';
import type { Profile } from '../types.ts';

interface AuthResult {
  error: string | null;
  needsEmailConfirmation?: boolean;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (input: {
    display_name?: string;
    avatar_url?: string | null;
  }) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));

  const fetchProfile = useCallback(async (userId: string) => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('pindate_profiles')
      .select('id, display_name, avatar_url, created_at')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data) {
      setProfile(data as Profile);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (data.session?.user) {
        void fetchProfile(data.session.user.id);
      }
      setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);
        if (nextSession?.user) {
          void fetchProfile(nextSession.user.id);
        } else {
          setProfile(null);
        }
        setLoading(false);
      }
    );

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      if (!supabase) return { error: 'Konfigurasi Supabase belum diisi.' };
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      return { error: error ? error.message : null };
    },
    []
  );

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      displayName: string
    ): Promise<AuthResult> => {
      if (!supabase) return { error: 'Konfigurasi Supabase belum diisi.' };
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: displayName.trim() || undefined,
          },
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) return { error: error.message };
      return {
        error: null,
        needsEmailConfirmation: !data.session,
      };
    },
    []
  );

  const signInWithGoogle = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) return { error: 'Konfigurasi Supabase belum diisi.' };
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    return { error: error ? error.message : null };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user) {
      await fetchProfile(session.user.id);
    }
  }, [fetchProfile, session]);

  const updateProfile = useCallback(
    async (input: {
      display_name?: string;
      avatar_url?: string | null;
    }): Promise<{ error: string | null }> => {
      if (!supabase || !session?.user) {
        return { error: 'Sesi tidak ditemukan. Silakan masuk ulang.' };
      }

      const payload: {
        id: string;
        display_name?: string;
        avatar_url?: string | null;
      } = { id: session.user.id };

      if (input.display_name !== undefined) {
        const cleanName = input.display_name.trim();
        if (!cleanName) {
          return { error: 'Nama panggilan wajib diisi.' };
        }
        payload.display_name = cleanName.slice(0, 50);
      }

      if (input.avatar_url !== undefined) {
        payload.avatar_url = input.avatar_url;
      }

      const { data, error } = await supabase
        .from('pindate_profiles')
        .upsert(payload, { onConflict: 'id' })
        .select('id, display_name, avatar_url, created_at')
        .single();

      if (error || !data) {
        return { error: error?.message ?? 'Gagal menyimpan profil.' };
      }

      setProfile(data as Profile);

      // Sinkronkan user_metadata secara best-effort tanpa memblokir hasil
      const metaUpdate: Record<string, string | null> = {};
      if (payload.display_name !== undefined) {
        metaUpdate.full_name = payload.display_name;
      }
      if (payload.avatar_url !== undefined) {
        metaUpdate.avatar_url = payload.avatar_url;
      }
      if (Object.keys(metaUpdate).length > 0) {
        void supabase.auth.updateUser({ data: metaUpdate }).catch(() => {});
      }

      return { error: null };
    },
    [session]
  );

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        profile,
        loading,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider.');
  return ctx;
}
