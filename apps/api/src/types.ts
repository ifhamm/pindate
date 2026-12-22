export type Platform = 'tiktok' | 'instagram';

export interface Bindings {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  ALLOWED_ORIGINS: string;
  GEMINI_API_KEY?: string;
}

export interface AuthUser {
  id: string;
  email?: string;
}

export interface AppVariables {
  user: AuthUser;
}

export interface ResolveLinkResponse {
  ok: true;
  platform: Platform;
  original_url: string;
  canonical_url: string;
  title: string | null;
  author_name: string | null;
  thumbnail_url: string | null;
  fallback: boolean;
}
