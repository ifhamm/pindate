import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  CheckCircle,
  Copy,
  DeviceMobile,
  Export,
  Key,
  Plus,
  PlusSquare,
  SignOut,
  Trash,
  UsersThree,
  WarningCircle,
} from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { useSpaces } from '../../contexts/SpaceContext.tsx';
import { prepareAvatarBlob } from '../../lib/avatar.ts';
import { supabase } from '../../lib/supabase.ts';
import { SpaceModal, type SpaceModalMode } from '../space/SpaceModal.tsx';
import {
  StickerBadge,
  StickerButton,
  StickerCard,
  StickerInput,
} from '../ui/StickerPrimitives.tsx';

const AVATAR_BUCKET = 'pindate-avatars';

function extractStoragePath(publicUrl: string | null | undefined): string | null {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  const raw = publicUrl.slice(idx + marker.length).split('?')[0];
  return raw ? decodeURIComponent(raw) : null;
}

export function ProfileView() {
  const { user, profile, signOut, updateProfile } = useAuth();
  const { activeSpace, activeRole } = useSpaces();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [copied, setCopied] = useState(false);
  const [modalMode, setModalMode] = useState<SpaceModalMode | null>(null);

  const displayName =
    profile?.display_name?.trim() || user?.email?.split('@')[0] || 'Pengguna';
  const initial = displayName.charAt(0).toUpperCase();

  useEffect(() => {
    setNameInput(profile?.display_name ?? user?.email?.split('@')[0] ?? '');
  }, [profile?.display_name, user?.email]);

  const trimmedInput = nameInput.trim();
  const currentSavedName = (profile?.display_name ?? '').trim();
  const canSaveName =
    trimmedInput.length > 0 && trimmedInput !== currentSavedName && !savingName;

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

  async function handleSaveName(e: FormEvent) {
    e.preventDefault();
    if (!canSaveName) return;

    setProfileMessage(null);
    setSavingName(true);
    try {
      const res = await updateProfile({ display_name: trimmedInput });
      if (res.error) {
        setProfileMessage({ type: 'error', text: res.error });
      } else {
        setProfileMessage({
          type: 'success',
          text: 'Nama profil berhasil disimpan!',
        });
      }
    } finally {
      setSavingName(false);
    }
  }

  async function handlePhotoSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !supabase || !user) return;

    setProfileMessage(null);
    setUploadingPhoto(true);
    try {
      const prepared = await prepareAvatarBlob(file);
      const oldPath = extractStoragePath(profile?.avatar_url);
      const newPath = `${user.id}/avatar-${Date.now()}.${prepared.ext}`;

      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(newPath, prepared.blob, {
          contentType: prepared.contentType,
          cacheControl: '31536000',
          upsert: true,
        });

      if (uploadError) {
        setProfileMessage({ type: 'error', text: uploadError.message });
        return;
      }

      const { data: urlData } = supabase.storage
        .from(AVATAR_BUCKET)
        .getPublicUrl(newPath);

      const res = await updateProfile({ avatar_url: urlData.publicUrl });
      if (res.error) {
        setProfileMessage({ type: 'error', text: res.error });
        return;
      }

      // Bersihkan file lama milik user sendiri secara best-effort
      if (oldPath && oldPath !== newPath && oldPath.startsWith(`${user.id}/`)) {
        void supabase.storage.from(AVATAR_BUCKET).remove([oldPath]);
      }

      setProfileMessage({
        type: 'success',
        text: 'Foto profil berhasil diperbarui!',
      });
    } catch (err) {
      setProfileMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal mengunggah foto profil.',
      });
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleRemovePhoto() {
    if (!supabase || !user || !profile?.avatar_url) return;

    setProfileMessage(null);
    setRemovingPhoto(true);
    try {
      const oldPath = extractStoragePath(profile.avatar_url);
      const res = await updateProfile({ avatar_url: null });
      if (res.error) {
        setProfileMessage({ type: 'error', text: res.error });
        return;
      }

      if (oldPath && oldPath.startsWith(`${user.id}/`)) {
        void supabase.storage.from(AVATAR_BUCKET).remove([oldPath]);
      }

      setProfileMessage({
        type: 'success',
        text: 'Foto profil berhasil dihapus.',
      });
    } finally {
      setRemovingPhoto(false);
    }
  }

  return (
    <div className="space-y-4">
      <StickerCard className="p-5 space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              aria-label="Ganti foto profil"
              className="group relative h-[72px] w-[72px] rounded-2xl overflow-hidden bg-[#FFF0F4] border border-[#EFE6E2] flex items-center justify-center cursor-pointer disabled:opacity-60"
            >
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-2xl font-bold text-[#C8405D]">
                  {initial}
                </span>
              )}
              <span className="absolute inset-0 bg-[#2D1F22]/0 group-hover:bg-[#2D1F22]/20 transition-colors" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              aria-label="Pilih foto profil"
              className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#E85D7A] text-white border-2 border-white shadow-paper-sm hover:bg-[#D94B69] cursor-pointer transition-colors disabled:opacity-60"
            >
              <Camera size={13} weight="fill" />
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handlePhotoSelected(e)}
              className="hidden"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div>
              <h2 className="truncate text-lg font-bold tracking-[-0.025em] text-[#2D1F22]">
                {displayName}
              </h2>
              <p className="truncate text-xs text-[#7E686C]">
                {user?.email ?? ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <StickerButton
                type="button"
                variant="pink"
                size="sm"
                loading={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera size={13} weight="duotone" />
                {uploadingPhoto ? 'Mengunggah...' : 'Ganti Foto'}
              </StickerButton>

              {profile?.avatar_url ? (
                <StickerButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={removingPhoto}
                  onClick={() => void handleRemovePhoto()}
                >
                  <Trash size={13} weight="duotone" />
                  Hapus Foto
                </StickerButton>
              ) : null}
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveName} className="pt-3 border-t border-[#EFE6E2] space-y-2.5">
          <label
            htmlFor="profile-display-name"
            className="text-[11.5px] font-semibold text-[#7E686C]"
          >
            Nama Panggilan
          </label>
          <div className="flex items-center gap-2">
            <StickerInput
              id="profile-display-name"
              type="text"
              placeholder="Nama kamu..."
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              maxLength={50}
              required
            />
            <StickerButton
              type="submit"
              variant="tactile"
              size="md"
              loading={savingName}
              disabled={!canSaveName}
              className="shrink-0"
            >
              Simpan Nama
            </StickerButton>
          </div>
        </form>

        {profileMessage ? (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 ${
              profileMessage.type === 'success'
                ? 'bg-[#EAF7F0] text-[#2F7D57]'
                : 'bg-[#FFF0F4] text-[#C8405D]'
            }`}
          >
            {profileMessage.type === 'success' ? (
              <CheckCircle size={16} weight="fill" className="shrink-0" />
            ) : (
              <WarningCircle size={16} weight="duotone" className="shrink-0" />
            )}
            <span>{profileMessage.text}</span>
          </div>
        ) : null}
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
