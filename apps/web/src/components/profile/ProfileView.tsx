import { useState } from 'react';
import {
  Copy,
  DeviceMobile,
  Export,
  Key,
  Plus,
  PlusSquare,
  SignOut,
  UsersThree,
} from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useSpaces } from '../../contexts/SpaceContext.tsx';
import { SpaceModal, type SpaceModalMode } from '../space/SpaceModal.tsx';
import {
  StickerBadge,
  StickerButton,
  StickerCard,
} from '../ui/StickerPrimitives.tsx';

export function ProfileView() {
  const { user, profile, signOut } = useAuth();
  const { activeSpace, activeRole } = useSpaces();
  const [copied, setCopied] = useState(false);
  const [modalMode, setModalMode] = useState<SpaceModalMode | null>(null);

  const displayName =
    profile?.display_name ?? user?.email?.split('@')[0] ?? 'Pengguna';
  const initial = displayName.charAt(0).toUpperCase();

  async function handleCopyInvite() {
    if (!activeSpace) return;
    try {
      await navigator.clipboard.writeText(activeSpace.invite_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Abaikan jika izin clipboard tidak tersedia.
    }
  }

  return (
    <div className="space-y-4">
      <StickerCard className="p-5 flex items-center gap-4">
        {profile?.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt={displayName}
            className="h-14 w-14 rounded-2xl object-cover shrink-0 bg-[#FFF0F4]"
          />
        ) : (
          <div className="h-14 w-14 rounded-2xl bg-[#FFF0F4] flex items-center justify-center text-2xl font-bold text-[#C8405D] shrink-0">
            {initial}
          </div>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold tracking-[-0.025em] text-[#2D1F22]">
            {displayName}
          </h2>
          <p className="truncate text-xs text-[#7E686C]">
            {user?.email ?? ''}
          </p>
        </div>
      </StickerCard>

      {activeSpace ? (
        <StickerCard className="p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7E686C] flex items-center gap-1">
                <UsersThree size={14} weight="duotone" className="text-[#E85D7A]" />
                Space Aktif
              </p>
              <h3 className="truncate text-lg font-bold tracking-[-0.025em] text-[#2D1F22]">
                {activeSpace.name}
              </h3>
            </div>
            <StickerBadge tone={activeRole === 'owner' ? 'pink' : 'sage'}>
              {activeRole === 'owner' ? 'Owner' : 'Member'}
            </StickerBadge>
          </div>

          <div className="rounded-xl bg-[#F9F5F2] border border-[#EFE6E2] px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-[#7E686C]">
                Kode Undangan
              </p>
              <p className="text-xl font-bold tracking-[0.22em] text-[#2D1F22] tabular-nums">
                {activeSpace.invite_code}
              </p>
            </div>
            <StickerButton
              type="button"
              variant="pink"
              size="sm"
              onClick={handleCopyInvite}
            >
              <Copy size={14} weight="duotone" />
              {copied ? 'Tersalin!' : 'Salin'}
            </StickerButton>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <StickerButton
              type="button"
              variant="pink"
              size="sm"
              onClick={() => setModalMode('create')}
            >
              <Plus size={14} weight="bold" />
              Space Baru
            </StickerButton>
            <StickerButton
              type="button"
              variant="cream"
              size="sm"
              onClick={() => setModalMode('join')}
            >
              <Key size={14} weight="duotone" />
              Gabung Kode
            </StickerButton>
          </div>
        </StickerCard>
      ) : null}

      <StickerCard className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <DeviceMobile size={20} weight="duotone" className="text-[#E85D7A] shrink-0" />
          <h3 className="text-[15px] font-bold tracking-[-0.02em] text-[#2D1F22]">
            Add to Home Screen (Safari iOS)
          </h3>
        </div>
        <p className="text-xs text-[#7E686C] leading-relaxed">
          Supaya PinDate terasa seperti aplikasi native dan bebas bar alamat di iPhone:
        </p>
        <ol className="space-y-2 text-xs text-[#6E5B5F]">
          <li className="flex items-start gap-2.5 rounded-xl bg-[#F9F5F2] p-3">
            <Export size={17} weight="duotone" className="shrink-0 mt-0.5 text-[#E85D7A]" />
            <span>
              1. Buka PinDate di <strong className="text-[#2D1F22]">Safari</strong>, lalu ketuk ikon <strong className="text-[#2D1F22]">Share</strong> di bagian bawah layar.
            </span>
          </li>
          <li className="flex items-start gap-2.5 rounded-xl bg-[#F9F5F2] p-3">
            <PlusSquare size={17} weight="duotone" className="shrink-0 mt-0.5 text-[#E85D7A]" />
            <span>
              2. Gulir ke bawah dan pilih <strong className="text-[#2D1F22]">Add to Home Screen</strong>.
            </span>
          </li>
          <li className="flex items-start gap-2.5 rounded-xl bg-[#F9F5F2] p-3">
            <DeviceMobile size={17} weight="duotone" className="shrink-0 mt-0.5 text-[#E85D7A]" />
            <span>
              3. Ketuk <strong className="text-[#2D1F22]">Add</strong> di pojok kanan atas. Ikon PinDate langsung muncul di layar utama!
            </span>
          </li>
        </ol>
      </StickerCard>

      <StickerButton
        type="button"
        variant="danger"
        size="md"
        className="w-full"
        onClick={() => void signOut()}
      >
        <SignOut size={18} weight="duotone" />
        Keluar dari Akun
      </StickerButton>

      <SpaceModal
        open={modalMode !== null}
        mode={modalMode ?? 'create'}
        onClose={() => setModalMode(null)}
      />
    </div>
  );
}
