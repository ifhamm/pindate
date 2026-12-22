# PinDate — Shared Wishlist & Planner PWA

PWA mobile-first bergaya **Soft Sticker** untuk menyimpan, melacak, dan merencanakan tautan rekomendasi **TikTok** dan **Instagram** (kuliner, tempat date, film, ide kado) bersama pasangan atau teman dalam **Space** kolaboratif.

## Arsitektur (100% Free-Tier Friendly)

```text
.
├── apps/
│   ├── web/            # Frontend PWA (React + TypeScript + Vite + Tailwind + vite-plugin-pwa)
│   └── api/            # Backend API (Hono.js di Cloudflare Workers)
├── supabase/
│   └── migrations/     # Skema PostgreSQL, RLS, RPC, Trigger, dan Realtime
└── openspec/           # Spesifikasi & perencanaan OpenSpec
```

- **Frontend Hosting:** Cloudflare Pages (`apps/web`)
- **Backend Hosting:** Cloudflare Workers (`apps/api`)
- **Database, Auth & Realtime:** Supabase (PostgreSQL, Supabase Auth, Supabase Realtime)

## Setup Lokal

1. Pasang seluruh dependensi workspace:
   ```bash
   npm install
   ```
2. Salin contoh environment variables:
   - `apps/web/.env.example` → `apps/web/.env.local`
   - `apps/api/.dev.vars.example` → `apps/api/.dev.vars`
3. Terapkan migrasi `supabase/migrations/0001_init_schema.sql` ke proyek Supabase Anda (via SQL Editor atau Supabase CLI).
4. Jalankan server pengembangan:
   ```bash
   npm run dev:web
   npm run dev:api
   ```

## Verifikasi

```bash
npm run typecheck
npm run build
```
