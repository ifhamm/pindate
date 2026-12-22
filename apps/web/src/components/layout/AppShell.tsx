import type { ReactNode } from 'react';
import {
  BookmarkSimple,
  ClipboardText,
  MapPin,
  UserCircle,
} from '@phosphor-icons/react';
import { SpaceSwitcher } from '../space/SpaceSwitcher.tsx';

export type AppTab = 'wishlist' | 'profile';

interface AppShellProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onPasteClick: () => void;
  children: ReactNode;
}

export function AppShell({
  activeTab,
  onTabChange,
  onPasteClick,
  children,
}: AppShellProps) {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-cream-soft flex flex-col">
      <header className="sticky top-0 z-30 border-b-2 border-espresso bg-cream px-4 pb-3 safe-top flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-espresso bg-pink shadow-sticker">
            <MapPin size={20} weight="duotone" className="text-espresso" />
          </div>
          <span className="font-display text-lg font-bold text-espresso">
            PinDate
          </span>
        </div>

        <SpaceSwitcher />
      </header>

      <main className="flex-1 px-4 pt-4 pb-28">{children}</main>

      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 border-t-2 border-espresso bg-cream px-3 pt-2.5 safe-bottom"
      >
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <button
            type="button"
            onClick={() => onTabChange('wishlist')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 font-display text-xs font-semibold cursor-pointer transition ${
              activeTab === 'wishlist'
                ? 'bg-butter/70 border-2 border-espresso text-espresso'
                : 'border-2 border-transparent text-espresso/65'
            }`}
          >
            <BookmarkSimple size={22} weight="duotone" />
            <span>Wishlist</span>
          </button>

          <button
            type="button"
            onClick={onPasteClick}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl border-2 border-espresso bg-pink px-3.5 py-3 font-display text-sm font-bold text-espresso shadow-sticker-dark sticker-press cursor-pointer -mt-5 whitespace-nowrap"
          >
            <ClipboardText size={20} weight="duotone" />
            <span>+ Tempel Link</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('profile')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 font-display text-xs font-semibold cursor-pointer transition ${
              activeTab === 'profile'
                ? 'bg-sage/70 border-2 border-espresso text-espresso'
                : 'border-2 border-transparent text-espresso/65'
            }`}
          >
            <UserCircle size={22} weight="duotone" />
            <span>Profil</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
