# Spec Delta

## Purpose

Memungkinkan pengguna menyematkan lokasi tempat pada item wishlist tanpa biaya API berbayar serta melihat sebaran seluruh tempat pada peta interaktif beserta posisi GPS pengguna saat ini.

## ADDED Requirements

### Requirement: Penyematan Lokasi pada Item melalui Tiga Metode Gratis
Sistem SHALL mengizinkan pengguna menyematkan nama tempat, alamat, koordinat (`latitude`, `longitude`), dan tautan peta pada item melalui pencarian nama tempat, penempelan tautan Google Maps, atau pengetukan titik langsung pada peta.

#### Scenario: Memilih tempat dari hasil pencarian nama
- **WHEN** pengguna mengetik kata kunci tempat pada form item dan memilih salah satu hasil pencarian
- **THEN** sistem mengisi `place_name`, `address`, `latitude`, dan `longitude` pada item tersebut

#### Scenario: Menempel tautan Google Maps pada form lokasi item
- **WHEN** pengguna menempel tautan Google Maps (`maps.app.goo.gl` atau `google.com/maps`) pada input lokasi item
- **THEN** sistem mengekstrak koordinat dan nama tempat dari tautan tersebut atau menawarkan fallback pencarian manual bila koordinat tidak ditemukan

#### Scenario: Menentukan lokasi dengan mengetuk peta secara manual
- **WHEN** pengguna mengetuk suatu titik pada pratinjau peta di form item
- **THEN** sistem memperbarui pin ke koordinat titik tersebut sehingga pengguna tetap dapat menyimpan lokasi yang belum terdaftar di pencari alamat

### Requirement: Pencarian Nama Tempat Terautentikasi
Endpoint `GET /api/places/search` SHALL mewajibkan token autentikasi Supabase yang valid dan mengembalikan daftar kandidat lokasi beserta nama, alamat ringkas, `latitude`, dan `longitude`.

#### Scenario: Pencarian nama tempat oleh pengguna terautentikasi
- **WHEN** client terautentikasi memanggil `GET /api/places/search?q=Blok+M`
- **THEN** server mengembalikan status HTTP `200` berisi daftar kandidat tempat maksimal 5 hasil dengan koordinat valid

#### Scenario: Permintaan pencarian tanpa token autentikasi
- **WHEN** client memanggil `GET /api/places/search` tanpa Bearer token yang valid
- **THEN** server menolak permintaan dengan status HTTP `401`

### Requirement: Resolusi Tautan Google Maps yang Aman (Anti-SSRF)
Endpoint `POST /api/resolve-maps` SHALL mewajibkan autentikasi dan memvalidasi domain awal serta setiap redirect agar hanya mengarah ke host Google Maps yang diizinkan (skema HTTPS) sebelum mengekstrak koordinat.

#### Scenario: Short link Google Maps valid berhasil diekstrak
- **WHEN** client terautentikasi mengirim `{ "url": "https://maps.app.goo.gl/xyz123" }` yang mengarah ke URL Google Maps berkoordinat
- **THEN** server mengembalikan HTTP `200` berisi `latitude`, `longitude`, `place_name` (bila tersedia), `google_maps_url`, dan `fallback: false`

#### Scenario: Tautan atau target redirect mengarah ke luar allowlist Google Maps
- **WHEN** client mengirim URL non-Google-Maps atau redirect menuju host di luar allowlist
- **THEN** server menolak permintaan dengan status HTTP `400`

#### Scenario: Tautan Google Maps tidak memuat koordinat yang dapat diekstrak
- **WHEN** tautan Google Maps valid gagal diekstrak koordinatnya dan fallback pencarian nama juga tidak menghasilkan koordinat
- **THEN** server tetap mengembalikan HTTP `200` dengan `fallback: true` dan `google_maps_url` bersih agar pengguna dapat memindahkan pin manual

### Requirement: Tampilan Peta Interaktif Space dengan Pin Kategori dan Filter
Tab Maps SHALL menampilkan peta interaktif berisi pin bergaya stiker sesuai kategori untuk seluruh item berkoordinat di Space aktif, dilengkapi filter kategori/status serta kartu detail ringkas saat pin dipilih.

#### Scenario: Pengguna memilih salah satu pin tempat di peta
- **WHEN** pengguna mengetuk pin salah satu item pada tab Maps
- **THEN** sistem menampilkan kartu pratinjau bawah berisi judul, kategori, status, jarak dari pengguna (bila GPS aktif), tombol detail item, dan tombol buka di Google Maps

#### Scenario: Memfilter pin pada peta berdasarkan kategori
- **WHEN** pengguna memilih filter kategori `🍜 Kuliner` di atas peta
- **THEN** peta hanya menampilkan pin item di Space aktif yang berkategori `kuliner`

### Requirement: Posisi GPS Pengguna ("Lokasi Saya") dan Estimasi Jarak
Tab Maps SHALL menyediakan tombol untuk menampilkan posisi GPS perangkat pengguna saat ini di peta serta menghitung jarak ke setiap item berkoordinat di Space aktif.

#### Scenario: Pengguna mengizinkan akses lokasi GPS
- **WHEN** pengguna menekan tombol `Lokasi Saya` dan browser memberikan koordinat GPS
- **THEN** peta menampilkan penanda posisi pengguna, memusatkan tampilan, dan memperbarui label jarak (meter/km) pada kartu item

#### Scenario: Izin lokasi GPS ditolak atau tidak tersedia
- **WHEN** pengguna menekan tombol `Lokasi Saya` dan izin geolokasi ditolak atau gagal
- **THEN** sistem menampilkan pesan panduan ramah tanpa merusak interaksi peta tempat lainnya
