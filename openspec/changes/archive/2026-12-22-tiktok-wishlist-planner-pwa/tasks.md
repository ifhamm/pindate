# Tasks

## 1. Fase 1: Fondasi Monorepo, Konfigurasi PWA & Skema Supabase

- [x] 1.1 Buat konfigurasi monorepo root `package.json` (npm workspaces untuk `apps/web` dan `apps/api`), `.gitignore`, serta `README.md` ringkas dan verifikasi file root tersedia
- [x] 1.2 Scaffold `apps/web` (React, TypeScript, Vite, Tailwind CSS, `vite-plugin-pwa`, `@phosphor-icons/react`, `@supabase/supabase-js`) dengan konfigurasi manifest `share_target` (`/share`, `GET`, `title`/`text`/`url`), ikon PWA, `_redirects` Cloudflare Pages, `.env.example`, dan meta tag iOS (`apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `viewport-fit=cover`) lalu verifikasi `apps/web/vite.config.ts` dan `apps/web/index.html` valid
- [x] 1.3 Scaffold `apps/api` (Hono.js, Cloudflare Workers, `wrangler.jsonc` dengan `compatibility_date: "2026-12-22"` serta `observability.enabled` & `observability.traces.enabled` bernilai `true`), `.dev.vars.example`, dan route health check dasar lalu verifikasi struktur file dan skrip TypeScript siap
- [x] 1.4 Buat migrasi database `supabase/migrations/0001_init_schema.sql` berisi tabel `profiles`, `spaces`, `space_members`, `items` (termasuk kolom `platform` `'tiktok' | 'instagram'`), constraint platform/kategori/status/rating, indeks performa & RLS, helper `private.is_space_member` (`SECURITY DEFINER`, `set search_path = ''`), RPC `public.create_space` dan `public.join_space_by_invite_code`, trigger `handle_new_user` dan `set_updated_at`, kebijakan RLS dengan `(select auth.uid())`, serta aktivasi `supabase_realtime` pada `public.items` lalu verifikasi sintaks SQL dan kelengkapan seluruh kebijakan
- [x] 1.5 Jalankan `npm install` dan verifikasi build/typecheck awal `apps/web` dan `apps/api` berhasil tanpa error

## 2. Fase 2: Backend Hono API (Dual-Platform Resolver & Auth)

- [x] 2.1 Implementasikan middleware CORS (`ALLOWED_ORIGINS`) dan validasi Bearer JWT Supabase (melalui `/auth/v1/user`) di `apps/api` serta verifikasi request tanpa token atau token tidak valid ditolak dengan HTTP `401`
- [x] 2.2 Implementasikan utility deteksi platform & validasi host anti-SSRF untuk TikTok (`tiktok.com`, `*.tiktok.com`) dan Instagram (`instagram.com`, `*.instagram.com`, `instagr.am`, skema `https:`) serta resolver redirect short/share link (`vt.tiktok.com`, `vm.tiktok.com`, `instagr.am`, `/share/`, `redirect: 'manual'`, maksimal 5 hop) dan verifikasi unit test menolak domain di luar allowlist maupun redirect berbahaya
- [x] 2.3 Implementasikan endpoint `POST /api/resolve-link` yang memanggil TikTok oEmbed untuk tautan `tiktok` dan *best-effort* Open Graph parser untuk tautan `instagram` (keduanya timeout 5 detik) serta mengembalikan *graceful fallback* (`HTTP 200`, `fallback: true`) saat gagal/login wall/rate-limited/timeout, lalu verifikasi dengan automated test untuk skenario sukses TikTok, sukses & fallback Instagram, fallback TikTok, auth 401, domain ditolak 400, dan preflight CORS
- [x] 2.4 Jalankan `wrangler types` serta typecheck dan test suite `apps/api` lalu verifikasi semua lolos

## 3. Fase 3: Soft Sticker Design System, Auth & Manajemen Space

- [x] 3.1 Konfigurasikan token warna Soft Sticker (`#FFFDF7`, `#FAF6F0`, `#3D312A`, `#FFB5C2`, `#B8D8BA`, `#FFE599`, `#E8D5C4`), Google Fonts (`Fredoka` & `Nunito`), dan komponen dasar bergaya stiker (`rounded-3xl`, `border-2 border-[#3D312A]`, offset shadow, Phosphor `duotone`) lalu verifikasi tidak ada token `#000000` pada stylesheet
- [x] 3.2 Implementasikan klien Supabase, konteks autentikasi, dan layar Login/Daftar (Email/Password & Google OAuth) serta verifikasi alur sesi login/logout berjalan dan menangani redirect URL OAuth
- [x] 3.3 Implementasikan manajemen Space (buat Space via RPC `create_space`, gabung Space via RPC `join_space_by_invite_code`, salin `invite_code` 6 karakter, dan switcher Space aktif di header) serta verifikasi state Space aktif tersimpan dan error kode tidak valid tampil ramah
- [x] 3.4 Bangun layout mobile-first dengan navigasi bawah (`env(safe-area-inset-bottom)`), header Space switcher, dan halaman Profil lengkap dengan panduan mini "Add to Home Screen" di Safari iOS lalu verifikasi tampilan responsif mobile dan build `apps/web` lulus

## 4. Fase 4: Fitur Inti, Pipeline, Randomizer & Realtime Sync

- [x] 4.1 Implementasikan utility ekstraksi regex URL TikTok & Instagram (mendukung `tiktok.com`, `vt.tiktok.com`, `vm.tiktok.com`, `instagram.com/reel/`, `/reels/`, `/p/`, `/tv/`, `/share/`, `instagr.am`) dan tombol 1-Tap Paste (`+ Tempel Link`) di area jempol yang memanggil `navigator.clipboard.readText()` dengan fallback langsung ke bottom-sheet modal berinput auto-focus saat izin ditolak/tidak didukung, serta verifikasi dengan unit test regex untuk berbagai format teks clipboard TikTok dan Instagram
- [x] 4.2 Implementasikan handler rute `/share` untuk menerima parameter Android `share_target` (`title`, `text`, `url`), mengekstrak URL TikTok atau Instagram, menyimpannya sementara di `sessionStorage` bila user belum login, dan otomatis membuka modal simpan item setelah siap
- [x] 4.3 Implementasikan kartu item Soft Sticker dengan badge platform (`TikTok` / `Instagram`) dan fallback thumbnail estetik (`onError` / thumbnail kosong) sesuai kategori & platform, form simpan/edit item yang terintegrasi dengan `POST /api/resolve-link` (termasuk input judul manual saat `fallback: true`), serta pipeline status (`wishlist`, `planned` + `planned_date` + `notes`, `done` + `rating` 1–5 + `review`)
- [x] 4.4 Implementasikan filter cepat berdasarkan status dan kategori emoji bawaan (`🍜 Kuliner`, `☕ Date/Nongkrong`, `🎬 Nonton`, `🛍️ Kado/Barang`, `✨ Lainnya`) serta fitur pengacak "Bingung mau ke mana?" dengan modal pop-up beranimasi dan penanganan state kosong yang ramah
- [x] 4.5 Hubungkan langganan Supabase Realtime pada tabel `items` yang ter-scope ke Space aktif (beserta pembersihan channel saat ganti Space/unmount) lalu jalankan typecheck, unit test, dan production build monorepo (`apps/web` + `apps/api`) dan verifikasi seluruh pemeriksaan lulus

## Workflow follow-up

- Jalankan implementasi bertahap mulai dari Fase 1 dan tunggu konfirmasi pengguna sebelum berpindah ke fase berikutnya.
- Setelah semua fase selesai dan diuji terhadap proyek Supabase & Cloudflare target, arsipkan perubahan OpenSpec ini.
