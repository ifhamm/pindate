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
    <div className="mx-auto min-h-dvh w-full max-w-md flex flex-col">
      <header className="sticky top-0 z-30 bg-[#FDFBF7]/90 backdrop-blur-md border-b border-[#EFE6E2]/80 px-4 pt-3 pb-2 safe-top flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 flex flex-col">
          <div className="flex items-center gap-1.5">
            <MapPin
              size={16}
              weight="fill"
              className="text-[#E85D7A] shrink-0"
              aria-hidden="true"
            />
            <span className="text-[17px] font-extrabold tracking-[-0.025em] text-[#2D1F22] leading-tight">
              PinDate
            </span>
          </div>
          <div className="mt-0.5 min-w-0 flex">
            <SpaceSwitcher />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onTabChange('gacha')}
            aria-label="Gacha Ide Kencan"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border cursor-pointer transition-colors ${
              activeTab === 'gacha'
                ? 'bg-[#FFF0F4] border-[#E85D7A]/40 text-[#E85D7A]'
                : 'bg-white border-[#EFE6E2] text-[#7E686C] hover:text-[#2D1F22]'
            }`}
          >
            <DiceFive
              size={18}
              weight={activeTab === 'gacha' ? 'fill' : 'duotone'}
            />
          </button>

          <button
            type="button"
            onClick={() => onTabChange('profile')}
            aria-label="Profil"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border cursor-pointer transition-colors ${
              activeTab === 'profile'
                ? 'bg-[#FFF0F4] border-[#E85D7A]/40 text-[#E85D7A]'
                : 'bg-white border-[#EFE6E2] text-[#7E686C] hover:text-[#2D1F22]'
            }`}
          >
            <UserCircle
              size={19}
              weight={activeTab === 'profile' ? 'fill' : 'duotone'}
            />
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-x-clip px-4 pt-3 pb-24">{children}</main>

      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 bg-[#FDFBF7]/95 backdrop-blur-md border-t border-[#EFE6E2] px-2 safe-bottom"
      >
        <div className="grid grid-cols-5 items-center h-16">
          <button
            type="button"
            onClick={() => onTabChange('wishlist')}
            className={`flex flex-col items-center justify-center gap-1 py-1 cursor-pointer transition-colors ${
              activeTab === 'wishlist'
                ? 'text-[#E85D7A] font-semibold'
                : 'text-[#8F7B7F] font-medium hover:text-[#2D1F22]'
            }`}
          >
            <BookmarkSimple
              size={20}
              weight={activeTab === 'wishlist' ? 'fill' : 'duotone'}
            />
            <span className="text-[10.5px] leading-none whitespace-nowrap">
              Wishlist
            </span>
            <span
              aria-hidden="true"
              className={`h-1 w-1 rounded-full transition-colors ${
                activeTab === 'wishlist' ? 'bg-[#E85D7A]' : 'bg-transparent'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onTabChange('maps')}
            className={`flex flex-col items-center justify-center gap-1 py-1 cursor-pointer transition-colors ${
              activeTab === 'maps'
                ? 'text-[#E85D7A] font-semibold'
                : 'text-[#8F7B7F] font-medium hover:text-[#2D1F22]'
            }`}
          >
            <MapTrifold
              size={20}
              weight={activeTab === 'maps' ? 'fill' : 'duotone'}
            />
            <span className="text-[10.5px] leading-none whitespace-nowrap">
              Maps
            </span>
            <span
              aria-hidden="true"
              className={`h-1 w-1 rounded-full transition-colors ${
                activeTab === 'maps' ? 'bg-[#E85D7A]' : 'bg-transparent'
              }`}
            />
          </button>

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={onPasteClick}
              aria-label="Tempel Link Baru"
              title="Tempel Link Baru"
              className="flex h-11 w-11 items-center justify-center rounded-[14px] btn-tactile text-white cursor-pointer"
            >
              <Plus size={22} weight="bold" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onTabChange('itinerary')}
            className={`flex flex-col items-center justify-center gap-1 py-1 cursor-pointer transition-colors ${
              activeTab === 'itinerary'
                ? 'text-[#E85D7A] font-semibold'
                : 'text-[#8F7B7F] font-medium hover:text-[#2D1F22]'
            }`}
          >
            <Path
              size={20}
              weight={activeTab === 'itinerary' ? 'fill' : 'duotone'}
            />
            <span className="text-[10.5px] leading-none whitespace-nowrap">
              Rute
            </span>
            <span
              aria-hidden="true"
              className={`h-1 w-1 rounded-full transition-colors ${
                activeTab === 'itinerary' ? 'bg-[#E85D7A]' : 'bg-transparent'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onTabChange('gacha')}
            className={`flex flex-col items-center justify-center gap-1 py-1 cursor-pointer transition-colors ${
              activeTab === 'gacha'
                ? 'text-[#E85D7A] font-semibold'
                : 'text-[#8F7B7F] font-medium hover:text-[#2D1F22]'
            }`}
          >
            <DiceFive
              size={20}
              weight={activeTab === 'gacha' ? 'fill' : 'duotone'}
            />
            <span className="text-[10.5px] leading-none whitespace-nowrap">
              Gacha
            </span>
            <span
              aria-hidden="true"
              className={`h-1 w-1 rounded-full transition-colors ${
                activeTab === 'gacha' ? 'bg-[#E85D7A]' : 'bg-transparent'
              }`}
            />
          </button>
        </div>
      </nav>
    </div>
  );
}
