# tiktok-metadata-resolver Specification

## Purpose

Menyediakan layanan backend API terautentikasi untuk mendeteksi platform (TikTok atau Instagram), mengonversi short/share link menjadi canonical URL secara aman, dan mengambil metadata dengan fallback yang tangguh.

## Requirements

### Requirement: Validasi Autentikasi pada Endpoint Resolver
Endpoint `POST /api/resolve-link` SHALL mewajibkan header `Authorization: Bearer <jwt>` Supabase yang valid dan menolak permintaan tanpa autentikasi atau token tidak valid.

#### Scenario: Permintaan tanpa token autentikasi
- **WHEN** client mengirim `POST /api/resolve-link` tanpa header Authorization atau dengan token tidak valid/kedaluwarsa
- **THEN** server mengembalikan status HTTP `401` dan tidak melakukan permintaan jaringan ke platform eksternal

### Requirement: Resolusi Redirect yang Aman (Anti-SSRF) untuk TikTok dan Instagram
Endpoint `POST /api/resolve-link` SHALL memvalidasi domain awal serta setiap target redirect agar hanya mengarah ke host TikTok (`tiktok.com`, `*.tiktok.com`) atau Instagram (`instagram.com`, `*.instagram.com`, `instagr.am`) dengan skema HTTPS sebelum mengambil metadata.

#### Scenario: Short link TikTok valid di-resolve ke canonical URL
- **WHEN** client terautentikasi mengirim `{ "url": "https://vt.tiktok.com/ZSxxxx/" }` yang melakukan redirect ke `https://www.tiktok.com/@user/video/123456789`
- **THEN** server mengikuti redirect hingga batas maksimum, menetapkan URL tujuan sebagai `canonical_url`, dan mendeteksi `platform: "tiktok"`

#### Scenario: Share link Instagram valid di-resolve ke canonical URL
- **WHEN** client terautentikasi mengirim `{ "url": "https://www.instagram.com/share/reel/abc123/" }` atau `https://instagr.am/p/Cxyz123/` yang melakukan redirect ke `https://www.instagram.com/reel/Cxyz123/`
- **THEN** server mengikuti redirect hingga batas maksimum, menetapkan URL tujuan sebagai `canonical_url`, dan mendeteksi `platform: "instagram"`

#### Scenario: URL awal atau target redirect di luar domain yang diizinkan
- **WHEN** client mengirim URL non-TikTok/non-Instagram seperti `https://example.com/test` atau short link mengarah ke host di luar allowlist
- **THEN** server menolak permintaan dengan status HTTP `400` dan pesan error yang jelas

### Requirement: Pengambilan Metadata TikTok via oEmbed
Untuk tautan `platform: "tiktok"`, server SHALL memanggil `https://www.tiktok.com/oembed?url=<canonical_url>` untuk mengekstrak `title`, `author_name`, dan `thumbnail_url` dari respons JSON TikTok.

#### Scenario: TikTok oEmbed berhasil mengembalikan metadata
- **WHEN** permintaan ke endpoint oEmbed TikTok berhasil dengan status `200` dan JSON valid
- **THEN** server mengembalikan HTTP `200` berisi `platform: "tiktok"`, `canonical_url`, `title`, `author_name`, `thumbnail_url`, dan `fallback: false`

### Requirement: Pengambilan Metadata Instagram via Best-Effort Open Graph
Untuk tautan `platform: "instagram"`, server SHALL mencoba membaca tag Open Graph (`og:title`, `og:description`, `og:image`) dari HTML canonical URL sebagai upaya *best-effort* tanpa memerlukan kredensial Meta App.

#### Scenario: Halaman Instagram mengembalikan tag Open Graph yang valid
- **WHEN** respons HTML Instagram berisi meta tag `og:title` dan/atau `og:image` yang valid
- **THEN** server mengembalikan HTTP `200` berisi `platform: "instagram"`, `canonical_url`, metadata yang berhasil diekstrak, dan `fallback: false`

### Requirement: Graceful Fallback saat Ekstraksi Metadata Gagal
Apabila permintaan TikTok oEmbed atau Open Graph Instagram gagal, terkena login wall, timeout, atau rate-limit, server SHALL tetap mengembalikan respons sukses parsial agar pengguna dapat menyimpan item secara manual.

#### Scenario: TikTok oEmbed atau Open Graph Instagram gagal/timeout/rate-limit
- **WHEN** pemanggilan metadata ke TikTok atau Instagram gagal, tidak memuat metadata yang bisa dipakai, atau melewati batas waktu yang ditentukan
- **THEN** server mengembalikan HTTP `200` berisi `platform`, `canonical_url` (atau `original_url`), nilai metadata `null`, serta `fallback: true` agar client membuka form judul manual dengan placeholder card

### Requirement: Konfigurasi CORS untuk Origin Frontend
API backend SHALL mengatur header CORS agar mengizinkan origin frontend yang terkonfigurasi termasuk permintaan preflight `OPTIONS`.

#### Scenario: Preflight request dari origin frontend yang diizinkan
- **WHEN** browser mengirim request `OPTIONS /api/resolve-link` dari origin yang diizinkan
- **THEN** server merespons dengan status sukses dan header `Access-Control-Allow-Origin`, `Access-Control-Allow-Methods`, dan `Access-Control-Allow-Headers` yang sesuai
