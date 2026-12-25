import { useEffect, useState, type FormEvent } from 'react';
import { Key, Sparkle, WarningCircle } from '@phosphor-icons/react';
import { useSpaces } from '../../contexts/SpaceContext.tsx';
import {
  BottomSheet,
  StickerButton,
  StickerInput,
} from '../ui/StickerPrimitives.tsx';

export type SpaceModalMode = 'create' | 'join';

interface SpaceModalProps {
  open: boolean;
  mode: SpaceModalMode;
  onClose: () => void;
}

export function SpaceModal({ open, mode, onClose }: SpaceModalProps) {
  const { createSpace, joinSpace } = useSpaces();
  const [name, setName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setName('');
      setInviteCode('');
    }
  }, [open, mode]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const result =
        mode === 'create'
          ? await createSpace(name)
          : await joinSpace(inviteCode);

      if (result.error) {
        setError(result.error);
      } else {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={mode === 'create' ? 'Buat Space Baru' : 'Gabung ke Space'}
      footer={
        <StickerButton
          type="submit"
          form="space-modal-form"
          variant="tactile"
          size="lg"
          loading={submitting}
          className="w-full rounded-xl py-3"
        >
          {mode === 'create' ? 'Buat Space' : 'Gabung Sekarang'}
        </StickerButton>
      }
    >
      <form id="space-modal-form" onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-[#7E686C] leading-relaxed">
          {mode === 'create'
            ? 'Space bisa dipakai sendiri, berdua dengan pasangan, atau bareng geng kamu.'
            : 'Masukkan kode undangan 6 karakter dari pemilik Space untuk bergabung.'}
        </p>

        {error ? (
          <div className="rounded-xl bg-[#FFF0F4] px-3.5 py-2.5 text-xs font-semibold text-[#C8405D] flex items-start gap-2">
            <WarningCircle size={16} weight="duotone" className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {mode === 'create' ? (
          <div className="space-y-1.5">
            <label className="text-[11.5px] font-semibold text-[#7E686C] flex items-center gap-1.5">
              <Sparkle size={14} weight="fill" className="text-[#E85D7A]" />
              Nama Space
            </label>
            <StickerInput
              type="text"
              placeholder="Contoh: Date Weekend Kita"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              autoFocus
              required
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="text-[11.5px] font-semibold text-[#7E686C] flex items-center gap-1.5">
              <Key size={14} weight="duotone" className="text-[#E85D7A]" />
              Kode Undangan
            </label>
            <StickerInput
              type="text"
              placeholder="AB3K9P"
              value={inviteCode}
              onChange={(e) =>
                setInviteCode(
                  e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
                )
              }
              className="text-center font-bold text-lg tracking-[0.28em] uppercase tabular-nums"
              maxLength={6}
              autoFocus
              required
            />
          </div>
        )}
      </form>
    </BottomSheet>
  );
}
