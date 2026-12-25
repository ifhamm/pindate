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
            className="h-14 w-14 rounded-2xl object-cover shrink-0 bg-[#FFE2EB]"
          />
        ) : (
          <div className="h-14 w-14 rounded-2xl bg-[#FFE2EB] flex items-center justify-center font-display text-2xl font-semibold text-[#B83258] shrink-0">
            {initial}
          </div>
        )}
        <div className="min-w-0">
          <h2 className="truncate font-display text-lg font-semibold text-[#3A232B]">
            {displayName}
          </h2>
          <p className="truncate text-xs text-[#8A6A74]">
            {user?.email ?? ''}
          </p>
        </div>
      </StickerCard>

      {activeSpace ? (
        <StickerCard className="p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A6A74] flex items-center gap-1">
                <UsersThree size={14} weight="duotone" className="text-[#F26A8D]" />
                Space Aktif
              </p>
              <h3 className="truncate font-display text-lg font-semibold text-[#3A232B]">
                {activeSpace.name}
              </h3>
            </div>
            <StickerBadge tone={activeRole === 'owner' ? 'pink' : 'sage'}>
              {activeRole === 'owner' ? 'Owner' : 'Member'}
            </StickerBadge>
          </div>

          <div className="rounded-2xl bg-[#FFF7FA] px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-[#8A6A74]">
                Kode Undangan
              </p>
              <p className="font-display text-xl font-semibold tracking-[0.22em] text-[#3A232B]">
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
          <DeviceMobile size={20} weight="duotone" className="text-[#F26A8D] shrink-0" />
          <h3 className="font-display text-base font-semibold text-[#3A232B]">
            Add to Home Screen (Safari iOS)
          </h3>
        </div>
        <p className="text-xs text-[#8A6A74] leading-relaxed">
          Supaya PinDate terasa seperti aplikasi native dan bebas bar alamat di iPhone:
        </p>
        <ol className="space-y-2 text-xs text-[#6E505A]">
          <li className="flex items-start gap-2.5 rounded-2xl bg-[#FFF7FA] p-3">
            <Export size={17} weight="duotone" className="shrink-0 mt-0.5 text-[#F26A8D]" />
            <span>
              1. Buka PinDate di <strong className="text-[#3A232B]">Safari</strong>, lalu ketuk ikon <strong className="text-[#3A232B]">Share</strong> di bagian bawah layar.
            </span>
          </li>
          <li className="flex items-start gap-2.5 rounded-2xl bg-[#FFF7FA] p-3">
            <PlusSquare size={17} weight="duotone" className="shrink-0 mt-0.5 text-[#F26A8D]" />
            <span>
              2. Gulir ke bawah dan pilih <strong className="text-[#3A232B]">Add to Home Screen</strong>.
            </span>
          </li>
          <li className="flex items-start gap-2.5 rounded-2xl bg-[#FFF7FA] p-3">
            <DeviceMobile size={17} weight="duotone" className="shrink-0 mt-0.5 text-[#F26A8D]" />
            <span>
              3. Ketuk <strong className="text-[#3A232B]">Add</strong> di pojok kanan atas. Ikon PinDate langsung muncul di layar utama!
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
