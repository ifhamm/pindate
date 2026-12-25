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
    <div className="mx-auto min-h-dvh w-full max-w-md bg-[#FFF5F8] flex flex-col">
      <header className="sticky top-0 z-30 bg-[#FFF5F8]/85 backdrop-blur-md border-b border-[#F3DCE4]/60 px-4 pb-3 safe-top flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#FFE2EB] text-[#F26A8D]">
            <MapPin size={20} weight="duotone" />
          </div>
          <span className="font-display text-[17px] font-semibold text-[#3A232B]">
            PinDate
          </span>
        </div>

        <div className="flex items-center gap-2 min-w-0 flex-1 justify-end">
          <SpaceSwitcher />
          <button
            type="button"
            onClick={() => onTabChange('profile')}
            aria-label="Profil"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full cursor-pointer transition-colors ${
              activeTab === 'profile'
                ? 'bg-[#F26A8D] text-white'
                : 'bg-[#FFE2EB]/70 text-[#B83258] hover:bg-[#FFE2EB]'
            }`}
          >
            <UserCircle size={20} weight="duotone" />
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 pt-4 pb-28">{children}</main>

      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 bg-white/95 backdrop-blur-md border-t border-[#F3DCE4] px-2.5 pt-2 safe-bottom"
      >
        <div className="grid grid-cols-5 items-center gap-1">
          <button
            type="button"
            onClick={() => onTabChange('wishlist')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] cursor-pointer transition-colors ${
              activeTab === 'wishlist'
                ? 'bg-[#FFF0F5] text-[#F26A8D] font-semibold'
                : 'text-[#8A6A74] font-medium hover:text-[#3A232B]'
            }`}
          >
            <BookmarkSimple size={20} weight={activeTab === 'wishlist' ? 'fill' : 'duotone'} />
            <span>Wishlist</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('maps')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] cursor-pointer transition-colors ${
              activeTab === 'maps'
                ? 'bg-[#FFF0F5] text-[#F26A8D] font-semibold'
                : 'text-[#8A6A74] font-medium hover:text-[#3A232B]'
            }`}
          >
            <MapTrifold size={20} weight={activeTab === 'maps' ? 'fill' : 'duotone'} />
            <span>Maps</span>
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={onPasteClick}
              aria-label="+ Tempel Link"
              title="+ Tempel Link"
              className="flex h-13 w-13 items-center justify-center rounded-2xl btn-plush text-white cursor-pointer -mt-5"
            >
              <Plus size={24} weight="bold" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onTabChange('itinerary')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] cursor-pointer transition-colors ${
              activeTab === 'itinerary'
                ? 'bg-[#FFF0F5] text-[#F26A8D] font-semibold'
                : 'text-[#8A6A74] font-medium hover:text-[#3A232B]'
            }`}
          >
            <Path size={20} weight={activeTab === 'itinerary' ? 'fill' : 'duotone'} />
            <span>Rute</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('gacha')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] cursor-pointer transition-colors ${
              activeTab === 'gacha'
                ? 'bg-[#FFF0F5] text-[#F26A8D] font-semibold'
                : 'text-[#8A6A74] font-medium hover:text-[#3A232B]'
            }`}
          >
            <DiceFive size={20} weight={activeTab === 'gacha' ? 'fill' : 'duotone'} />
            <span>Gacha</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
