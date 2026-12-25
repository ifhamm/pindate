import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { CircleNotch } from '@phosphor-icons/react';
import { AuthScreen } from './components/auth/AuthScreen.tsx';
import { GachaView } from './components/gacha/GachaView.tsx';
import { ItemDetailModal } from './components/items/ItemDetailModal.tsx';
import { SaveItemModal } from './components/items/SaveItemModal.tsx';
import { WishlistView } from './components/items/WishlistView.tsx';
import { AppShell, type AppTab } from './components/layout/AppShell.tsx';
import { ProfileView } from './components/profile/ProfileView.tsx';
import { EmptySpaceOnboarding } from './components/space/EmptySpaceOnboarding.tsx';
import {
  BottomSheet,
  StickerButton,
  StickerInput,
} from './components/ui/StickerPrimitives.tsx';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { SpaceProvider, useSpaces } from './contexts/SpaceContext.tsx';
import { useGeolocation } from './hooks/useGeolocation.ts';
import { useSpaceItineraries } from './hooks/useSpaceItineraries.ts';
import { useSpaceItems } from './hooks/useSpaceItems.ts';
import { extractSupportedLink } from './lib/link-parser.ts';
import { consumePendingSharedUrl } from './lib/share-target.ts';
import type { ItemStatus, WishlistItem } from './types.ts';

const LazyMapsView = lazy(() => import('./components/maps/MapsView.tsx'));
const LazyItineraryView = lazy(
  () => import('./components/itinerary/ItineraryView.tsx')
);

function LoadingScreen({ label }: { label: string }) {
  return (
    <main className="min-h-dvh stationery-canvas flex flex-col items-center justify-center gap-3 px-6">
      <CircleNotch size={34} weight="bold" className="text-[#E85D7A] animate-spin" />
      <p className="text-sm font-semibold text-[#7E686C]">
        {label}
      </p>
    </main>
  );
}

function TabFallback() {
  return (
    <div className="h-56 rounded-[18px] border border-[#EFE6E2] bg-white shadow-paper flex items-center justify-center">
      <CircleNotch size={28} weight="bold" className="text-[#E85D7A] animate-spin" />
    </div>
  );
}

function AuthenticatedApp() {
  const { user } = useAuth();
  const { activeSpace, loading: spacesLoading } = useSpaces();
  const {
    items,
    reviewsByItemId,
    loading: itemsLoading,
    error: itemsError,
    upsertLocalItem,
    removeLocalItem,
    upsertReview,
    deleteReview,
  } = useSpaceItems(activeSpace?.id ?? null);

  const geo = useGeolocation();
  const itinState = useSpaceItineraries(
    activeSpace?.id ?? null,
    user?.id ?? null
  );

  const [activeTab, setActiveTab] = useState<AppTab>('wishlist');
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveInitialUrl, setSaveInitialUrl] = useState('');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [selectedItem, setSelectedItem] = useState<WishlistItem | null>(null);
  const [detailStatusOverride, setDetailStatusOverride] =
    useState<ItemStatus | null>(null);

  const [quickItinItem, setQuickItinItem] = useState<WishlistItem | null>(null);
  const [quickItinTitle, setQuickItinTitle] = useState('');
  const [quickItinSaving, setQuickItinSaving] = useState(false);

  useEffect(() => {
    if (!activeSpace) return;
    const pending = consumePendingSharedUrl();
    if (pending) {
      setActiveTab('wishlist');
      setSaveInitialUrl(pending);
      setSaveNotice('Tautan diterima dari Share Sheet! Cek detailnya lalu simpan.');
      setSaveModalOpen(true);
    }
  }, [activeSpace]);

  const handlePasteClick = useCallback(async () => {
    setSaveNotice(null);

    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      setSaveInitialUrl('');
      setSaveNotice('Browser tidak mendukung baca clipboard otomatis. Tempel link di bawah ya!');
      setSaveModalOpen(true);
      return;
    }

    try {
      const text = await navigator.clipboard.readText();
      const parsed = extractSupportedLink(text);
      if (parsed) {
        setSaveInitialUrl(parsed.url);
        setSaveNotice(null);
      } else {
        setSaveInitialUrl('');
        setSaveNotice(
          'Belum menemukan link TikTok atau Instagram di clipboard. Tempel manual di bawah ya!'
        );
      }
      setSaveModalOpen(true);
    } catch {
      setSaveInitialUrl('');
      setSaveNotice('Izin clipboard ditolak. Tempel link TikTok/Instagram secara manual di bawah ya!');
      setSaveModalOpen(true);
    }
  }, []);

  async function handleAssignItemToItinerary(itineraryId: string) {
    if (!quickItinItem) return;
    setQuickItinSaving(true);
    try {
      await itinState.addStop({
        itinerary_id: itineraryId,
        item_id: quickItinItem.id,
        place_name: quickItinItem.place_name ?? quickItinItem.title,
        latitude: quickItinItem.latitude,
        longitude: quickItinItem.longitude,
        google_maps_url: quickItinItem.google_maps_url,
      });
      setQuickItinItem(null);
      setActiveTab('itinerary');
    } finally {
      setQuickItinSaving(false);
    }
  }

  async function handleQuickCreateAndAssign() {
    if (!quickItinItem || !quickItinTitle.trim()) return;
    setQuickItinSaving(true);
    try {
      const created = await itinState.createItinerary({
        title: quickItinTitle.trim(),
      });
      if (created.data) {
        await itinState.addStop({
          itinerary_id: created.data.id,
          item_id: quickItinItem.id,
          place_name: quickItinItem.place_name ?? quickItinItem.title,
          latitude: quickItinItem.latitude,
          longitude: quickItinItem.longitude,
          google_maps_url: quickItinItem.google_maps_url,
        });
        setQuickItinTitle('');
        setQuickItinItem(null);
        setActiveTab('itinerary');
      }
    } finally {
      setQuickItinSaving(false);
    }
  }

  if (spacesLoading) {
    return <LoadingScreen label="Memuat Space kamu..." />;
  }

  if (!activeSpace) {
    return <EmptySpaceOnboarding />;
  }

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onPasteClick={() => void handlePasteClick()}
    >
      {activeTab === 'profile' ? (
        <ProfileView />
      ) : activeTab === 'maps' ? (
        <Suspense fallback={<TabFallback />}>
          <LazyMapsView
            items={items}
            userCoords={geo.coords}
            geoLoading={geo.loading}
            geoError={geo.error}
            onRequestLocation={geo.requestLocation}
            onSelectItem={(item) => {
              setDetailStatusOverride(null);
              setSelectedItem(item);
            }}
            onAddToItinerary={(item) => setQuickItinItem(item)}
            onItemUpdated={(item) => upsertLocalItem(item)}
          />
        </Suspense>
      ) : activeTab === 'itinerary' ? (
        <Suspense fallback={<TabFallback />}>
          <LazyItineraryView
            itineraries={itinState.itineraries}
            stops={itinState.stops}
            items={items}
            loading={itinState.loading}
            error={itinState.error}
            userCoords={geo.coords}
            onCreateItinerary={itinState.createItinerary}
            onDeleteItinerary={itinState.deleteItinerary}
            onAddStop={itinState.addStop}
            onToggleVisited={itinState.toggleVisited}
            onMoveStop={itinState.moveStop}
            onDeleteStop={itinState.deleteStop}
          />
        </Suspense>
      ) : activeTab === 'gacha' ? (
        <GachaView
          items={items}
          userCoords={geo.coords}
          geoLoading={geo.loading}
          geoError={geo.error}
          onRequestLocation={geo.requestLocation}
          onSelectItem={(item) => {
            setDetailStatusOverride(null);
            setSelectedItem(item);
          }}
          onPlanItem={(item) => {
            setDetailStatusOverride('planned');
            setSelectedItem(item);
          }}
          onAddToItinerary={(item) => setQuickItinItem(item)}
        />
      ) : (
        <WishlistView
          items={items}
          reviewsByItemId={reviewsByItemId}
          loading={itemsLoading}
          error={itemsError}
          onSelectItem={(item) => {
            setDetailStatusOverride(null);
            setSelectedItem(item);
          }}
          onPlanItem={(item) => {
            setDetailStatusOverride('planned');
            setSelectedItem(item);
          }}
          onPasteClick={() => void handlePasteClick()}
        />
      )}

      <SaveItemModal
        open={saveModalOpen}
        spaceId={activeSpace.id}
        initialUrl={saveInitialUrl}
        initialNotice={saveNotice}
        userCoords={geo.coords}
        onClose={() => setSaveModalOpen(false)}
        onSaved={(item) => upsertLocalItem(item)}
        onUpsertReview={upsertReview}
      />

      <ItemDetailModal
        item={selectedItem}
        reviews={selectedItem ? reviewsByItemId[selectedItem.id] ?? [] : []}
        initialStatusOverride={detailStatusOverride}
        userCoords={geo.coords}
        onClose={() => {
          setSelectedItem(null);
          setDetailStatusOverride(null);
        }}
        onUpdated={(item) => upsertLocalItem(item)}
        onDeleted={(id) => removeLocalItem(id)}
        onUpsertReview={upsertReview}
        onDeleteReview={deleteReview}
      />

      <BottomSheet
        open={Boolean(quickItinItem)}
        onClose={() => setQuickItinItem(null)}
        title="Masukkan ke Itinerary"
      >
        <div className="space-y-4">
          {quickItinItem ? (
            <p className="text-xs text-[#7E686C]">
              Item:{' '}
              <span className="font-semibold text-[#2D1F22]">
                {quickItinItem.title}
              </span>
            </p>
          ) : null}

          {itinState.itineraries.length > 0 ? (
            <div className="space-y-2">
              {itinState.itineraries.map((itin) => (
                <StickerButton
                  key={itin.id}
                  type="button"
                  variant="cream"
                  size="md"
                  loading={quickItinSaving}
                  onClick={() => void handleAssignItemToItinerary(itin.id)}
                  className="w-full justify-start"
                >
                  {itin.title}
                </StickerButton>
              ))}
            </div>
          ) : null}

          <div className="pt-3 border-t border-[#EFE6E2] space-y-2">
            <p className="text-xs font-medium text-[#7E686C]">
              Atau buat Itinerary baru:
            </p>
            <div className="flex gap-2">
              <StickerInput
                type="text"
                placeholder="Nama Itinerary baru"
                value={quickItinTitle}
                onChange={(e) => setQuickItinTitle(e.target.value)}
              />
              <StickerButton
                type="button"
                variant="tactile"
                size="md"
                loading={quickItinSaving}
                onClick={() => void handleQuickCreateAndAssign()}
                className="shrink-0"
              >
                Buat
              </StickerButton>
            </div>
          </div>
        </div>
      </BottomSheet>
    </AppShell>
  );
}

function AppRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen label="Menyiapkan PinDate..." />;
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <SpaceProvider>
      <AuthenticatedApp />
    </SpaceProvider>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}

export default App;
