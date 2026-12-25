import { useState } from 'react';
import { CaretDown, CheckCircle, Copy, Key, Plus } from '@phosphor-icons/react';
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
      window.setTimeout(
        () => setCopiedId((prev) => (prev === spaceId ? null : prev)),
        1800
      );
    } catch {
      // Abaikan jika izin clipboard tidak tersedia.
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setListOpen(true)}
        className="inline-flex min-w-0 max-w-[165px] items-center gap-1.5 rounded-full border border-[#EFE6E2] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-[#2D1F22] shadow-paper-sm hover:bg-[#F9F5F2] transition-colors cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E85D7A]"
        />
        <span className="truncate">{activeSpace?.name ?? 'Pilih Space'}</span>
        <CaretDown size={11} weight="bold" className="shrink-0 text-[#7E686C]" />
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
                className={`rounded-2xl border p-3.5 cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-[#FFF0F4] border-[#E85D7A]/40'
                    : 'bg-[#F9F5F2] border-[#EFE6E2] hover:border-[#E85D7A]/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-[#2D1F22]">
                        {space.name}
                      </span>
                      {isActive ? (
                        <CheckCircle
                          size={16}
                          weight="fill"
                          className="shrink-0 text-[#E85D7A]"
                        />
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
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#EFE6E2] bg-white px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-[#6E5B5F] hover:bg-[#FFF0F4] hover:text-[#C8405D] cursor-pointer transition-colors"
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
              variant="pink"
              size="md"
              onClick={() => {
                setListOpen(false);
                setModalMode('create');
              }}
            >
              <Plus size={16} weight="bold" />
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
