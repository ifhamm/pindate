# wishlist-pipeline-and-randomizer Specification

## Purpose

Memungkinkan pengguna mengatur siklus hidup setiap item rekomendasi dari Wishlist hingga Done, mengelompokkannya berdasarkan kategori, memfilter daftar dengan cepat, dan memilih rekomendasi secara acak.

## Requirements

### Requirement: Pipeline Status Item Wishlist, Planned, dan Done
Setiap item dalam Space SHALL memiliki status pipeline `wishlist`, `planned`, atau `done`, dengan kolom pendukung sesuai tahapnya (`planned_date` dan `notes` untuk `planned`, serta `rating` 1–5 dan `review` untuk `done`).

#### Scenario: Menyimpan item baru ke Wishlist
- **WHEN** pengguna menyimpan tautan TikTok baru tanpa menjadwalkan tanggal
- **THEN** item tersimpan dengan status `wishlist`, nilai `planned_date`, `rating`, dan `review` kosong (`null`)

#### Scenario: Memindahkan item ke status Planned
- **WHEN** pengguna mengubah status item menjadi `planned` serta mengisi `planned_date` dan `notes`
- **THEN** perubahan tersimpan ke database dan kartu menampilkan badge tanggal rencana serta catatan

#### Scenario: Memindahkan item ke status Done dengan rating dan ulasan
- **WHEN** pengguna mengubah status item menjadi `done` lalu memberi `rating` antara 1 hingga 5 bintang dan `review` singkat
- **THEN** database memvalidasi rentang rating 1–5 dan kartu menampilkan bintang rating serta ulasan

### Requirement: Atribut Platform Sumber pada Item
Setiap item yang disimpan SHALL menyimpan atribut `platform` dengan nilai `tiktok` atau `instagram` sesuai asal tautan.

#### Scenario: Menyimpan item dari Instagram atau TikTok
- **WHEN** pengguna menyimpan tautan Instagram (`instagram.com`/`instagr.am`) atau TikTok (`tiktok.com`/`vt.tiktok.com`)
- **THEN** item tersimpan di database dengan nilai kolom `platform` bernilai `'instagram'` atau `'tiktok'` sesuai sumber tautan

### Requirement: Kategori Bawaan dengan Emoji
Sistem SHALL menyediakan lima kategori bawaan: `kuliner` (`🍜 Kuliner`), `date` (`☕ Date/Nongkrong`), `nonton` (`🎬 Nonton`), `kado` (`🛍️ Kado/Barang`), dan `lainnya` (`✨ Lainnya`).

#### Scenario: Memilih kategori saat menyimpan atau mengedit item
- **WHEN** pengguna memilih salah satu kategori bawaan pada form item
- **THEN** item tersimpan dengan nilai kategori yang valid dan menampilkan label serta emoji yang sesuai

### Requirement: Filter Cepat Status dan Kategori
Pengguna SHALL dapat memfilter daftar item di Space aktif berdasarkan kombinasi status (`Semua`/`Wishlist`/`Planned`/`Done`) dan kategori.

#### Scenario: Memfilter item berdasarkan status dan kategori
- **WHEN** pengguna memilih tab status `Wishlist` dan chip kategori `🍜 Kuliner`
- **THEN** daftar hanya menampilkan item di Space aktif yang memiliki status `wishlist` dan kategori `kuliner`

### Requirement: Fitur Randomizer "Bingung mau ke mana?"
Sistem SHALL menyediakan tombol pengacak yang memilih satu item secara acak dari daftar `wishlist` di Space aktif (dengan opsi filter kategori aktif) dan menampilkannya dalam modal pop-up beranimasi.

#### Scenario: Daftar Wishlist memiliki minimal satu item yang cocok
- **WHEN** pengguna menekan tombol `Bingung mau ke mana?` pada Space yang memiliki item `wishlist`
- **THEN** sistem memainkan animasi singkat lalu menampilkan modal pop-up berisi satu item terpilih secara acak dengan aksi membuka tautan atau menjadwalkannya

#### Scenario: Daftar Wishlist kosong untuk filter saat ini
- **WHEN** pengguna menekan tombol `Bingung mau ke mana?` saat tidak ada item berstatus `wishlist` sesuai filter kategori aktif
- **THEN** sistem menampilkan pesan kosong yang ramah tanpa error dan menyarankan menambah wishlist atau mengubah filter
