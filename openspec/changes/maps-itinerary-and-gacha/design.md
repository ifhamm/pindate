# Design

## Context

PinDate saat ini sudah berjalan live di Cloudflare Pages (`apps/web`), Cloudflare Workers (`apps/api` Hono), dan Supabase PostgreSQL (`ifhamm's Project`: `pindate_profiles`, `spaces`, `space_members`, `items`). Lihat [proposal.md](./proposal.md) untuk motivasi penambahan fitur **Maps**, **Multi-Stop Itinerary**, dan **Games (Gacha)**.

Batasan utama arsitektur tetap sama: **100% Free-Tier Friendly (\$0)** tanpa memerlukan kartu kredit atau Google Cloud Billing, ringan di perangkat mobile (Android & Safari iOS Add to Home Screen), dan konsisten dengan estetika **Soft Sticker** (tanpa `#000000`).

## Goals / Non-Goals

**Goals:**
- Menyediakan peta interaktif ringan berbasis Leaflet + OpenStreetMap/CARTO tiles dengan pin stiker kustom dan posisi GPS pengguna.
- Memudahkan input lokasi tanpa ribet: pengguna cukup cari nama tempat, tempel link share Google Maps (`maps.app.goo.gl` / `google.com/maps`), atau ketuk peta.
- Menyediakan skema `itineraries` dan `itinerary_stops` yang cepat untuk RLS & Supabase Realtime (tanpa join berat di policy RLS).
- Menghadirkan layar permainan **Gacha** bergaya mesin kapsul stiker yang mendukung filter jarak terdekat (*Near Me*) dan mode pilihan cepat dadakan.

**Non-Goals:**
- Tidak membangun mesin navigasi *turn-by-turn* di dalam PWA; garis di peta memakai garis urutan titik (*ordered polyline*) + jarak *Haversine*, sedangkan navigasi jalan raya diserahkan ke deep-link multi-stop Google Maps.
- Tidak melacak atau menyimpan posisi GPS live pengguna ke database Supabase (koordinat GPS pengguna hanya diproses lokal di memori browser demi privasi dan hemat kuota).

## Decisions

### 1. Engine Peta: Leaflet + CARTO Voyager / OpenStreetMap Tiles
- **Keputusan:** Menggunakan `leaflet` (`^1.9.4`) secara langsung melalui wrapper komponen React ringan buatan sendiri (tanpa ketergantungan peer React 18/19 dari `react-leaflet`) dipadukan dengan tile gratis CARTO Voyager (`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png`, atribusi OSM & CARTO).
- **Alasan:**
  - CARTO Voyager punya warna hangat-pastel yang jauh lebih menyatu dengan palet **Soft Sticker** dibanding tile OSM standar yang kontras tajam, dan gratis untuk penggunaan non-enterprise ringan.
  - Wrapper Leaflet langsung di React (`useRef` + `useEffect`) menghindari konflik peer dependency React 19 serta memberi kontrol penuh untuk `L.divIcon` berbentuk stiker bulat ber-border `#3D312A` + emoji kategori (`🍜`, `☕`, `🎬`, `🛍️`, `✨`) dan pin bernomor Itinerary (`1`, `2`, `3`).
- **Alternatif:** Google Maps JS API (ditolak karena butuh akun billing); MapLibre GL JS (bundle jauh lebih besar ~250 kB gzip dibanding Leaflet ~42 kB gzip).

### 2. Hybrid Place Resolution di Backend Hono (`apps/api`)
- **Pencarian Nama Tempat (`GET /api/places/search?q=...&lat=...&lon=...`):**
  - Diproteksi `requireSupabaseAuth`.
  - Memanggil Nominatim OpenStreetMap (`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&q=...`) dengan header wajib `User-Agent: PinDatePWA/1.0 (+https://pindate.pages.dev)` dan `Accept-Language: id,en`, timeout 5 detik.
  - Menggunakan Cloudflare Workers `caches.default` (TTL 24 jam per query ternormalisasi) agar hemat request dan mematuhi kebijakan penggunaan wajar Nominatim (maks 1 req/detik).
- **Resolver Link Google Maps (`POST /api/resolve-maps`):**
  - Diproteksi `requireSupabaseAuth`.
  - Anti-SSRF redirect resolver (`redirect: 'manual'`, maks 5 hop) dengan allowlist ketat: hanya skema `https:` pada `maps.app.goo.gl`, `goo.gl` (path `/maps*`), `maps.google.com`, dan `google.com` / `www.google.com` (path `/maps*`).
  - Parser URL mengekstrak koordinat dengan prioritas:
    1. Pin presisi `!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)` (koordinat tempat sebenarnya di Google Maps, bukan sekadar titik tengah kamera `@lat,lng`).
    2. Query koordinat `[?&](?:q|query|ll|destination|daddr)=(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)`.
    3. Viewport kamera `/@(-?\d+\.\d+),(-?\d+\.\d+)`.
  - Mengekstrak nama tempat dari `/maps/place/([^/@?]+)` atau parameter `?q=<nama>`. Bila URL hasil redirect hanya berisi nama tempat tanpa angka koordinat (umum pada link share mobile tertentu), server otomatis menjalankan 1x fallback pencarian ke fungsi Nominatim di atas.
  - Bila tetap gagal, mengembalikan HTTP `200` `{ ok: true, fallback: true, google_maps_url, place_name, latitude: null, longitude: null }`.

### 3. Desain Skema Database `0002_maps_itinerary.sql`
- **Perluasan `public.items`:**
  - Menambah kolom nullable: `place_name text`, `address text`, `latitude double precision`, `longitude double precision`, `google_maps_url text` dengan constraint rentang latitude `[-90, 90]` dan longitude `[-180, 180]`.
  - Partial index: `items_space_coords_idx on public.items (space_id) where latitude is not null and longitude is not null`.
- **Tabel `public.itineraries` & `public.itinerary_stops`:**
  - `itineraries`: `id`, `space_id`, `created_by` (FK `pindate_profiles`), `title`, `trip_date`, `notes`, `created_at`, `updated_at`, serta constraint `unique (id, space_id)`.
  - `itinerary_stops`: menyimpan `itinerary_id`, **denormalisasi `space_id`**, serta composite foreign key `(itinerary_id, space_id) references public.itineraries (id, space_id) on delete cascade`.
  - **Alasan denormalisasi `space_id` + composite FK:**
    1. Policy RLS pada `itinerary_stops` cukup memanggil `(select private.is_space_member(space_id))` tanpa subquery join ke `itineraries`.
    2. Langganan Supabase Realtime di frontend cukup memfilter `filter: space_id=eq.${spaceId}` untuk menerima seluruh perubahan stop di Space aktif dalam satu channel ringan.
    3. Composite FK menjamin secara matematis di level Postgres bahwa sebuah stop tidak mungkin menunjuk `itinerary_id` milik Space lain.

### 4. Rumus Jarak & Ekspor Multi-Stop Google Maps
- **Jarak Lokal:** Utility murni `haversineDistanceKm(a, b)` menghitung jarak lurus permukaan bumi untuk:
  - Badge jarak pengguna ke tempat (`"1.2 km dari kamu"`).
  - Estimasi jarak antar-stop berurutan di Itinerary (`"↳ 850 m ke titik berikutnya"`).
  - Filter radius pada Mesin Gacha (`≤ 3 km`, `≤ 5 km`, `≤ 10 km`).
- **Deep-Link Multi-Stop Google Maps:**
  - Menghasilkan URL `https://www.google.com/maps/dir/?api=1&destination=<last_lat>,<last_lng>&waypoints=<stop1>|<stop2>|...&travelmode=driving` (dengan `origin=<user_lat>,<user_lng>` bila GPS aktif, atau `origin=<stop1>` bila GPS tidak aktif).

### 5. Desain Mesin Kapsul Gacha & Tata Letak Navigasi
- **Navigasi Mobile-First:**
  - Header kanan menampilkan `SpaceSwitcher` + tombol avatar **Profil** (`36x36px`, border `#3D312A`).
  - Bottom bar menampilkan 5 slot ramah jempol: `Wishlist`, `Maps`, tombol tengah `+` (1-Tap Paste), `Itinerary`, dan `Gacha`.
- **Mesin Kapsul Gacha (`GachaView`):**
  - Visual mesin kapsul stiker (kubah kaca berisi bola-bola kapsul warna pastel `#FFB5C2`, `#B8D8BA`, `#FFE599`, `#E8D5C4` yang berguncang saat tuas ditarik, lalu 1 kapsul jatuh & terbuka menampilkan hadiah).
  - Dua tab sumber undian: **Dari Wishlist** (filter kategori + chip radius GPS) dan **Pilihan Cepat** (chip input teks bebas yang disimpan ringan di `localStorage` agar praktis dipakai berulang).

## Risks / Trade-offs

- **Rate-limit Nominatim OpenStreetMap (maks 1 req/detik)** → Dimitigasi dengan debounce pencarian 450 ms + tombol cari eksplisit di frontend, header `User-Agent` resmi, dan caching 24 jam via Cloudflare Workers Cache API di `apps/api`.
- **Format URL Google Maps yang beragam di Android/iOS** → Dimitigasi dengan mengikuti redirect `maps.app.goo.gl`, mendukung 3 pola regex koordinat berbeda + ekstraksi `/maps/place/` dengan fallback geocoding Nominatim, serta fallback pin manual di peta.
- **Izin GPS ditolak di Safari iOS / browser in-app** → Seluruh fitur peta, itinerary, dan gacha non-radius tetap berfungsi normal; filter radius & tombol *Lokasi Saya* menampilkan pesan bantuan ramah cara mengaktifkan izin lokasi.
- **Penambahan CSS & JS Leaflet pada bundle PWA** → Leaflet hanya berukuran ~42 kB gzip dan dapat di-*lazy-load* (`React.lazy`) saat pengguna membuka tab Maps/Itinerary atau picker lokasi agar *initial load* tab Wishlist tetap instan.

## Migration Plan

1. Terapkan migrasi `supabase/migrations/0002_maps_itinerary.sql` ke proyek Supabase `qmeamqtmlhwchhclecnj` (`ifhamm's Project`) dan verifikasi RLS aktif pada `itineraries` serta `itinerary_stops`.
2. Deploy pembaruan `apps/api` (`GET /api/places/search` & `POST /api/resolve-maps`) ke Cloudflare Workers (`pindate-api`).
3. Build dan deploy pembaruan `apps/web` ke Cloudflare Pages (`pindate.pages.dev`).
