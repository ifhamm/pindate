# Proposal

## Why

Rekomendasi konten dari TikTok maupun Instagram (kuliner, tempat date, film, atau ide kado) sering dibagikan di chat lalu tenggelam dan sulit ditemukan kembali saat dibutuhkan. Proyek ini membangun Progressive Web App (PWA) ringan dan mobile-first yang berfungsi sebagai *shared wishlist* dan *planner* lintas perangkat (Android maupun iOS Safari Add to Home Screen) dengan dukungan multi-user berbasis *Space*.

## What Changes

- Membangun arsitektur monorepo greenfield yang terdiri dari frontend PWA (`apps/web`), backend API Hono di Cloudflare Workers (`apps/api`), dan migrasi database Supabase PostgreSQL (`supabase/migrations`).
- Menyediakan alur input tautan **TikTok & Instagram** (Reels, Post, Carousel, Share Link) lintas platform: tombol 1-Tap Paste (`+ Tempel Link`) dengan ekstraksi regex dan fallback modal manual untuk iOS/universal, serta konfigurasi Android `share_target` di manifest PWA.
- Menyediakan endpoint backend `POST /api/resolve-link` yang memvalidasi JWT Supabase, mendeteksi platform (`tiktok` | `instagram`), mengikuti redirect short link/share link (`vt.tiktok.com`, `vm.tiktok.com`, `instagr.am`, `/share/`) secara aman, mengambil metadata lewat TikTok oEmbed atau *best-effort* Open Graph Instagram, dan menyediakan *graceful fallback* saat gagal.
- Menyimpan atribut `platform` (`tiktok` | `instagram`) pada setiap item dan menampilkan badge serta fallback thumbnail sesuai platform.
- Membangun sistem multi-user berbasis **Space** (buat Space dengan `invite_code` 6 karakter, gabung lewat kode undangan, pindah Space aktif) dengan isolasi RLS ketat dan sinkronisasi *real-time* melalui Supabase Realtime.
- Membangun pipeline status item (`wishlist` -> `planned` -> `done`), kategori dengan emoji, filter cepat, serta fitur pengacak (*randomizer*) "Bingung mau ke mana?" beranimasi pop-up.
- Menerapkan sistem desain **Soft Sticker** yang hangat dan ramah jempol (Warm Cream, Dark Espresso Brown, aksen pastel, `Fredoka` + `Nunito`, Phosphor Icons `duotone`, padding *safe area* iOS, dan panduan *Add to Home Screen* Safari).
- Mengatur implementasi secara bertahap dalam 4 fase: Fase 1 (Fondasi monorepo, PWA config, & skema Supabase), Fase 2 (Backend Hono API), Fase 3 (Design system, Auth, & manajemen Space), dan Fase 4 (Fitur inti, pipeline, randomizer, & Realtime).

## Capabilities

### New Capabilities
- `pwa-input-and-share`: Input tautan TikTok dan Instagram melalui tombol 1-Tap Paste (dengan ekstraksi regex dan fallback manual) serta dukungan Android native Share Sheet lewat `share_target` pada manifest PWA.
- `tiktok-metadata-resolver`: Layanan backend Hono terautentikasi (`POST /api/resolve-link`) untuk mendeteksi platform (`tiktok` | `instagram`), mengonversi short/share link ke canonical URL secara aman (anti-SSRF), mengambil metadata melalui TikTok oEmbed atau *best-effort* Open Graph Instagram, dan mengembalikan fallback saat gagal atau rate-limited.
- `multi-user-spaces-and-realtime`: Autentikasi Supabase (Email/Password & Google OAuth), pembuatan profil otomatis, manajemen Space berbasis kode undangan 6 karakter dengan isolasi RLS ketat, serta sinkronisasi item secara real-time.
- `wishlist-pipeline-and-randomizer`: Pengelolaan status pipeline item (`wishlist`, `planned`, `done`), kategori emoji bawaan, filter status & kategori, serta fitur pemilih acak ("Bingung mau ke mana?").
- `soft-sticker-design-system`: Sistem visual Soft Sticker mobile-first (token warna, tipografi, komponen kartu, fallback thumbnail, navigasi bawah ramah *safe-area* iOS, meta tag iOS PWA, dan panduan Add to Home Screen Safari).

### Modified Capabilities
<!-- Proyek greenfield: belum ada capability eksisting yang berubah. -->

## Impact

- **Struktur Kode Baru:** `package.json` (npm workspaces), `apps/web` (React, TypeScript, Vite, Tailwind CSS, `vite-plugin-pwa`, `@phosphor-icons/react`, `@supabase/supabase-js`), `apps/api` (Hono.js, Cloudflare Workers, `wrangler.jsonc`), dan `supabase/migrations/0001_init_schema.sql`.
- **Target Infrastruktur (Free-Tier Friendly):** Cloudflare Pages (frontend), Cloudflare Workers (backend API), dan Supabase (PostgreSQL, Auth, Realtime).
- **Lingkungan Lokal:** Menggunakan `npm` (v11.6.2) karena `pnpm` belum terpasang di workspace ini; Node.js v24.13.0.
- **Keamanan & Privasi:** Validasi Bearer JWT Supabase di API, host allowlist (`tiktok.com`, `*.tiktok.com`, `instagram.com`, `*.instagram.com`, `instagr.am`) untuk mencegah SSRF, dan Row Level Security (RLS) ketat di semua tabel aplikasi.
