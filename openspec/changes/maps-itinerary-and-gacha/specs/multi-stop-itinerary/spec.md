# Spec Delta

## Purpose

Memungkinkan anggota Space menyusun jadwal perjalanan atau kencan multi-titik (*multi-stop itinerary*) secara berurutan, melihat garis rute dan jarak antar-titik di peta, menyinkronkannya secara real-time, serta membukanya langsung di Google Maps.

## ADDED Requirements

### Requirement: Pembuatan dan Pengelolaan Itinerary dalam Space
Anggota Space terautentikasi SHALL dapat membuat, mengubah, dan menghapus Itinerary yang memiliki judul, tanggal rencana opsional (`trip_date`), dan catatan umum.

#### Scenario: Membuat jadwal Itinerary baru
- **WHEN** anggota Space mengisi judul (misalnya `"Saturday Date Blok M"`) dan tanggal rencana lalu menyimpannya
- **THEN** Itinerary baru tersimpan pada Space aktif dan muncul pada daftar Itinerary

### Requirement: Penyusunan Urutan Pemberhentian (Stops), Jam, dan Checklist
Setiap Itinerary SHALL mendukung daftar pemberhentian berurutan (*stops*) yang ditautkan ke item Space atau titik custom, lengkap dengan jam kunjungan (`time_slot`), pengubahan urutan, catatan titik, dan status selesai dikunjungi (`is_visited`).

#### Scenario: Menambahkan item Wishlist sebagai pemberhentian Itinerary
- **WHEN** pengguna menambahkan sebuah item dari Space ke dalam Itinerary beserta jam kunjungan `15:00`
- **THEN** pemberhentian baru masuk ke urutan terakhir Itinerary dengan mewarisi informasi lokasi item tersebut

#### Scenario: Mengubah urutan pemberhentian dan menandai selesai
- **WHEN** pengguna menggeser urutan pemberhentian ke atas/bawah atau mencentang status sudah dikunjungi
- **THEN** urutan `sort_order` dan status `is_visited` diperbarui di database sesuai perubahan

### Requirement: Garis Rute Berurutan di Peta dan Estimasi Jarak Antar-Titik
Tampilan detail Itinerary SHALL menampilkan peta rute dengan penanda bernomor sesuai urutan pemberhentian, garis penghubung berurutan, serta estimasi jarak antar-pemberhentian yang berdekatan.

#### Scenario: Menampilkan Itinerary dengan minimal dua pemberhentian berkoordinat
- **WHEN** pengguna membuka detail Itinerary yang memiliki dua atau lebih pemberhentian berkoordinat
- **THEN** peta menampilkan pin bernomor `1, 2, ...` yang dihubungkan garis rute berurutan serta menampilkan jarak antar-titik di daftar pemberhentian

### Requirement: Pembuka Rute Multi-Titik ke Google Maps Directions
Sistem SHALL menyediakan tombol untuk membuka keseluruhan rute Itinerary secara berurutan ke Google Maps Directions.

#### Scenario: Membuka rute multi-stop di Google Maps
- **WHEN** pengguna menekan tombol `Buka Rute di Google Maps` pada Itinerary yang memiliki pemberhentian berkoordinat
- **THEN** sistem membuka tautan Google Maps Directions dengan titik tujuan akhir pada stop terakhir dan `waypoints` berurutan sesuai daftar stop sebelumnya (serta posisi GPS pengguna sebagai titik awal bila tersedia)

### Requirement: Isolasi RLS dan Sinkronisasi Real-Time Itinerary
Tabel `itineraries` dan `itinerary_stops` SHALL dilindungi RLS berbasis keanggotaan `space_members` dan terhubung ke Supabase Realtime agar perubahan jadwal langsung tersinkron ke perangkat anggota Space lain.

#### Scenario: Anggota Space lain menambah atau mengubah urutan stop
- **WHEN** anggota Space lain menambahkan pemberhentian baru atau menandai stop selesai pada Itinerary aktif
- **THEN** tampilan Itinerary di perangkat anggota lain dalam Space yang sama otomatis diperbarui tanpa refresh manual

#### Scenario: Pengguna luar Space mencoba mengakses Itinerary
- **WHEN** pengguna yang tidak terdaftar pada `space_members` mencoba membaca atau mengubah `itineraries` atau `itinerary_stops` Space tersebut
- **THEN** database menolak akses atau mengembalikan nol baris
