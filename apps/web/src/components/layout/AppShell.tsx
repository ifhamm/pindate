import type { ReactNode } from 'react';
import {
  BookmarkSimple,
  DiceFive,
  MapTrifold,
  Path,
  Plus,
  PokerChip,
  UserCircle,
} from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext.tsx';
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
  const { user, profile } = useAuth();
  const displayName = profile?.display_name ?? user?.email?.split('@')[0] ?? '';
  const initial = displayName.trim().charAt(0).toUpperCase();

  return (
    <div className="mx-auto min-h-dvh w-full max-w-md flex flex-col">
      <header className="sticky top-0 z-30 bg-[#FDFBF7]/92 backdrop-blur-md border-b border-[#EFE6E2]/80 px-4 py-2.5 safe-top flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <img
            src="/pwa-192x192.svg?v=2"
            alt=""
            aria-hidden="true"
            className="h-8 w-8 rounded-[10px] shrink-0"
          />
          <span className="text-[17px] font-extrabold tracking-[-0.025em] text-[#2D1F22] leading-tight">
            PinDate
          </span>
        </div>

        <div className="min-w-0 flex-1 flex justify-center">
          <SpaceSwitcher />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onTabChange('gacha')}
            aria-label="Gacha Ide Kencan"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF0F4] text-[#E85D7A] hover:bg-[#FFE3EB] cursor-pointer transition-colors ${
              activeTab === 'gacha' ? 'ring-2 ring-[#E85D7A]/40' : ''
            }`}
          >
            <PokerChip
              size={17}
              weight={activeTab === 'gacha' ? 'fill' : 'duotone'}
            />
          </button>

          <button
            type="button"
            onClick={() => onTabChange('profile')}
            aria-label="Profil"
            className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
              activeTab === 'profile'
                ? 'bg-[#FFF0F4] border-[#E85D7A]/60 text-[#C8405D] ring-2 ring-[#E85D7A]/20'
                : 'bg-[#F9F5F2] border-[#EFE6E2] text-[#2D1F22] hover:bg-white'
            }`}
          >
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={displayName || 'Profil'}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-cover"
              />
            ) : initial ? (
              initial
            ) : (
              <UserCircle
                size={18}
                weight={activeTab === 'profile' ? 'fill' : 'duotone'}
              />
            )}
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
