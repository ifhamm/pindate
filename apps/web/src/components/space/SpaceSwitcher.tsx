import { useState } from 'react';
import {
  CaretDown,
  CheckCircle,
  Copy,
  Key,
  Plus,
  UsersThree,
} from '@phosphor-icons/react';
import { useSpaces } from '../../contexts/SpaceContext.tsx';
import {
  BottomSheet,
  StickerBadge,
  StickerButton,
} from '../ui/StickerPrimitives.tsx';
import { SpaceModal, type SpaceModalMode } from './SpaceModal.tsx';

export function SpaceSwitcher() {
  const { memberships, activeSpace, selectSpace } = useSpaces();
  const [listOpen, setListOpen] = useState(false);
  const [modalMode, setModalMode] = useState<SpaceModalMode | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleCopyCode(spaceId: string, code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(spaceId);
      window.setTimeout(() => setCopiedId((prev) => (prev === spaceId ? null : prev)), 1800);
    } catch {
      // Abaikan jika izin clipboard tidak tersedia.
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setListOpen(true)}
        className="inline-flex max-w-[62%] items-center gap-1.5 rounded-full border-2 border-espresso bg-butter px-3 py-1.5 font-display text-xs font-semibold text-espresso shadow-sticker sticker-press cursor-pointer"
      >
        <UsersThree size={16} weight="duotone" className="shrink-0" />
        <span className="truncate">{activeSpace?.name ?? 'Pilih Space'}</span>
        <CaretDown size={14} weight="duotone" className="shrink-0" />
      </button>

      <BottomSheet
        open={listOpen}
        onClose={() => setListOpen(false)}
        title="Pilih Space Aktif"
      >
        <div className="space-y-3">
          {memberships.map(({ space, role }) => {
            const isActive = space.id === activeSpace?.id;
            return (
              <div
                key={space.id}
                onClick={() => {
                  selectSpace(space.id);
                  setListOpen(false);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    selectSpace(space.id);
                    setListOpen(false);
                  }
                }}
                className={`rounded-2xl border-2 border-espresso p-3.5 cursor-pointer transition ${
                  isActive ? 'bg-butter/60 shadow-sticker-dark' : 'bg-cream-soft'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-display text-sm font-bold text-espresso">
                        {space.name}
                      </span>
                      {isActive ? (
                        <CheckCircle size={16} weight="duotone" className="shrink-0 text-espresso" />
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StickerBadge tone={role === 'owner' ? 'pink' : 'sage'}>
                        {role === 'owner' ? 'Owner' : 'Member'}
                      </StickerBadge>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleCopyCode(space.id, space.invite_code);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border-2 border-espresso bg-cream px-2 py-0.5 text-[11px] font-bold tracking-wider text-espresso cursor-pointer"
                      >
                        <Copy size={12} weight="duotone" />
                        {copiedId === space.id ? 'Tersalin!' : space.invite_code}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <StickerButton
              type="button"
              variant="sage"
              size="md"
              onClick={() => {
                setListOpen(false);
                setModalMode('create');
              }}
            >
              <Plus size={16} weight="duotone" />
              Buat Space
            </StickerButton>
            <StickerButton
              type="button"
              variant="cream"
              size="md"
              onClick={() => {
                setListOpen(false);
                setModalMode('join');
              }}
            >
              <Key size={16} weight="duotone" />
              Gabung Space
            </StickerButton>
          </div>
        </div>
      </BottomSheet>

      <SpaceModal
        open={modalMode !== null}
        mode={modalMode ?? 'create'}
        onClose={() => setModalMode(null)}
      />
    </>
  );
}
