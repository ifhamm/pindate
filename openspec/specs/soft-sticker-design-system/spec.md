# soft-sticker-design-system Specification

## Purpose

Mendefinisikan bahasa visual Soft Sticker yang konsisten, ramah mobile, tahan terhadap thumbnail eksternal yang gagal dimuat, serta optimal saat diinstal pada Android dan iOS Safari.

## Requirements

### Requirement: Palet Warna dan Tipografi Soft Sticker
Antarmuka SHALL menerapkan latar Warm Cream (`#FFFDF7` / `#FAF6F0`), teks dan garis utama Dark Espresso Brown (`#3D312A`, tanpa `#000000`), aksen pastel (`#FFB5C2`, `#B8D8BA`, `#FFE599`, `#E8D5C4`), font `Fredoka` untuk heading/badge, dan font `Nunito` untuk body.

#### Scenario: Rendering komponen utama aplikasi
- **WHEN** aplikasi dibuka pada perangkat mobile maupun desktop
- **THEN** latar belakang, teks, garis batas, badge, dan kartu menggunakan token warna Soft Sticker dan pasangan font `Fredoka`/`Nunito` tanpa warna hitam pekat `#000000`

### Requirement: Gaya Kartu Stiker, Badge Platform, dan Ikon Duotone
Kartu item SHALL menggunakan sudut membulat besar (`rounded-3xl`), garis tepi Dark Espresso (`border-2 border-[#3D312A]`), solid offset shadow lembut, badge platform (`TikTok` atau `Instagram`), serta memadukan Phosphor Icons gaya `duotone` dengan emoji kategori.

#### Scenario: Menampilkan kartu item pada daftar
- **WHEN** daftar item dirender pada layar utama
- **THEN** setiap kartu tampil dengan bingkai stiker, offset shadow konsisten, badge platform sesuai asal tautan (`tiktok` atau `instagram`), ikon `duotone`, dan emoji kategori

### Requirement: Fallback Thumbnail yang Estetik
Apabila `thumbnail_url` bernilai kosong, gagal dimuat, atau kedaluwarsa, kartu item SHALL menampilkan placeholder stiker yang estetik sesuai kategori dan platform tanpa ikon gambar rusak bawaan browser.

#### Scenario: Gambar thumbnail TikTok atau Instagram gagal dimuat
- **WHEN** elemen gambar kartu memicu event error atau item tidak memiliki `thumbnail_url`
- **THEN** kartu otomatis menampilkan latar pastel sesuai kategori beserta emoji kategori dan ikon platform bergaya duotone

### Requirement: Optimasi Layout Mobile-First dan Safe Area iOS
Aplikasi SHALL menyediakan navigasi bawah yang memperhatikan `env(safe-area-inset-bottom)` serta menyertakan meta tag PWA iOS (`apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `viewport-fit=cover`).

#### Scenario: Aplikasi dijalankan dalam mode standalone di iPhone
- **WHEN** aplikasi ditambahkan ke Home Screen di Safari iOS dan dibuka
- **THEN** navigasi bawah dan tombol aksi utama tidak tertutup oleh home indicator iPhone

### Requirement: Panduan Mini Add to Home Screen Safari iOS
Halaman profil SHALL memuat panduan ringkas cara menambahkan aplikasi ke layar utama melalui Safari di iOS.

#### Scenario: Pengguna membuka halaman Profil
- **WHEN** pengguna menavigasi ke halaman Profil
- **THEN** terdapat kartu panduan singkat bergaya Soft Sticker yang menjelaskan langkah menekan tombol Share di Safari lalu memilih `Add to Home Screen`
