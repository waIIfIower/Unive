# Repository Guidelines

## Ruang lingkup dan instruksi agen

Sebelum bertindak, cocokkan instruksi terbaru dengan soal mandiri, lampiran, dan `PLAN.md`. Gunakan `3-Layer Web Application Architecture.pdf` sebagai acuan tiga lapis. PHP Native dan studi kasus pelanggan berlaku untuk tugas kelompok. Jelaskan konflik atau sumber yang hilang sebelum melanjutkan. Kerjakan hanya tahap yang diminta. Verifikasi sebelum mencentang progres. Laporkan uji tertunda.

## Struktur proyek

- **Presentasi** — `frontend/src/` memuat React dan Tailwind CSS. Halaman di `pages/`, klien REST di `api/client.js`, dan logo `unive.svg` di samping `main.jsx`.
- **Logika bisnis** — `backend/app.js` memasang rute Express. Letakkan penanganan HTTP di `controllers/` dan validasi serta aturan izin di `services/`.
- **Data** — `backend/repositories/` mengakses Cloud MySQL dan Supabase Storage. Terapkan `database/schema.sql` sebelum `database/seed.sql`. Dokumen contoh ada di `database/simulasi/`.

## Pengembangan dan build

Dari akar repositori, jalankan perintah berikut. Salin `backend/.env.example` ke `backend/.env` sesuai `README.md`.

| Perintah | Fungsi |
|---|---|
| `npm --prefix backend ci` dan `npm --prefix frontend ci` | Pasang dependensi terkunci. |
| `npm --prefix backend start` | API pada port 3000. |
| `npm --prefix frontend run dev` | Vite di terminal kedua, proxy `/api`. |
| `npm --prefix frontend run build` | Bangun aset ke `frontend/dist/`. |
| `npm --prefix backend run presentasi` | Demo HTTPS lokal setelah build, port 3443. |

## Gaya kode

Gunakan bahasa Indonesia untuk komunikasi dan komentar setiap bagian serta fungsi. Ikuti indentasi empat spasi, modul ES, dan petik tunggal JavaScript. Gunakan PascalCase untuk komponen React, camelCase untuk fungsi, serta snake_case Indonesia untuk tabel dan kolom. Belum ada linter atau formatter terkonfigurasi.

## Pengujian

Gunakan `node:test` dan `node:assert/strict` di `backend/test/`. Ikuti pola `auth.test.js` untuk suite dan `katalog.js` untuk modul pendukung.

```sh
# Ganti jalur dengan soket MySQL khusus pengujian.
UNIVE_TEST_SOCKET=/jalur/mysql-uji.sock npm --prefix backend test
```

Tanpa soket, uji integrasi dilewati. Tidak ada ambang cakupan numerik. Uji alur berhasil dan penolakan akses. Periksa perubahan UI di desktop dan ponsel.

## Keamanan

Arahkan semua akses data melalui backend. Pertahankan delapan tabel MySQL untuk metadata dan URL serta dua bucket privat terpisah untuk arsip dan bukti. Perubahan penyimpanan memerlukan persetujuan pengguna. Jangan commit kredensial atau kunci privat. Batasi demo tanpa OTP ke loopback.

## Commit dan pull request

Riwayat hanya memuat `initial commit`. Gunakan judul seperti `Perbaiki filter tahun ujian`. Jelaskan tujuan, hasil uji, perubahan konfigurasi atau SQL, dan tautkan isu terkait bila ada. Sertakan tangkapan layar untuk perubahan UI.
