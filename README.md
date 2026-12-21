# Unive

Unive membantu mahasiswa UPI mencari materi dan soal ujian lintas tahun, membaca dokumen sambil berdiskusi, dan menyimpan catatan pribadi. Aplikasi web ini memakai React, Tailwind CSS, Node.js Express, Cloud MySQL Filess.io, dan Supabase Storage.

**Demo lokal tanpa OTP** · [Buka aplikasi](http://127.0.0.1:3444/masuk) · [Hasil uji dan panduan presentasi](docs/presentasi/README.md) · [Rencana proyek](PLAN.md)

![Beranda Unive dengan pencarian, mata kuliah dan arsip terbaru](docs/tampilan/beranda.png)

Pratinjau dengan data simulasi · [Arsip di ponsel](docs/tampilan/arsip-ponsel.png) · [PDF dan pembahasan](docs/tampilan/dokumen.png)

### Lembar latihan

Setiap latihan tersedia sebagai PDF A4 dan PNG untuk mencoba unggahan dan pembaca dokumen. Semua soal merupakan simulasi buatan Unive.

| Simulasi UAS | Topik | Berkas |
|---|---|---|
| 2023 | Pencarian biner | [PDF](database/simulasi/UAS-ASD-2023.pdf) · [PNG](database/simulasi/UAS-ASD-2023.png) |
| 2024 | Penelusuran pohon | [PDF](database/simulasi/UAS-ASD-2024.pdf) · [PNG](database/simulasi/UAS-ASD-2024.png) |
| 2025 | Antrean melingkar | [PDF](database/simulasi/UAS-ASD-2025.pdf) · [PNG](database/simulasi/UAS-ASD-2025.png) |

## Menjalankan presentasi

Dari folder utama yang sudah dikonfigurasi, jalankan satu perintah. React dibangun otomatis sebelum server aktif.

```sh
npm run demo:lokal
```

Buka [Unive di komputer ini](http://127.0.0.1:3444/masuk). Gunakan `NODE_ENV=development` dan `MODE_DEMO_LOKAL=true` khusus di loopback. Untuk salinan baru atau database versi lama, ikuti [langkah database](#urutan-penyimpanan) dahulu.

Untuk HTTPS, gunakan `npm run presentasi` dan [buka port 3443](https://localhost:3443). OpenSSL membuat sertifikat mandiri yang berlaku 90 hari. Jika kedaluwarsa, hentikan server dan pindahkan `backend/localhost.key` serta `backend/localhost.pem` ke lokasi privat sebelum memulai ulang.

Server presentasi menerima email simulasi dengan akhiran `@unive.test`. Pada mesin demo, kredensial sintetis disimpan secara privat dalam `backend/.env.akun-presentasi` dengan label A, B dan Admin. Jangan tampilkan file ini saat berbagi layar atau sertakan dalam pengumpulan tugas. Gunakan profil browser berbeda untuk tiap akun. Jika memakai salinan proyek baru, daftarkan akun simulasi sendiri. Untuk menetapkan akun admin terpisah yang belum mengajukan verifikasi, ganti alamat contoh berikut dengan email yang sudah terdaftar.

```sh
# Pilih admin presentasi pada komputer ini.
npm run admin:presentasi -- admin@unive.test

# Cabut akses sementara jika sudah tidak diperlukan.
npm run admin:presentasi -- nonaktif
```

Muat ulang Profil setelah memilih admin. Hak ini disimpan di `backend/.env.admin-presentasi`. Peran di MySQL tetap mahasiswa. Penyimpanan cloud dipakai bersama dengan lingkungan pengembangan. Gunakan hanya identitas dan dokumen simulasi dalam mode ini.

## Instalasi dari salinan proyek baru

Lingkungan uji menggunakan Node.js 26.13, npm 11, OpenSSL dengan opsi `-addext`, dan MySQL 8.0.16+ dengan InnoDB dan utf8mb4. Mulai dari akar proyek.

```sh
# Pasang dependensi sesuai lockfile masing-masing.
npm --prefix backend ci
npm --prefix frontend ci

# Buat konfigurasi lokal hanya bila belum ada.
test -f backend/.env || cp backend/.env.example backend/.env
```

Lengkapi `backend/.env` berdasarkan [contoh konfigurasi](backend/.env.example). Jangan menaruh rahasia di kode React, folder publik, atau variabel Vite.

| Variabel | Kegunaan |
|---|---|
| `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE` | Host, port dan nama lengkap database dari penyedia, termasuk akhiran Filess.io |
| `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_CA_FILE` | Akses MySQL dan jalur CA opsional untuk verifikasi TLS |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Alamat proyek dan kunci server untuk objek privat |
| `BUCKET_ARSIP`, `BUCKET_BUKTI` | Dua nama bucket privat yang berbeda |
| `SESSION_SECRET` | Rahasia acak minimal 32 karakter untuk tanda tangan sesi |
| `NODE_ENV`, `MODE_DEMO_LOKAL` | Gunakan development dan true hanya untuk demo lokal |
| `HOST`, `PORT`, `PORT_PRESENTASI` | Alamat di luar demo, port API biasa dan port HTTPS presentasi |
| `DOMAIN_KAMPUS` | Domain email alur biasa, secara bawaan student.upi.edu |
| `EMAIL_WEBHOOK_URL`, `EMAIL_WEBHOOK_SECRET` | Webhook HTTPS opsional untuk OTP. Harus mengembalikan JSON `{"ok":true}` setelah berhasil |
| `BREVO_API_KEY`, `SMTP_FROM` | API key Brevo dan alamat pengirim terverifikasi untuk OTP melalui HTTPS di Render |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Pengiriman email saat OTP diaktifkan. Boleh kosong selama demo |
| `MYSQL_SOCKET` | Soket opsional untuk server MySQL lokal. Kosongkan untuk Filess.io |
| `UNIVE_TEST_SOCKET`, `UNIVE_TEST_USER`, `UNIVE_TEST_PASSWORD` | Lingkungan proses uji integrasi dengan MySQL sementara |

Saat OTP aktif, server memilih konfigurasi lengkap pertama dari webhook HTTPS, Brevo, lalu SMTP. Jika pengiriman gagal, kode sebelumnya tetap berlaku sampai kedaluwarsa atau terpakai.

### Urutan penyimpanan

Pastikan `MYSQL_DATABASE` menunjuk ke database yang benar. Cadangkan database lama sebelum memperbarui skema. Jalankan perintah dari akar proyek.

```sh
npm run db:setup
npm run db:matkul
npm run db:cek
npm run storage:setup
```

- `db:setup` menerapkan [skema](database/schema.sql), [direktori dan empat mata kuliah contoh](database/seed.sql). Untuk versi lama, jalankan sekali agar periode dan tahun ajaran boleh kosong saat semester belum diketahui. Nilai arsip lama tetap tersimpan.
- `db:matkul` mengimpor [katalog lengkap](database/seed_matkul.sql) untuk 176 prodi. Jalankan sebelum mahasiswa menambah mata kuliah. Impor menggunakan satu pencarian ID per prodi dan mengirim beberapa prodi sekaligus. Impor ulang memperbarui entri berdasarkan prodi dan kode. Nama yang sama dengan kode berbeda tetap terpisah.
- `db:cek` memeriksa koneksi dan direktori. `storage:setup` menyiapkan dua bucket privat.

### Pengembangan dengan Vite

```sh
# Terminal pertama menjalankan API pada port 3000.
npm run api

# Terminal kedua menjalankan Vite dengan proxy /api ke Express.
npm run dev
```

Buka [Vite lokal](http://127.0.0.1:5173). Mode ini mengikuti `DOMAIN_KAMPUS`. Gunakan `npm --prefix backend run admin:demo -- email_mahasiswa` untuk memilih admin demo biasa. Pilihan ini terpisah dari admin presentasi. Mulai ulang demo untuk membangun ulang React.

### Pengujian

```sh
# Gunakan soket MySQL lokal khusus pengujian dan ganti jalur contoh.
UNIVE_TEST_SOCKET=/jalur/mysql-uji.sock npm test
```

Pengujian membuat lalu menghapus skema acak pada MySQL uji. Pengguna uji memerlukan hak tersebut. Tanpa soket, pengujian mata kuliah, webhook email, dan penanganan berkas tetap berjalan. Pengujian otomatis memakai email dan penyimpanan simulasi. [Catatan demonstrasi](docs/presentasi/README.md) membedakan hasil lokal dari pengujian langsung di cloud.

## Arsitektur tiga lapis

```mermaid
flowchart TB
    subgraph UI["1. Presentasi"]
        A["React + Tailwind CSS"]
    end
    subgraph API["2. Logika aplikasi"]
        B["Express • sesi dan controller"] --> C["Service • validasi dan izin"]
    end
    subgraph DATA["3. Akses data"]
        D["Repository"] --> E["Cloud MySQL • delapan tabel"]
        D --> F["Supabase Storage • dua bucket privat"]
    end
    A -->|"REST /api"| B
    C --> D
```

Contoh untuk presentasi ialah permintaan membuka PDF. [Penampil React](frontend/src/pages/Belajar.jsx) meminta `GET /api/arsip/1/berkas`. [Express](backend/app.js) memeriksa cookie melalui `auth.wajibMasuk`. [Controller](backend/controllers/belajar.js) memvalidasi ID dan memanggil [service belajar](backend/services/belajar.js). [Repository MySQL](backend/repositories/belajar.js) membaca format dan lokasi privat. [Repository Storage](backend/repositories/storage.js) memvalidasi jalur bucket arsip dan membuka aliran Supabase. Express meneruskan data biner ke browser melalui `pipeline`. URL privat dan kunci layanan tetap berada di backend.

## Ringkasan REST API

Semua jalur berawalan `/api`. Form berkas memakai `multipart/form-data` dengan kolom `berkas`. Metadata menggunakan JSON. Semua rute setelah autentikasi memerlukan sesi.

| Metode dan jalur | Fungsi |
|---|---|
| GET /fakultas, GET /prodi?id_fakultas=… | Pilihan pendaftaran |
| POST /auth/registrasi, /auth/login, /auth/logout | Akun dan sesi |
| POST /auth/kirim-ulang, /auth/otp | Khusus mode OTP |
| GET /profil, /profil/arsip | Profil dan unggahan pemegang sesi |
| GET /direktori, /mata-kuliah | Direktori dan mata kuliah menurut prodi atau semester |
| POST /verifikasi-prodi | Ajukan bukti privat |
| GET /admin/verifikasi, /admin/verifikasi/:id/bukti | Antrean dan pemeriksaan bukti oleh admin |
| PATCH /admin/verifikasi/:id | Persetujuan atau permintaan perbaikan |
| GET /arsip, /arsip/:id, /arsip/:id/berkas | Cari, baca metadata, dan buka dokumen |
| POST /arsip, PATCH /arsip/:id, DELETE /arsip/:id | Unggah, edit dan hapus sesuai hak akses |
| GET dan POST /arsip/:id/pembahasan, DELETE /pembahasan/:id | Diskusi dan moderasi |
| GET /arsip/:id/interaksi | Status pribadi untuk satu arsip |
| PUT dan DELETE /arsip/:id/dukungan | Beri atau batalkan dukungan |
| GET /penanda, PUT dan DELETE /arsip/:id/penanda | Daftar belajar dan catatan privat |

## OTP di Render

1. Di Brevo Free, [verifikasi pengirim](https://app.brevo.com/senders) dan [buat API key](https://app.brevo.com/settings/keys/api) untuk email transaksional.
2. Di Render, buka **unive-upi → Environment**. Tambahkan `BREVO_API_KEY` dan `SMTP_FROM` sebagai variabel server. Isi `SMTP_FROM` dengan alamat email saja. Jangan mengubah Secret File `unive.env` atau memasukkan kunci ke GitHub.
3. Pilih **Save and deploy**. Tetap gunakan `NODE_ENV=production` dan `MODE_DEMO_LOKAL=false`. Perubahan ini tidak memerlukan impor database.
4. Setelah status Live, buka [pendaftaran](https://unive-upi.onrender.com/daftar) dengan email kampus milik sendiri. Masukkan kode di situs Unive. Keluar lalu [masuk](https://unive-upi.onrender.com/masuk) dengan kode baru. Setiap kode berlaku lima menit dan hanya dapat dipakai sekali.
5. Jika email belum tiba, periksa spam dan log email transaksional Brevo. Tunggu 60 detik sebelum mengirim ulang. Gunakan kode terbaru. Jangan membagikan OTP, kunci, atau kata sandi.

Demo lokal memakai akun simulasi dan tidak mengirim email. Perintah `admin:set` hanya berlaku untuk akun dengan email terverifikasi.
