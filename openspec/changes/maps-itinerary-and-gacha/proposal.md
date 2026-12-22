# Proposal

## Why

Menyimpan tautan rekomendasi TikTok dan Instagram di wishlist belum menjawab pertanyaan saat benar-benar akan berangkat: *"Tempatnya di sebelah mana dari posisi saya sekarang, urutannya ke mana dulu biar searah, dan kalau masih bingung pilih yang mana?"*. Perubahan ini menambahkan peta lokasi interaktif (dengan GPS pengguna), penyusun *itinerary* multi-stop kolaboratif, serta layar permainan *Gacha* bergaya Soft Sticker — tetap 100% gratis tanpa API key berbayar.

## What Changes

- **Penyematan Lokasi Tempat pada Item (100% Free-Tier):** Menambahkan data lokasi opsional (`place_name`, `address`, `latitude`, `longitude`, `google_maps_url`) pada item melalui pencarian nama tempat (OpenStreetMap Nominatim via backend proxy), tempel link Google Maps (`maps.app.goo.gl` / `google.com/maps` via resolver anti-SSRF), atau ketuk pin langsung di peta.
- **Tab Maps Interaktif & Posisi GPS Saya:** Menambahkan tampilan peta interaktif berbasis Leaflet + OpenStreetMap/CARTO dengan pin stiker emoji kategori, tombol **"Lokasi Saya"** (`navigator.geolocation`), perhitungan jarak lurus (*Haversine*) dari posisi pengguna ke tiap tempat, filter kategori/status di atas peta, kartu preview bawah, dan tombol navigasi ke Google Maps.
- **Tab Multi-Stop Itinerary Kolaboratif:** Memungkinkan anggota Space menyusun jadwal jalan/date per hari atau sesi dengan daftar pemberhentian berurutan (*stops*), jam kunjungan, catatan per titik, checklist sudah dikunjungi, estimasi jarak antar-titik, garis rute bernomor di peta, sinkronisasi real-time antar anggota Space, serta tombol **"Buka Rute di Google Maps"** multi-titik.
- **Tab Games (Mesin Kapsul / Roda Gacha):** Menyediakan permainan gacha interaktif bergaya Soft Sticker untuk mengacak item wishlist dengan filter kategori dan **filter radius terdekat dari lokasi GPS pengguna** (`≤ 3 km`, `≤ 5 km`, `≤ 10 km`, atau `Semua Jarak`), ditambah input opsi cepat (*pilihan manual*) saat bingung memilih sesuatu secara spontan.
- **Pembaruan Navigasi Mobile-First:** Memperluas bottom navigation menjadi 4 tab utama (`Wishlist`, `Maps`, `+`, `Itinerary`, `Gacha`) dan memindahkan akses `Profil` ke tombol avatar ringkas di bagian kanan header.

## Capabilities

### New Capabilities
- `interactive-places-map`: Penyematan koordinat lokasi pada item (via pencarian nama tempat, ekstraksi link Google Maps, atau pin manual) serta tampilan peta interaktif dengan posisi GPS pengguna dan perhitungan jarak.
- `multi-stop-itinerary`: Penyusunan dan sinkronisasi real-time jadwal perjalanan multi-titik dalam Space lengkap dengan jam kunjungan, jarak antar-titik, garis rute pada peta, dan ekspor rute multi-stop ke Google Maps.
- `gacha-decision-game`: Permainan mesin gacha interaktif untuk mengacak pilihan dari daftar wishlist (dengan filter kategori & radius jarak terdekat dari GPS pengguna) maupun daftar pilihan dadakan.

### Modified Capabilities
<!-- Perubahan bersifat aditif; seluruh 5 capability utama eksisting tetap berlaku tanpa perubahan kontrak requirement. -->

## Impact

- **Database (`supabase/migrations/0002_maps_itinerary.sql`):** Menambah kolom lokasi pada `public.items`, serta membuat tabel `public.itineraries` dan `public.itinerary_stops` lengkap dengan indeks, kebijakan RLS `private.is_space_member`, trigger `updated_at`, dan publikasi `supabase_realtime`.
- **Backend API (`apps/api`):** Menambah endpoint terautentikasi `GET /api/places/search` (proxy Nominatim OSM ramah kebijakan `User-Agent`) dan `POST /api/resolve-maps` (anti-SSRF redirect & ekstraktor koordinat link Google Maps).
- **Frontend PWA (`apps/web`):** Menambah paket ringan `leaflet` & `@types/leaflet`, komponen `LocationPicker`, `MapsView`, `ItineraryView`, `GachaView`, hook `useGeolocation` & `useSpaceItineraries`, serta pembaruan `AppShell` dan modal item.
- **Biaya Infrastruktur:** Tetap **\$0 / 100% Free-Tier** (tanpa Google Maps Cloud Billing, tanpa kredensial berbayar).
