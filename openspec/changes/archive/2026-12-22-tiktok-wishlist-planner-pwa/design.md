# Design

## Context

Proyek ini adalah aplikasi greenfield mobile-first PWA untuk menyimpan dan merencanakan tautan konten **TikTok dan Instagram** (Reels, Post, Carousel, Share Link) secara kolaboratif (lihat [proposal.md](./proposal.md) untuk motivasi dan daftar capability).

Lingkungan workspace saat ini (`d:\Date`) menggunakan Windows, Node.js `v24.13.0`, dan `npm` `11.6.2` (`pnpm` belum terpasang). Target deployment adalah layanan free-tier: Cloudflare Pages (frontend), Cloudflare Workers (backend API), dan Supabase (PostgreSQL, Auth, Realtime).

## Goals / Non-Goals

**Goals:**
- Menyediakan struktur monorepo sederhana berbasis `npm workspaces` (`apps/web`, `apps/api`) dan folder migrasi database (`supabase/migrations`).
- Memastikan seluruh kontrak API, validasi autentikasi, dan kebijakan RLS aman sejak Fase 1.
- Memastikan PWA mendukung input cepat lintas platform (1-Tap Paste untuk iOS/universal dan `share_target` untuk Android).
- Mengikuti praktik terbaik Supabase PostgreSQL (indeks RLS, `(select auth.uid())`, `SECURITY DEFINER` terbatas dengan `set search_path = ''`) dan Cloudflare Workers (`compatibility_date` terbaru, `observability.enabled` dan `observability.traces.enabled`).

**Non-Goals:**
- Tidak membangun scraper agresif, headless browser, atau unduhan video (hanya resolusi redirect + TikTok oEmbed publik + *best-effort* Open Graph Instagram + fallback manual tanpa kredensial Meta App).
- Tidak membangun sistem notifikasi push pada iterasi awal.
- Tidak membangun aplikasi native iOS/Android terpisah (fokus murni pada PWA).

## Decisions

### 1. Monorepo dengan `npm workspaces`
- **Keputusan:** Menggunakan `npm workspaces` di root `package.json` dengan dua paket aplikasi: `apps/web` (frontend Vite/React PWA) dan `apps/api` (Hono.js Cloudflare Worker), plus `supabase/migrations/0001_init_schema.sql`.
- **Alasan:** `npm` v11.6.2 sudah tersedia di lingkungan lokal tanpa instalasi tambahan, dan pemisahan `apps/web` serta `apps/api` mempermudah deployment terpisah ke Cloudflare Pages dan Cloudflare Workers.
- **Alternatif:** `pnpm` monorepo (tidak dipilih karena `pnpm` belum terpasang di mesin ini); single-repo frontend+Pages Functions (kurang sesuai permintaan backend Hono terpisah di Cloudflare Workers).

### 2. Frontend PWA (`apps/web`)
- **Keputusan:** React + TypeScript + Vite + Tailwind CSS + `vite-plugin-pwa` + `@phosphor-icons/react` + `@supabase/supabase-js`.
- **Manifest & Share Target:** Konfigurasi `vite-plugin-pwa` dengan `registerType: 'autoUpdate'`, `display: 'standalone'`, `theme_color: '#FFFDF7'`, `background_color: '#FAF6F0'`, dan `share_target` (`action: '/share'`, `method: 'GET'`, `params: { title: 'title', text: 'text', url: 'url' }`).
- **Routing ringan:** Menangani path `/share` di level aplikasi SPA (dengan `_redirects` Cloudflare Pages `/* /index.html 200`) agar PWA langsung mengekstrak parameter share dan menyimpan sementara ke `sessionStorage` jika pengguna belum login.
- **Ikon & Aset PWA:** Menyediakan ikon SVG/PNG yang diperlukan agar manifest valid dan `apple-touch-icon` terdeteksi di Safari iOS.

### 3. Backend API Hono di Cloudflare Workers (`apps/api`)
- **Keputusan:** Menggunakan Hono.js + Wrangler dengan `wrangler.jsonc` (`compatibility_date: "2026-12-22"`, `observability: { enabled: true, traces: { enabled: true } }`).
- **Validasi JWT Supabase:** Middleware auth memverifikasi token Bearer dari header `Authorization` dengan memanggil endpoint Supabase Auth (`/auth/v1/user` memakai `SUPABASE_URL` & `SUPABASE_ANON_KEY`) agar kompatibel dengan rotasi kunci maupun algoritma penandatanganan terbaru tanpa bergantung pada secret JWT statis.
- **Anti-SSRF Redirect Resolver & Dual-Platform Metadata (`POST /api/resolve-link`):**
  1. Deteksi platform dan validasi URL awal: hanya izinkan skema `https:` serta hostname TikTok (`tiktok.com`, `*.tiktok.com`) atau Instagram (`instagram.com`, `*.instagram.com`, `instagr.am`).
  2. Ikuti redirect secara manual (`redirect: 'manual'`, maksimal 5 hop) dan validasi ulang setiap header `Location` terhadap allowlist domain yang sama (mencakup short link `vt.tiktok.com`/`vm.tiktok.com` dan share link `instagr.am`/`/share/...`).
  3. **Jika TikTok:** panggil `https://www.tiktok.com/oembed?url=<canonical_url>` dengan `AbortSignal.timeout(5000)`.
  4. **Jika Instagram:** lakukan fetch *best-effort* (`AbortSignal.timeout(5000)`) ke canonical URL dan parse meta tag Open Graph (`og:title`, `og:description`, `og:image`). Tidak menggunakan Instagram oEmbed karena mewajibkan Meta App/token berizin.
  5. Jika ekstraksi gagal, terkena login wall, rate-limit, atau timeout, kembalikan HTTP `200` dengan `{ platform, original_url, canonical_url, title: null, author_name: null, thumbnail_url: null, fallback: true }`.
- **CORS:** Middleware `cors()` Hono dengan daftar origin dari variabel lingkungan `ALLOWED_ORIGINS` (default lokal `http://localhost:5173`).

### 4. Skema Database, RLS & RPC Supabase
- **Tabel Utama (`public`):**
  1. `profiles`: `id` (UUID PK FK `auth.users(id)` ON DELETE CASCADE), `display_name` (text), `avatar_url` (text nullable), `created_at` (timestamptz default `now()`).
  2. `spaces`: `id` (UUID PK default `gen_random_uuid()`), `name` (text not null), `invite_code` (text unique not null, check panjang 6 huruf besar tanpa karakter ambigu), `created_by` (UUID FK `profiles(id)`), `created_at` (timestamptz default `now()`).
  3. `space_members`: `space_id` (UUID FK `spaces(id)` ON DELETE CASCADE), `user_id` (UUID FK `profiles(id)` ON DELETE CASCADE), `role` (text not null check in `('owner','member')`), `joined_at` (timestamptz default `now()`), PK `(space_id, user_id)`.
  4. `items`: `id` (UUID PK default `gen_random_uuid()`), `space_id` (UUID FK `spaces(id)` ON DELETE CASCADE), `added_by` (UUID FK `profiles(id)` ON DELETE SET NULL), `platform` (text not null default `'tiktok'`, check in `('tiktok','instagram')`), `original_url` (text not null), `canonical_url` (text nullable), `title` (text not null), `author_name` (text nullable), `thumbnail_url` (text nullable), `category` (text not null default `'lainnya'`, check in `('kuliner','date','nonton','kado','lainnya')`), `status` (text not null default `'wishlist'`, check in `('wishlist','planned','done')`), `planned_date` (date nullable), `notes` (text nullable), `rating` (int nullable check between 1 and 5), `review` (text nullable), `created_at` (timestamptz default `now()`), `updated_at` (timestamptz default `now()`).
- **Helper Keanggotaan Anti-Rekursi (`private` schema):**
  - `private.is_space_member(p_space_id uuid)` bertipe `SECURITY DEFINER`, `set search_path = ''`, memeriksa `exists (select 1 from public.space_members where space_id = p_space_id and user_id = (select auth.uid()))`.
  - Mencegah rekursi tak terbatas saat mengevaluasi RLS pada `space_members`, `spaces`, dan `items`.
- **RPC Aman untuk Space:**
  - `public.create_space(p_name text)`: memastikan `(select auth.uid()) is not null`, menghasilkan `invite_code` acak unik 6 karakter (alfabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, retry bila tabrakan), insert ke `spaces` dan `space_members` (`owner`) dalam satu transaksi.
  - `public.join_space_by_invite_code(p_invite_code text)`: memastikan `(select auth.uid()) is not null`, menormalisasi kode (`upper(trim(...))`), mencari Space secara aman tanpa membuka `SELECT` publik pada `spaces`, dan insert ke `space_members` (`member`, idempoten jika sudah tergabung).
- **Performa RLS & Indeks:**
  - Semua policy RLS membungkus `auth.uid()` dalam `(select auth.uid())` agar di-cache per statement.
  - Indeks: `space_members_user_space_idx (user_id, space_id)`, `items_space_status_category_idx (space_id, status, category)`, `items_space_created_at_idx (space_id, created_at desc)`, serta indeks unik bawaan `spaces(invite_code)`.
- **Triggers & Realtime:**
  - Trigger `on_auth_user_created` (`after insert on auth.users`) memanggil `private.handle_new_user()` untuk membuat baris `profiles` otomatis.
  - Trigger `set_items_updated_at` (`before update on public.items`) memperbarui `updated_at = now()`.
  - Publikasi Realtime: `alter publication supabase_realtime add table public.items;`.

### 5. Penyelarasan dengan Soft Sticker Aesthetic
- Mendefinisikan custom theme tokens Tailwind (`cream`, `cream-soft`, `espresso`, `pink`, `sage`, `butter`, `sand`) dan font family (`font-display: Fredoka`, `font-body: Nunito`).
- Tidak menggunakan `#000000` di mana pun pada UI token.

## Risks / Trade-offs

- **TikTok oEmbed rate-limit / login wall Instagram / URL thumbnail kedaluwarsa** → Instagram sering membatasi fetch HTML dari IP datacenter (Cloudflare Workers) atau mewajibkan login. Backend mengembalikan `fallback: true` secara graceful sehingga pengguna tetap bisa menyimpan tautan dengan judul manual; frontend memasang handler `onError` untuk menampilkan placeholder stiker estetik sesuai kategori dan platform.
- **Pembatasan Clipboard API di iOS Safari** → `navigator.clipboard.readText()` hanya dijalankan langsung di dalam event handler klik pengguna; jika ditolak/gagal, modal input manual dengan `autoFocus` langsung dibuka tanpa langkah tambahan.
- **Akses `share_target` sebelum login** → URL share disimpan sementara di `sessionStorage` lalu otomatis dipulihkan setelah proses autentikasi selesai.
- **Validasi JWT via `/auth/v1/user` menambah 1 round-trip ringan ke Supabase** → Diterima demi keamanan dan kompatibilitas rotasi kunci pada skala free-tier; dapat dioptimalkan ke verifikasi JWKS lokal di Cloudflare Worker jika trafik meningkat.

## Migration Plan

1. Terapkan `supabase/migrations/0001_init_schema.sql` melalui Supabase SQL Editor atau Supabase CLI (`supabase db push`) pada proyek Supabase target.
2. Deploy `apps/api` ke Cloudflare Workers dengan secrets `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `ALLOWED_ORIGINS`.
3. Deploy `apps/web` ke Cloudflare Pages dengan environment variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, dan `VITE_API_BASE_URL`.
4. Aktifkan provider Email/Password dan Google OAuth di dashboard Supabase Auth serta daftarkan redirect URL Cloudflare Pages.
