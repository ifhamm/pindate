import { createMiddleware } from 'hono/factory';
import type { AppVariables, Bindings } from '../types.ts';

interface SupabaseUserPayload {
  id?: unknown;
  email?: unknown;
}

export function requireSupabaseAuth(fetchImpl: typeof fetch = fetch) {
  return createMiddleware<{ Bindings: Bindings; Variables: AppVariables }>(
    async (c, next) => {
      const authHeader = c.req.header('Authorization') ?? '';
      const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
      const token = match?.[1]?.trim();

      if (!token) {
        return c.json(
          { ok: false, error: 'Unauthorized: token tidak ditemukan.' },
          401
        );
      }

      const supabaseUrl = c.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
      const supabaseAnonKey = c.env.SUPABASE_ANON_KEY?.trim();

      if (!supabaseUrl || !supabaseAnonKey) {
        return c.json(
          { ok: false, error: 'Konfigurasi Supabase belum lengkap.' },
          500
        );
      }

      try {
        const res = await fetchImpl(`${supabaseUrl}/auth/v1/user`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            apikey: supabaseAnonKey,
          },
          signal: AbortSignal.timeout(5000),
        });

        if (!res.ok) {
          return c.json(
            { ok: false, error: 'Unauthorized: sesi tidak valid atau kedaluwarsa.' },
            401
          );
        }

        const data = (await res.json()) as SupabaseUserPayload;
        if (typeof data.id !== 'string' || !data.id) {
          return c.json(
            { ok: false, error: 'Unauthorized: identitas pengguna tidak valid.' },
            401
          );
        }

        c.set('user', {
          id: data.id,
          email: typeof data.email === 'string' ? data.email : undefined,
        });

        await next();
      } catch {
        return c.json(
          { ok: false, error: 'Unauthorized: gagal memverifikasi sesi.' },
          401
        );
      }
    }
  );
}
