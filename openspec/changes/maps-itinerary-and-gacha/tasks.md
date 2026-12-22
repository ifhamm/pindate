# Tasks

## 1. Fase 1: Skema Database Lokasi & Itinerary (Supabase)

- [x] 1.1 Buat file migrasi `supabase/migrations/0002_maps_itinerary.sql` yang menambahkan kolom lokasi (`place_name`, `address`, `latitude`, `longitude`, `google_maps_url`) + partial index `items_space_coords_idx` pada `public.items`, serta membuat tabel `public.itineraries` (dengan `unique (id, space_id)`) dan `public.itinerary_stops` (dengan composite FK `(itinerary_id, space_id)`), trigger `updated_at`, kebijakan RLS `(select private.is_space_member(space_id))`, dan publikasi `supabase_realtime`, lalu terapkan ke proyek Supabase `qmeamqtmlhwchhclecnj` dan verifikasi via `list_tables` bahwa RLS aktif di semua tabel baru
- [x] 1.2 Perbarui tipe domain di `apps/web/src/types.ts` (kolom lokasi pada `WishlistItem`, interface `Itinerary`, `ItineraryStop`, dan `PlaceCandidate`) serta verifikasi `npm run typecheck:web` lulus tanpa error

## 2. Fase 2: Backend API Pencarian Tempat & Resolver Google Maps (Hono Worker)

- [x] 2.1 Implementasikan modul `apps/api/src/lib/places.ts` untuk pencarian nama tempat ke Nominatim OpenStreetMap (header `User-Agent` resmi, `Accept-Language: id,en`, timeout 5 detik, normalisasi maksimal 5 kandidat) serta caching ringan, lalu verifikasi dengan unit test menggunakan mock `fetchImpl`
- [x] 2.2 Implementasikan modul `apps/api/src/lib/maps-resolver.ts` untuk validasi allowlist anti-SSRF domain Google Maps (`maps.app.goo.gl`, `goo.gl/maps`, `maps.google.com`, `google.com/maps`), penelusuran redirect manual (maks 5 hop), ekstraksi koordinat (`!3d...!4d...`, `?q=lat,lng`, `/@lat,lng`) & nama tempat (`/maps/place/...`), serta fallback geocoding dan *graceful fallback* (`fallback: true`), lalu verifikasi unit test menolak domain non-Google-Maps/redirect berbahaya dan mengekstrak berbagai format URL Google Maps
- [x] 2.3 Daftarkan endpoint terautentikasi `GET /api/places/search` dan `POST /api/resolve-maps` di `apps/api/src/app.ts` serta jalankan `npm run typecheck:api` dan `npm test --workspace=apps/api` hingga seluruh test lulus

## 3. Fase 3: Input Lokasi Item & Tab Peta Interaktif + GPS (Leaflet PWA)

- [x] 3.1 Pasang dependensi `leaflet` dan `@types/leaflet` pada `apps/web`, buat utility geospasial `apps/web/src/lib/geo.ts` (`haversineDistanceKm`, `formatDistance`, `buildGoogleMapsPlaceUrl`, `buildGoogleMapsDirectionsUrl`), dan verifikasi akurasi perhitungan jarak serta URL multi-stop Google Maps melalui unit test `apps/web/src/lib/geo.test.ts`
- [x] 3.2 Buat hook `apps/web/src/hooks/useGeolocation.ts` (`navigator.geolocation` dengan penanganan status izin/loading/error yang ramah) serta fungsi klien API di `apps/web/src/lib/api.ts` untuk `searchPlaces` dan `resolveGoogleMapsLink`
- [x] 3.3 Bangun komponen `LocationPicker` (cari nama tempat, tempel link Google Maps, dan *tap-to-pin* pada pratinjau peta mini Leaflet) lalu integrasikan ke `SaveItemModal`, `ItemDetailModal`, dan badge lokasi pada `ItemCard`, serta verifikasi tidak ada warna `#000000`
- [x] 3.4 Bangun komponen peta Leaflet bergaya Soft Sticker (`StickerMap` dengan tile CARTO Voyager dan custom `L.divIcon` emoji kategori) serta layar `MapsView` (filter kategori/status, tombol `Lokasi Saya`, penanda GPS pengguna, label jarak dari pengguna, kartu preview bawah, dan tombol buka Google Maps), lalu verifikasi `npm run typecheck:web` dan `npm test --workspace=apps/web` lulus

## 4. Fase 4: Multi-Stop Itinerary, Mesin Game Gacha & Deployment

- [x] 4.1 Bangun hook `apps/web/src/hooks/useSpaceItineraries.ts` (CRUD `itineraries` & `itinerary_stops` + langganan Supabase Realtime ter-scope ke `space_id` aktif beserta pembersihan channel) dan layar `ItineraryView` (buat/hapus jadwal harian, tambah stop dari Wishlist atau titik custom, atur jam `time_slot`, geser urutan naik/turun, centang `is_visited`, peta mini garis rute bernomor + estimasi jarak antar-stop, dan tombol `Buka Rute di Google Maps`)
- [x] 4.2 Bangun layar `GachaView` bergaya Mesin Kapsul Soft Sticker dengan dua mode sumber (`Dari Wishlist` berfilter kategori + chip radius jarak GPS `Semua` / `≤ 3 km` / `≤ 5 km` / `≤ 10 km`, serta `Pilihan Cepat` untuk input opsi teks dadakan), animasi kocok/jatuh kapsul, dan kartu hasil undian lengkap dengan aksi `Tarik Lagi`, `Tambah ke Itinerary`, `Jadwalkan`, dan `Buka Lokasi/Link`
- [x] 4.3 Perbarui `AppShell.tsx` dan `App.tsx` menjadi navigasi 4 tab bawah (`Wishlist`, `Maps`, tombol tengah `+`, `Itinerary`, `Gacha`) + tombol avatar `Profil` di header kanan, dengan *lazy-loading* komponen peta agar muatan awal tetap ringan
- [x] 4.4 Jalankan pemeriksaan menyeluruh (`npm run typecheck`, `npm test --workspace=apps/api`, `npm test --workspace=apps/web`, pengecekan tanpa `#000000`, dan `npm run build`) lalu deploy `apps/api` ke Cloudflare Workers dan `apps/web` ke Cloudflare Pages serta verifikasi endpoint live merespons HTTP `200`

## Workflow follow-up

- Setelah semua fase selesai diverifikasi di live environment, sinkronkan delta spec dan arsipkan perubahan `maps-itinerary-and-gacha` menggunakan `openspec archive`.
