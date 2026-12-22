import type { ReactNode } from 'react';
import {
  BookmarkSimple,
  DiceFive,
  MapPin,
  MapTrifold,
  Path,
  Plus,
  UserCircle,
} from '@phosphor-icons/react';
import { SpaceSwitcher } from '../space/SpaceSwitcher.tsx';

export type AppTab = 'wishlist' | 'maps' | 'itinerary' | 'gacha' | 'profile';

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
      <header className="sticky top-0 z-30 border-b-2 border-espresso bg-cream px-3.5 pb-3 safe-top flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-espresso bg-pink shadow-sticker">
            <MapPin size={20} weight="duotone" className="text-espresso" />
          </div>
          <span className="font-display text-base font-bold text-espresso">
            PinDate
          </span>
        </div>

        <div className="flex items-center gap-1.5 min-w-0">
          <SpaceSwitcher />
          <button
            type="button"
            onClick={() => onTabChange('profile')}
            aria-label="Profil"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-espresso cursor-pointer sticker-press ${
              activeTab === 'profile' ? 'bg-sage shadow-sticker-dark' : 'bg-cream-soft shadow-sticker'
            }`}
          >
            <UserCircle size={20} weight="duotone" className="text-espresso" />
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 pt-4 pb-28">{children}</main>

      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 border-t-2 border-espresso bg-cream px-2 pt-2 safe-bottom"
      >
        <div className="grid grid-cols-5 items-center gap-1">
          <button
            type="button"
            onClick={() => onTabChange('wishlist')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 font-display text-[11px] font-semibold cursor-pointer transition ${
              activeTab === 'wishlist'
                ? 'bg-butter/80 border-2 border-espresso text-espresso'
                : 'border-2 border-transparent text-espresso/65'
            }`}
          >
            <BookmarkSimple size={20} weight="duotone" />
            <span>Wishlist</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('maps')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 font-display text-[11px] font-semibold cursor-pointer transition ${
              activeTab === 'maps'
                ? 'bg-sage/80 border-2 border-espresso text-espresso'
                : 'border-2 border-transparent text-espresso/65'
            }`}
          >
            <MapTrifold size={20} weight="duotone" />
            <span>Maps</span>
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={onPasteClick}
              aria-label="+ Tempel Link"
              title="+ Tempel Link"
              className="flex h-13 w-13 items-center justify-center rounded-2xl border-2 border-espresso bg-pink text-espresso shadow-sticker-dark sticker-press cursor-pointer -mt-5"
            >
              <Plus size={26} weight="bold" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onTabChange('itinerary')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 font-display text-[11px] font-semibold cursor-pointer transition ${
              activeTab === 'itinerary'
                ? 'bg-sand/90 border-2 border-espresso text-espresso'
                : 'border-2 border-transparent text-espresso/65'
            }`}
          >
            <Path size={20} weight="duotone" />
            <span>Rute</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('gacha')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 font-display text-[11px] font-semibold cursor-pointer transition ${
              activeTab === 'gacha'
                ? 'bg-pink/80 border-2 border-espresso text-espresso'
                : 'border-2 border-transparent text-espresso/65'
            }`}
          >
            <DiceFive size={20} weight="duotone" />
            <span>Gacha</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
