import { useState, type FormEvent } from 'react';
import {
  EnvelopeSimple,
  GoogleLogo,
  LockKey,
  MapPin,
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { isSupabaseConfigured } from '../../lib/supabase.ts';
import {
  StickerBadge,
  StickerButton,
  StickerCard,
  StickerInput,
} from '../ui/StickerPrimitives.tsx';

export function AuthScreen() {
  const { signInWithEmail, signUpWithEmail, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError('Email dan kata sandi wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await signInWithEmail(email, password);
        if (res.error) setError(res.error);
      } else {
        const res = await signUpWithEmail(email, password, displayName);
        if (res.error) {
          setError(res.error);
        } else if (res.needsEmailConfirmation) {
          setNotice(
            'Akun dibuat! Cek inbox email kamu untuk konfirmasi sebelum masuk.'
          );
          setMode('login');
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setNotice(null);
    setGoogleLoading(true);
    const res = await signInWithGoogle();
    if (res.error) {
      setError(res.error);
      setGoogleLoading(false);
    }
  }

  return (
    <main className="min-h-dvh stationery-canvas px-5 py-8 flex items-center justify-center safe-top safe-bottom">
      <div className="w-full max-w-sm space-y-5">
        <div className="text-center space-y-2.5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white border border-[#EFE6E2] text-[#E85D7A] shadow-paper">
            <MapPin size={32} weight="fill" />
          </div>
          <div className="space-y-1.5">
            <StickerBadge tone="pink">
              <Sparkle size={12} weight="fill" />
              TikTok &amp; Instagram Planner
            </StickerBadge>
            <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-[#2D1F22]">
              PinDate
            </h1>
            <p className="text-sm text-[#7E686C]">
              Simpan rekomendasi bareng pasangan &amp; teman biar gak tenggelam di chat!
            </p>
          </div>
        </div>

        {!isSupabaseConfigured ? (
          <StickerCard tone="butter" className="p-5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-[#C47318]">
              <WarningCircle size={22} weight="duotone" />
              <span>Konfigurasi Supabase Diperlukan</span>
            </div>
            <p className="text-xs leading-relaxed text-[#6E5B5F]">
              Salin <code className="rounded bg-white px-1.5 py-0.5 border border-[#EFE6E2]">apps/web/.env.example</code> menjadi{' '}
              <code className="rounded bg-white px-1.5 py-0.5 border border-[#EFE6E2]">apps/web/.env.local</code>, isi{' '}
              <code className="rounded bg-white px-1.5 py-0.5 border border-[#EFE6E2]">VITE_SUPABASE_URL</code> dan{' '}
              <code className="rounded bg-white px-1.5 py-0.5 border border-[#EFE6E2]">VITE_SUPABASE_ANON_KEY</code>, lalu muat ulang aplikasi.
            </p>
          </StickerCard>
        ) : (
          <StickerCard className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F7F1EE] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setNotice(null);
                }}
                className={`rounded-lg py-2 text-sm cursor-pointer transition-all ${
                  mode === 'login'
                    ? 'bg-white text-[#2D1F22] font-semibold shadow-paper-sm'
                    : 'text-[#8F7B7F] font-medium hover:text-[#2D1F22]'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setNotice(null);
                }}
                className={`rounded-lg py-2 text-sm cursor-pointer transition-all ${
                  mode === 'signup'
                    ? 'bg-white text-[#2D1F22] font-semibold shadow-paper-sm'
                    : 'text-[#8F7B7F] font-medium hover:text-[#2D1F22]'
                }`}
              >
                Daftar
              </button>
            </div>

            {error ? (
              <div className="rounded-xl bg-[#FFF0F4] px-3.5 py-2.5 text-xs font-semibold text-[#C8405D] flex items-start gap-2">
                <WarningCircle size={16} weight="duotone" className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            {notice ? (
              <div className="rounded-xl bg-[#EAF7F0] px-3.5 py-2.5 text-xs font-medium text-[#2F7D57]">
                {notice}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'signup' ? (
                <div className="space-y-1.5">
                  <label className="text-[11.5px] font-semibold text-[#7E686C]">
                    Nama panggilan
                  </label>
                  <StickerInput
                    type="text"
                    placeholder="Contoh: Lily"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    autoComplete="name"
                  />
                </div>
              ) : null}

              <div className="space-y-1.5">
                <label className="text-[11.5px] font-semibold text-[#7E686C] flex items-center gap-1.5">
                  <EnvelopeSimple size={14} weight="duotone" className="text-[#E85D7A]" />
                  Email
                </label>
                <StickerInput
                  type="email"
                  placeholder="kamu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11.5px] font-semibold text-[#7E686C] flex items-center gap-1.5">
                  <LockKey size={14} weight="duotone" className="text-[#E85D7A]" />
                  Kata sandi
                </label>
                <StickerInput
                  type="password"
                  placeholder="Minimal 6 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={6}
                  required
                />
              </div>

              <StickerButton
                type="submit"
                variant="tactile"
                size="lg"
                loading={submitting}
                className="w-full mt-1 rounded-xl py-3"
              >
                {mode === 'login' ? 'Masuk ke PinDate' : 'Buat Akun Baru'}
              </StickerButton>
            </form>

            <div className="relative py-1 flex items-center justify-center">
              <div className="absolute inset-x-0 border-t border-[#EFE6E2]" />
              <span className="relative bg-white px-3 text-xs font-medium text-[#7E686C]">
                atau
              </span>
            </div>

            <StickerButton
              type="button"
              variant="cream"
              size="md"
              loading={googleLoading}
              onClick={handleGoogle}
              className="w-full"
            >
              <GoogleLogo size={18} weight="bold" className="text-[#E85D7A]" />
              Lanjut dengan Google
            </StickerButton>
          </StickerCard>
        )}
      </div>
    </main>
  );
}
