import { useState } from 'react';
import { Key, Plus, SignOut, Sparkle, UsersThree } from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { StickerButton, StickerCard } from '../ui/StickerPrimitives.tsx';
import { SpaceModal, type SpaceModalMode } from './SpaceModal.tsx';

export function EmptySpaceOnboarding() {
  const { signOut, profile } = useAuth();
  const [modalMode, setModalMode] = useState<SpaceModalMode | null>(null);

  return (
    <main className="min-h-dvh bg-cream-soft px-5 py-10 flex items-center justify-center safe-top safe-bottom">
      <div className="w-full max-w-sm space-y-4">
        <StickerCard className="p-6 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-espresso bg-butter shadow-sticker-dark">
            <UsersThree size={34} weight="duotone" className="text-espresso" />
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-espresso">
              Hai, {profile?.display_name ?? 'Teman'}!
            </h1>
            <p className="text-sm font-semibold text-espresso/75 leading-relaxed">
              Buat Space pertama untuk mulai menyimpan tautan TikTok &amp; Instagram, atau gabung ke Space pasanganmu lewat kode undangan.
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <StickerButton
              type="button"
              variant="pink"
              size="lg"
              className="w-full"
              onClick={() => setModalMode('create')}
            >
              <Plus size={20} weight="duotone" />
              Buat Space Baru
            </StickerButton>
            <StickerButton
              type="button"
              variant="sage"
              size="lg"
              className="w-full"
              onClick={() => setModalMode('join')}
            >
              <Key size={20} weight="duotone" />
              Gabung Pakai Kode Undangan
            </StickerButton>
          </div>

          <div className="pt-2 border-t-2 border-dashed border-sand flex items-center justify-between text-xs font-bold text-espresso/65">
            <span className="inline-flex items-center gap-1">
              <Sparkle size={14} weight="duotone" />
              Multi-user realtime
            </span>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1 text-espresso underline cursor-pointer"
            >
              <SignOut size={14} weight="duotone" />
              Keluar
            </button>
          </div>
        </StickerCard>
      </div>

      <SpaceModal
        open={modalMode !== null}
        mode={modalMode ?? 'create'}
        onClose={() => setModalMode(null)}
      />
    </main>
  );
}
