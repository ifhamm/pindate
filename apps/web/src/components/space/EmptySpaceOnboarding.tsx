import { useState } from 'react';
import { Key, Plus, SignOut, Sparkle, UsersThree } from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { StickerButton, StickerCard } from '../ui/StickerPrimitives.tsx';
import { SpaceModal, type SpaceModalMode } from './SpaceModal.tsx';

export function EmptySpaceOnboarding() {
  const { signOut, profile } = useAuth();
  const [modalMode, setModalMode] = useState<SpaceModalMode | null>(null);

  return (
    <main className="min-h-dvh stationery-canvas px-5 py-10 flex items-center justify-center safe-top safe-bottom">
      <div className="w-full max-w-sm space-y-4">
        <StickerCard className="p-6 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFF0F4] text-[#E85D7A]">
            <UsersThree size={32} weight="duotone" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#2D1F22]">
              Hai, {profile?.display_name ?? 'Teman'}!
            </h1>
            <p className="text-sm text-[#7E686C] leading-relaxed">
              Buat Space pertama untuk mulai menyimpan tautan TikTok &amp; Instagram, atau gabung ke Space pasanganmu lewat kode undangan.
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <StickerButton
              type="button"
              variant="tactile"
              size="lg"
              className="w-full rounded-xl py-3"
              onClick={() => setModalMode('create')}
            >
              <Plus size={18} weight="bold" />
              Buat Space Baru
            </StickerButton>
            <StickerButton
              type="button"
              variant="cream"
              size="lg"
              className="w-full"
              onClick={() => setModalMode('join')}
            >
              <Key size={18} weight="duotone" className="text-[#E85D7A]" />
              Gabung Pakai Kode Undangan
            </StickerButton>
          </div>

          <div className="pt-3 border-t border-[#EFE6E2] flex items-center justify-between text-xs font-medium text-[#7E686C]">
            <span className="inline-flex items-center gap-1">
              <Sparkle size={14} weight="fill" className="text-[#E85D7A]" />
              Multi-user realtime
            </span>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1 font-semibold text-[#C8405D] hover:underline cursor-pointer"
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
