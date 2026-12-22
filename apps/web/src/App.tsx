import { useCallback, useEffect, useState } from 'react';
import { AuthScreen } from './components/auth/AuthScreen.tsx';
import { ItemDetailModal } from './components/items/ItemDetailModal.tsx';
import { SaveItemModal } from './components/items/SaveItemModal.tsx';
import { WishlistView } from './components/items/WishlistView.tsx';
import { AppShell, type AppTab } from './components/layout/AppShell.tsx';
import { ProfileView } from './components/profile/ProfileView.tsx';
import { EmptySpaceOnboarding } from './components/space/EmptySpaceOnboarding.tsx';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { SpaceProvider, useSpaces } from './contexts/SpaceContext.tsx';
import { useSpaceItems } from './hooks/useSpaceItems.ts';
import { extractSupportedLink } from './lib/link-parser.ts';
import { consumePendingSharedUrl } from './lib/share-target.ts';
import type { ItemStatus, WishlistItem } from './types.ts';

function LoadingScreen({ label }: { label: string }) {
  return (
    <main className="min-h-dvh bg-cream-soft flex flex-col items-center justify-center gap-3 px-6">
      <div className="h-10 w-10 rounded-full border-4 border-espresso border-t-pink animate-spin" />
      <p className="font-display text-sm font-semibold text-espresso/80">
        {label}
      </p>
    </main>
  );
}

function AuthenticatedApp() {
  const { activeSpace, loading: spacesLoading } = useSpaces();
  const {
    items,
    loading: itemsLoading,
    error: itemsError,
    upsertLocalItem,
    removeLocalItem,
  } = useSpaceItems(activeSpace?.id ?? null);

  const [activeTab, setActiveTab] = useState<AppTab>('wishlist');
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveInitialUrl, setSaveInitialUrl] = useState('');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [selectedItem, setSelectedItem] = useState<WishlistItem | null>(null);
  const [detailStatusOverride, setDetailStatusOverride] =
    useState<ItemStatus | null>(null);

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
    setActiveTab('wishlist');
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
      ) : (
        <WishlistView
          items={items}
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
        onClose={() => setSaveModalOpen(false)}
        onSaved={(item) => upsertLocalItem(item)}
      />

      <ItemDetailModal
        item={selectedItem}
        initialStatusOverride={detailStatusOverride}
        onClose={() => {
          setSelectedItem(null);
          setDetailStatusOverride(null);
        }}
        onUpdated={(item) => upsertLocalItem(item)}
        onDeleted={(id) => removeLocalItem(id)}
      />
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
