# multi-user-spaces-and-realtime Specification

## Purpose

Mengatur autentikasi pengguna, pembuatan profil otomatis, manajemen multi-user berbasis Space dengan kode undangan, isolasi keamanan data melalui RLS, serta sinkronisasi item secara real-time.

## Requirements

### Requirement: Autentikasi Pengguna dan Auto-Create Profile
Sistem SHALL mendukung login menggunakan Email/Password dan Google OAuth melalui Supabase Auth serta otomatis membuat baris di tabel `profiles` saat pengguna baru terdaftar.

#### Scenario: Pengguna baru mendaftar atau login Google pertama kali
- **WHEN** baris baru dibuat pada `auth.users`
- **THEN** trigger database otomatis menyisipkan baris terkait pada `public.profiles` dengan `display_name` dan `avatar_url` dari metadata pengguna (atau fallback email)

#### Scenario: Pengguna keluar (logout)
- **WHEN** pengguna menekan tombol keluar pada halaman profil
- **THEN** sesi Supabase dibersihkan dan pengguna diarahkan kembali ke tampilan login

### Requirement: Pembuatan Space dengan Kode Undangan 6 Karakter
Pengguna terautentikasi SHALL dapat membuat Space baru yang otomatis menghasilkan `invite_code` unik 6 karakter alfanumerik huruf besar (tanpa karakter ambigu `0`, `O`, `1`, `I`) dan mendaftarkan pembuat sebagai `owner`.

#### Scenario: Pengguna membuat Space baru
- **WHEN** pengguna mengisi nama Space dan mengirim permintaan pembuatan Space
- **THEN** sistem membuat record di `spaces` dengan `invite_code` unik 6 karakter dan menambahkan pembuat ke `space_members` dengan role `owner`

### Requirement: Bergabung ke Space melalui Kode Undangan
Pengguna terautentikasi SHALL dapat bergabung ke Space lain dengan memasukkan `invite_code` 6 karakter tanpa dapat membaca daftar seluruh `spaces` di luar keanggotaannya.

#### Scenario: Pengguna memasukkan kode undangan yang valid
- **WHEN** pengguna memanggil proses gabung dengan `invite_code` yang valid (tidak peka huruf besar/kecil)
- **THEN** pengguna ditambahkan ke `space_members` dengan role `member` dan dapat mengakses item pada Space tersebut

#### Scenario: Pengguna memasukkan kode undangan yang tidak ditemukan
- **WHEN** pengguna memasukkan `invite_code` yang tidak cocok dengan Space mana pun
- **THEN** sistem menolak permintaan dengan pesan error yang ramah dan tidak menambahkan keanggotaan

### Requirement: Berpindah Space Aktif
Pengguna yang tergabung di lebih dari satu Space SHALL dapat berpindah Space aktif langsung dari header aplikasi.

#### Scenario: Pengguna memilih Space lain di header
- **WHEN** pengguna memilih Space berbeda dari pemilih Space di header
- **THEN** aplikasi memperbarui daftar item dan langganan real-time agar hanya menampilkan data milik Space aktif yang dipilih

### Requirement: Isolasi Data dengan Row Level Security (RLS)
Database SHALL mengaktifkan RLS pada `profiles`, `spaces`, `space_members`, dan `items` sehingga pengguna hanya dapat membaca dan memodifikasi data pada Space di mana ia terdaftar di `space_members`.

#### Scenario: Pengguna mencoba mengakses item dari Space yang bukan miliknya
- **WHEN** pengguna terautentikasi melakukan query `SELECT`, `INSERT`, `UPDATE`, atau `DELETE` terhadap baris `items` atau `spaces` milik Space tempat ia tidak terdaftar di `space_members`
- **THEN** database menolak akses atau mengembalikan nol baris

### Requirement: Sinkronisasi Real-Time Antar Anggota Space
Sistem SHALL mengaktifkan Supabase Realtime pada tabel `items` agar penambahan, pembaruan, dan penghapusan item langsung tampil pada perangkat anggota Space lain tanpa refresh halaman.

#### Scenario: Anggota Space lain menambahkan atau mengubah item
- **WHEN** anggota lain menyisipkan item baru, mengganti status, atau memperbarui catatan pada Space aktif
- **THEN** antarmuka pengguna lain yang membuka Space sama langsung diperbarui secara otomatis tanpa refresh manual
