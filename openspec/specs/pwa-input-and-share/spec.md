# pwa-input-and-share Specification

## Purpose

Menyediakan cara cepat dan lintas platform bagi pengguna iOS maupun Android untuk memasukkan tautan TikTok dan Instagram ke dalam aplikasi, baik melalui tombol 1-Tap Paste maupun menu Share bawaan Android.

## Requirements

### Requirement: Tombol 1-Tap Paste dengan Ekstraksi URL TikTok dan Instagram
Sistem SHALL menyediakan tombol utama `+ Tempel Link` di area bawah layar yang mudah dijangkau jempol, yang membaca clipboard melalui Clipboard API dan mengekstrak URL TikTok atau Instagram menggunakan regex dari teks yang mungkin berisi kalimat tambahan.

#### Scenario: Teks clipboard mengandung URL TikTok dan kalimat tambahan
- **WHEN** pengguna menekan tombol `+ Tempel Link` saat clipboard berisi `"Cek tempat ini! https://vt.tiktok.com/ZSxxxx/"`
- **THEN** sistem mengekstrak `https://vt.tiktok.com/ZSxxxx/`, mengenalinya sebagai platform `tiktok`, dan membuka modal simpan item dengan URL tersebut sudah terisi

#### Scenario: Teks clipboard mengandung URL Instagram dan kalimat tambahan
- **WHEN** pengguna menekan tombol `+ Tempel Link` saat clipboard berisi `"Nanti ke sini yuk https://www.instagram.com/reel/Cxyz123/"` atau tautan `instagram.com/p/`, `/reels/`, `/tv/`, `/share/`, atau `instagr.am`
- **THEN** sistem mengekstrak URL Instagram tersebut, mengenalinya sebagai platform `instagram`, dan membuka modal simpan item dengan URL tersebut sudah terisi

#### Scenario: Clipboard berisi URL domain TikTok yang didukung
- **WHEN** pengguna menekan tombol `+ Tempel Link` saat clipboard berisi tautan dari `tiktok.com`, `www.tiktok.com`, `m.tiktok.com`, `vt.tiktok.com`, atau `vm.tiktok.com`
- **THEN** sistem menerima tautan tersebut sebagai URL TikTok yang valid untuk diproses

#### Scenario: Clipboard tidak berisi tautan TikTok atau Instagram yang valid
- **WHEN** pengguna menekan tombol `+ Tempel Link` saat clipboard kosong atau tidak mengandung URL TikTok maupun Instagram
- **THEN** sistem membuka modal input manual dengan input teks auto-focus dan pesan panduan singkat

### Requirement: Fallback Modal Input Manual saat Izin Clipboard Ditolak
Sistem SHALL langsung menampilkan bottom-sheet modal dengan kolom input tautan yang sudah auto-focus apabila izin pembacaan clipboard ditolak pengguna atau browser tidak mendukung `navigator.clipboard.readText()`.

#### Scenario: Browser menolak akses clipboard atau tidak mendukung API
- **WHEN** pengguna menekan tombol `+ Tempel Link` dan `navigator.clipboard.readText()` melempar error atau tidak tersedia
- **THEN** sistem langsung membuka bottom-sheet modal dengan input teks dalam kondisi auto-focus agar pengguna dapat menempel tautan secara manual

### Requirement: Android Native Share Sheet via PWA Share Target
Manifest PWA SHALL mengonfigurasi `share_target` (action `/share`, method `GET`, parameter `title`, `text`, dan `url`) sehingga aplikasi muncul pada menu Share bawaan Android dan otomatis membuka modal simpan saat menerima tautan TikTok atau Instagram.

#### Scenario: Pengguna membagikan tautan TikTok atau Instagram dari aplikasi Android
- **WHEN** pengguna memilih aplikasi ini dari menu Share Android yang mengirim parameter query `text` atau `url` berisi tautan TikTok atau Instagram ke `/share`
- **THEN** sistem mengekstrak URL yang didukung dari parameter tersebut, membersihkan query string dari URL aplikasi, dan otomatis membuka modal simpan item dengan tautan terisi

#### Scenario: Pengguna belum login saat membuka rute share target
- **WHEN** tautan masuk melalui `/share` sebelum pengguna terautentikasi
- **THEN** sistem menyimpan sementara URL yang diterima dan otomatis membuka modal simpan setelah pengguna berhasil login
