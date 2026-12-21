# Demonstrasi Unive

[Buka demo lokal](http://127.0.0.1:3444/masuk) · [Instalasi](../../README.md) · [Rencana](../../PLAN.md)

## Demo tiga menit

Jalankan `npm run demo:lokal`. Siapkan akun simulasi yang prodinya disetujui dan [PDF latihan](../../database/simulasi/UAS-ASD-2024.pdf). Gunakan data simulasi saja.

1. **Cari.** Di Semua arsip, pilih UAS dan tahun 2024. Buka PDF, lalu tunjukkan diskusi dan catatan privat di Tersimpan.
2. **Unggah.** Isi judul, mata kuliah, jenis, tahun dokumen, dan berkas. Perlihatkan pilihan opsional hanya jika diperlukan. Coba ketik ASD untuk memilih Algoritma dan Struktur Data.
3. **Jelaskan.** Tunjukkan cara React mengirim filter ke Express, lalu MySQL mengembalikan daftar arsip. File privat diambil dari Supabase melalui backend setelah pengguna masuk.

## Cara menjelaskan kode dalam satu menit

Pilih **UAS** dan **2024** di halaman Semua arsip, lalu klik **Terapkan**. Buka tab Network dan pilih permintaan `GET /api/arsip?jenis_dokumen=UAS&tahun_ujian=2024`.

1. **Tampilan.** [Komponen Hasil](../../frontend/src/pages/Katalog.jsx) menyimpan filter di URL agar pencarian bisa dibuka kembali. [Komponen Data](../../frontend/src/Data.jsx) meminta hasil melalui [fungsi api](../../frontend/src/api/client.js).
2. **Logika aplikasi.** [Express](../../backend/app.js) memeriksa sesi pengguna. [Layanan katalog](../../backend/services/katalog.js) memeriksa filter dengan [aturan validasi](../../backend/services/validasi.js) yang juga dipakai saat mengunggah soal.
3. **Data.** [Fungsi arsip](../../backend/repositories/katalog.js) memilih kolom pencarian dan mengirim nilai filter secara terpisah ke MySQL. Express mengembalikan hasil sebagai JSON. React menampilkan satu baris untuk setiap arsip.

Jika ditanya bedanya membaca dan mengubah data, tunjukkan [Data.jsx](../../frontend/src/Data.jsx). `useData` mengambil data dan membatalkan permintaan lama saat filter berubah. `useAksi` mengatur tombol dan pesan galat saat pengguna mengirim formulir.

## Jika ditanya dosen

- **Mengapa tahun tetap diisi?** NIM menunjukkan angkatan. Dokumen angkatan sebelumnya tetap bisa diunggah. Tahun dokumen dipakai untuk pencarian.
- **Bagaimana dengan semester?** Periode diperkirakan dari semester mata kuliah di kurikulum. Semester 3 berarti ganjil, semester 4 genap. Jika belum terjadwal, periode dan tahun ajaran belum ditentukan. Perubahan judul tidak mengubah periode.
- **Bagaimana mencegah duplikasi?** [Aturan bersama](../../shared/matkul.js) menyamakan kapitalisasi, spasi dan tanda hubung. Ketik nama lengkap untuk menambah. PBO akan menemukan Pemrograman Berorientasi Objek. Jika Pengantar Bisnis Online juga ada, pilih nama yang dimaksud. Kode dan SKS membedakan nama yang sama. [Server](../../backend/services/kontribusi.js) memeriksa ulang dalam transaksi per prodi.
- **Siapa yang boleh mengunggah?** Mahasiswa yang prodinya sudah disetujui admin. Pengunggah dapat menyunting atau menghapus arsip miliknya.

## Contoh pilihan saat unggah

| Singkatan sama | Nama sama |
|---|---|
| [Pilih satu dari dua PBO](pilih-pbo.png) | [Bandingkan TH617 dan TH657](pilih-kode.png) |

Kedua contoh memakai data simulasi di ponsel. Untuk nama baru, isi nama lengkap. Singkatan pendek hingga empat huruf dipakai untuk pencarian. Nama satu kata seperti Kalkulus diterima mulai lima huruf.

## Bukti pengujian 17 Desember 2026

Tangkapan layar berikut merekam versi saat pengujian. Formulir terbaru menyembunyikan opsi tambahan.

Pengujian memakai Chrome for Testing, build Vite yang disajikan Express melalui HTTPS, MySQL Filess.io dan bucket privat Supabase. Semua identitas sintetis memakai domain uji. Pendaftaran pada sesi ini melewati OTP sesuai keputusan demo.

| No. | Tindakan | Hasil aktual | Bukti |
|---|---|---|---|
| 1 | Daftar tiga akun dan buka Unggah sebagai A | Login langsung tanpa OTP. Cookie Secure dan HttpOnly. A diarahkan ke verifikasi sebelum dapat mengunggah. | [Profil A sesudah disetujui](01-profil.png) |
| 2 | Admin memeriksa bukti PNG A dan menyetujui | Isi bukti sesuai berkas sintetis. Status A menjadi DISETUJUI. Endpoint bukti lama mengembalikan 404. | [Antrean](02-verifikasi.png) |
| 3 | A mengunggah PDF, lalu memperbarui judul | Katalog mengembalikan UAS Algoritma dan Struktur Data 2024 dengan ID 1. | [Unggah](03-unggah.png) |
| 4 | B mencari UAS 2024 dan menanyakan soal nomor 3 | B membuka dokumen. A memuat ulang dan menambahkan penjelasan BFS serta potongan Python. B melihat jawaban. | [Pencarian](04-filter-ponsel.png) · [Diskusi](06-belajar.png) |
| 5 | B memberi dukungan dan menulis “Ulangi traversal pohon” | Jumlah dukungan menjadi satu. Hanya B dapat membaca catatan. Detail, diskusi, interaksi dan daftar penanda A tidak memuatnya. | [Catatan B](05-catatan-ponsel.png) |
| 6 | A mengirim ID Kalkulus dari prodi lain dan B mencoba mengubah judul arsip A | POST /api/arsip dan PATCH /api/arsip/1 masing-masing menghasilkan HTTP 403 melalui permintaan browser. Judul asli tetap sama. | Pemeriksaan status HTTP dan pembacaan ulang metadata |
| 7 | A menghapus satu tambahan setelah B memberi komentar, dukungan dan penanda | Setiap relasi tambahan berubah dari satu baris menjadi nol. Detail mengembalikan 404. Objek tambahan sudah tidak ditemukan di Storage. Arsip ID 1 tetap ada. | [Arsip utama setelah restart](08-setelah-restart.png) |

## Pemeriksaan tambahan

| Pemeriksaan | Hasil aktual |
|---|---|
| Build dan integrasi | Build Vite selesai. Pengujian HTTP dengan MySQL sementara lulus, termasuk validasi hak akses dan penanganan kegagalan pencatatan. |
| Desktop dan ponsel | Chrome pada viewport 1440 × 960 dan 390 × 960. Tangkapan layar diperiksa tanpa luapan horizontal. Tampilan sempit memakai susunan vertikal. [Contoh layar sempit](09-belajar-ponsel.png). |
| Pencarian kosong | Pesan hasil kosong muncul dan kontrol hapus filter tetap tersedia. [Tangkapan layar](07-kosong.png). |
| Kehilangan sesi | Setelah cookie dibersihkan, permintaan privat diarahkan ke login dengan pesan sesi berakhir. Uji ini menyimulasikan hilangnya sesi tanpa menunggu delapan jam. |
| Ukuran berkas | Pemilih berkas menolak PDF 10 MiB + 1 byte. API integrasi juga mengembalikan 413 untuk berkas tersebut. |
| Penyimpanan gagal | Layanan diuji dengan Storage simulasi yang melempar galat. API layanan menghasilkan 503 tanpa pesan internal. Browser menerima 503 simulasi, mempertahankan isian dan berhasil mengunggah saat dicoba ulang. Layanan cloud tidak dimatikan. |
| Akses privat | Respons katalog tidak memuat URL objek, bukti, email, hash, catatan atau kunci layanan. Tanpa sesi, pembacaan PDF ditolak dengan 401. Permintaan file konfigurasi pada server presentasi menghasilkan 404. |
| Mulai ulang Express | Setelah proses dihentikan dan dijalankan ulang, sesi baru membaca judul, dua komentar, satu dukungan, penanda B dan persetujuan A. PDF 2.178 byte identik dengan berkas sumber. |
| Batas verifikasi | Pengiriman OTP nyata ditunda. HTTPS memakai sertifikat mandiri di localhost. Pengujian layar ponsel menggunakan emulasi ukuran layar di Chromium. |

## Menelusuri satu permintaan

1. Di halaman detail, `Penampil` pada `frontend/src/pages/Belajar.jsx` membentuk alamat `/api/arsip/1/berkas`.
2. Pada `backend/app.js`, middleware `wajibMasuk` membaca sesi. Controller `backend/controllers/belajar.js` memvalidasi ID.
3. Service `backend/services/belajar.js` meminta lokasi berkas kepada `backend/repositories/belajar.js` dan mengecek keberadaan arsip.
4. Repository `backend/repositories/storage.js` mengambil aliran biner dari bucket arsip privat. Controller meneruskannya dengan `Content-Type: application/pdf`, `Content-Disposition: inline` dan `Cache-Control: no-store`.
5. Penampil bawaan browser memperlihatkan PDF. Komentar dimuat dari permintaan terpisah sehingga dokumen tetap terlihat ketika diskusi diperbarui.
