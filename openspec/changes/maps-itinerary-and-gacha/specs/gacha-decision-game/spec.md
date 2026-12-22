# Spec Delta

## Purpose

Menyediakan pengalaman permainan gacha interaktif bergaya Soft Sticker untuk membantu pengguna dan pasangannya mengambil keputusan secara seru ketika bingung memilih tempat dari wishlist maupun opsi dadakan.

## ADDED Requirements

### Requirement: Mesin Gacha Wishlist dengan Filter Kategori dan Status
Tab Games SHALL menyediakan mesin gacha interaktif yang mengacak satu pemenang dari daftar item di Space aktif (default status `wishlist`) dengan filter kategori.

#### Scenario: Menarik gacha dari daftar Wishlist berdasarkan kategori
- **WHEN** pengguna memilih filter kategori `🍜 Kuliner` dan menekan tombol tarik gacha saat terdapat item yang memenuhi syarat
- **THEN** sistem menjalankan animasi mesin gacha lalu menampilkan kartu stiker pemenang yang dipilih secara acak dari kandidat tersebut

### Requirement: Filter Radius Jarak Terdekat dari Lokasi GPS Pengguna
Mesin Gacha Wishlist SHALL menyediakan filter radius jarak maksimum dari posisi GPS pengguna (seperti `Semua Jarak`, `≤ 3 km`, `≤ 5 km`, `≤ 10 km`) untuk mengacak hanya tempat yang berada di sekitar pengguna.

#### Scenario: Mengacak tempat terdekat dengan GPS aktif
- **WHEN** pengguna mengaktifkan filter radius `≤ 5 km` dengan izin GPS aktif dan menekan tombol tarik gacha
- **THEN** sistem hanya memasukkan item berkoordinat yang berjarak maksimal 5 km dari posisi pengguna ke dalam kandidat undian

#### Scenario: Tidak ada kandidat dalam radius atau GPS belum aktif
- **WHEN** pengguna memilih filter radius jarak saat GPS belum diizinkan atau tidak ada item berkoordinat di dalam radius tersebut
- **THEN** sistem menampilkan pesan ramah untuk mengaktifkan lokasi atau memperluas filter radius tanpa error

### Requirement: Mode Pilihan Cepat (Quick Custom Gacha)
Selain dari Wishlist, layar Games SHALL menyediakan mode input pilihan cepat tempat pengguna dapat memasukkan minimal dua opsi teks bebas untuk langsung diundi di mesin gacha.

#### Scenario: Mengundi daftar pilihan dadakan yang diketik manual
- **WHEN** pengguna beralih ke mode `Pilihan Cepat`, memasukkan opsi `"Ramen"`, `"Sushi"`, dan `"Bakmi"`, lalu menekan tarik gacha
- **THEN** mesin gacha mengacak opsi-opsi tersebut dengan animasi yang sama dan menampilkan satu opsi pemenang

### Requirement: Aksi Tindak Lanjut pada Hasil Pemenang Gacha
Kartu hasil undian gacha Wishlist SHALL menyediakan tombol aksi cepat untuk mengundi ulang, menjadwalkan item, memasukkannya ke dalam Itinerary, atau membuka lokasi/tautan sumber.

#### Scenario: Memasukkan hasil gacha langsung ke Itinerary
- **WHEN** sebuah item Wishlist terpilih dari mesin gacha dan pengguna menekan tombol `Tambah ke Itinerary`
- **THEN** sistem membuka pemilih Itinerary (atau membuat Itinerary baru) untuk menambahkan item tersebut sebagai pemberhentian
