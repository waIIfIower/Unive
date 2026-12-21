# Unive — Bank Soal dan Materi Kuliah UPI

**Tahap 7 selesai dalam lingkup demo lokal tanpa OTP.** Backend terhubung ke Cloud MySQL Filess.io dan dua bucket privat Supabase Storage. API Tahap 2 telah diuji secara lokal. Demo lokal tanpa OTP aktif. Pengiriman ke email kampus dan penetapan admin cloud ditunda. Estimasi pengerjaan adalah 12 hari kerja untuk satu pengembang, dengan asumsi akses layanan cloud dan email tersedia serta dokumen contoh sudah disiapkan.

## 1. Tujuan dan batas proyek

Mahasiswa UPI dapat menemukan soal ujian dari angkatan sebelumnya, membaca dokumen sambil berdiskusi, dan menyimpan arsip untuk persiapan ujian. Alur utama demo adalah **Jelajahi → Ilmu Komputer → Algoritma dan Struktur Data → UAS 2024 → Baca, diskusikan, dan simpan**.

Versi tugas besar mencakup enam fitur, tujuh kelompok halaman, dua peran, dan delapan tabel. Direktori mencakup seluruh prodi UPI. Pengisian mata kuliah dan arsip untuk demonstrasi berfokus pada Ilmu Komputer. Prodi lain tetap dapat dibuka dan menampilkan keterangan jika datanya belum tersedia.

### Enam fitur dan hak akses

| Fitur | Perilaku yang harus dapat ditunjukkan |
|---|---|
| 1. Autentikasi | Mahasiswa mendaftar, memverifikasi email UPI dengan OTP, masuk, melihat profil, dan keluar. |
| 2. Katalog akademik | Mahasiswa menjelajahi fakultas atau kampus daerah, prodi, semester, lalu mata kuliah. |
| 3. Bank soal | Mahasiswa mencari judul atau mata kuliah, memfilter arsip lintas tahun, dan membuka PDF atau gambar. |
| 4. Pengelolaan arsip | Mahasiswa yang prodinya disetujui dapat mengunggah ke prodi sendiri, melihat, mengubah metadata, dan menghapus unggahan sendiri. |
| 5. Diskusi | Mahasiswa membaca dan mengirim komentar pada satu dokumen. Potongan kode opsional ditampilkan sebagai teks terformat. |
| 6. Interaksi | Mahasiswa dapat memberi atau membatalkan dukungan, menyimpan arsip, mengubah catatan pribadi, dan menghapus penanda. |

Dua nilai `peran` adalah `MAHASISWA` dan `ADMIN`. Verifikasi prodi merupakan status pada akun mahasiswa. Semua mahasiswa yang sudah memverifikasi email dapat membaca dan berdiskusi lintas prodi. Satu admin mengelola pengajuan verifikasi serta menghapus arsip atau komentar bermasalah. Pendaftaran mandiri selalu menghasilkan akun mahasiswa.

Fitur yang ditunda meliputi chat real-time, balasan bertingkat, notifikasi, statistik topik, AI, permintaan arsip, dan pelacakan progres belajar. Aplikasi cukup berjalan di browser desktop dan ponsel.

## 2. Arsitektur web tiga lapis

| Lapisan | Teknologi dan lokasi | Tanggung jawab |
|---|---|---|
| Presentasi | React, Vite, Tailwind CSS, React Router, Fetch API di `frontend/src/` | Halaman, komponen, formulir, navigasi, penampil dokumen, serta pesan saat data dimuat, kosong, atau gagal. |
| Logika bisnis | Node.js dan Express di `backend/` | Route menentukan endpoint, middleware memeriksa sesi, controller membaca permintaan, dan service menerapkan aturan bisnis serta hak akses. |
| Data | Repository di `backend/repositories/`, mysql2, Cloud MySQL dan Supabase Storage privat | Menjalankan SQL berparameter dan transaksi, menyimpan atau mengambil objek, serta menghapus berkas. Skema dan data awal berada di `database/`. |

**Contoh alur unggah.** React mengirim formulir ke `POST /api/arsip`. Express mengambil identitas dari sesi, meminta repository membaca prodi mahasiswa dan mata kuliah, lalu memeriksa izin. Jika sesuai, repository menyimpan PDF ke Storage dan metadata ke MySQL. Express mengembalikan ID arsip dengan status 201. React membuka halaman detail. Jika prodi berbeda, Express mengembalikan 403 sebelum menyimpan berkas.

Seluruh akses data dari browser melalui REST API. Gunakan JSON untuk metadata, `multipart/form-data` untuk unggahan, dan respons biner untuk dokumen. Saat penerapan, Express menyajikan hasil build React dan API pada satu domain HTTPS. Kredensial MySQL, Storage, email, dan rahasia sesi hanya tersedia di server. Semua bagian dan fungsi SQL, backend, dan React diberi komentar yang jelas dalam bahasa Indonesia.

## 3. Tujuh kelompok halaman

| Halaman | Isi dan tindakan utama |
|---|---|
| 1. Masuk dan daftar | Form akun, pilihan fakultas dan prodi bertingkat, input OTP, kirim ulang, dan pesan kesalahan. |
| 2. Beranda | Pencarian, pintasan prodi sendiri, daftar mata kuliah, serta arsip terbaru. |
| 3. Jelajahi | Daftar unit dan prodi UPI, pencarian prodi, daftar mata kuliah per semester, dan arsip terbaru prodi terpilih. |
| 4. Mata kuliah | Daftar arsip dengan jenis, tahun, dan jumlah dukungan. Filter utama jenis dan tahun. Filter tambahan tahun ajaran dan dosen. |
| 5. Detail dokumen | Dokumen di kiri dan komentar di kanan. Pada layar sempit, susun vertikal. Tampilkan judul, pengunggah, dukungan, serta tombol simpan. |
| 6. Unggah dan edit | Satu formulir untuk unggah baru dan edit metadata. Pilihan mata kuliah mengikuti prodi yang disetujui. Pada unggahan baru mahasiswa dapat menambah nama lengkap dan singkatan opsional. Kode, semester dan SKS membedakan nama yang sama. Periode dan tahun ajaran kosong jika semester belum diketahui. Inisial dihitung dari nama. Jika singkatan cocok dengan beberapa mata kuliah, mahasiswa memilih nama lengkap. Server memeriksa nama dan singkatan di dalam transaksi per prodi. Nilai 0 pada semester dan SKS menandai data kurikulum yang belum diketahui. Tampilkan akses pengajuan verifikasi jika diperlukan. |
| 7. Profil dan dasbor | Identitas, status verifikasi, unggahan sendiri, dan tab Tersimpan dengan catatan pribadi. Admin memperoleh tab antrean verifikasi dan tindakan moderasi. |

## 4. Rancangan data

Gunakan `db_arsip_kuliah` pada MySQL 8.0+ dengan InnoDB dan utf8mb4. Pertahankan nama tabel dan kolom berbahasa Indonesia. Tabel berikut merangkum data serta aturan yang perlu dibuat pada tahap pertama.

| Tabel | Data dan aturan penting |
|---|---|
| `fakultas` | ID, kode unik, dan nama fakultas atau unit kampus. |
| `program_studi` | Relasi ke fakultas, kode, nama, jenjang, dan lokasi kampus untuk membedakan prodi bernama sama. |
| `pengguna` | Email dan NIM masing-masing unik, nama, hash kata sandi, prodi, angkatan, peran, status email, hash OTP, waktu kedaluwarsa, jumlah percobaan, waktu kirim terakhir, status prodi, URL bukti sementara, serta alasan keputusan admin. |
| `mata_kuliah` | Relasi ke prodi, kode unik dalam prodi, nama, semester, SKS, dan deskripsi. |
| `arsip` | Relasi ke mata kuliah dan pengunggah, judul, jenis dokumen, tahun pelaksanaan ujian, tahun ajaran, periode semester, dosen, URL objek, format berkas, keterangan kunci resmi, dan jumlah dukungan. |
| `pembahasan` | Relasi ke arsip dan penulis, teks komentar, potongan kode dan bahasa pemrograman opsional, serta waktu kirim. |
| `dukungan_arsip` | Kunci utama gabungan pengguna dan arsip, serta waktu pemberian dukungan. |
| `penanda_belajar` | Kunci utama gabungan pengguna dan arsip, catatan pribadi, serta waktu penyimpanan. |

- Jenis dokumen adalah `MATERI`, `KUIS`, `UTS`, `UAS`, dan `PRAKTIKUM`.
- Simpan NIM sebagai teks. Dua digit awal menjadi kandidat tahun angkatan sesuai aturan proyek. Mahasiswa angkatan 2023 dapat mengunggah UAS yang berlangsung pada 2024 dalam tahun ajaran 2023/2024. Filter **UAS 2024** menggunakan tahun pelaksanaan.
- Gunakan kunci asing untuk relasi. Ketika arsip dihapus, ikut hapus komentar, dukungan, dan penandanya. Tambahkan indeks pada mata kuliah, jenis dokumen, dan tahun ujian untuk pencarian.
- Gunakan kolom OTP pada `pengguna` dan cookie sesi bertanda tangan dengan batas waktu. Simpan ID pengguna dan masa berlaku pada cookie. Baca peran serta status verifikasi terbaru dari MySQL saat memeriksa izin. Dengan cara ini delapan tabel cukup untuk versi tugas besar.

## 5. Tahapan implementasi terperinci

Setiap tahap memiliki hasil yang bisa diuji sebelum melanjutkan. Rute di bawah menggunakan awalan `/api`. Kotak centang diisi setelah kriteria tahap terpenuhi.

### Tahap 1 — Fondasi proyek dan database · Hari 1

- [x] Siapkan folder frontend, backend, dan database. Pisahkan modul halaman, pemanggil API, controller, service, dan repository sesuai tiga lapisan.
- [x] Hubungkan backend ke Cloud MySQL dan verifikasi impor data awal.
- [x] Lengkapi konfigurasi Supabase Storage dan buat dua bucket privat terpisah untuk arsip dan bukti identitas. Variabel email dan penandatanganan sesi sudah disiapkan untuk Tahap 2.
- [x] Susun `schema.sql` berisi delapan tabel beserta relasi dan `seed.sql` untuk direktori prodi. Gunakan kode unit dan prodi yang stabil agar impor ulang tidak menggandakan data. Catat tanggal sumber direktori. [Direktori program studi UPI](https://www.upi.edu/id/program-studi)
- [x] Siapkan mata kuliah contoh di Ilmu Komputer, satu mata kuliah pembanding di prodi lain, serta PDF dan gambar simulasi untuk tiga tahun. Berkas contoh akan diunggah melalui aplikasi pada tahap 5.

**Kriteria selesai.** Backend dapat membaca daftar prodi dari cloud. Impor ulang menghasilkan jumlah prodi yang sama. Mata kuliah dengan referensi prodi yang tidak ada ditolak oleh database.

**Hasil uji 17 Desember 2026.** MySQL 8.4 lokal menghasilkan delapan tabel, 15 unit, 176 prodi dan empat mata kuliah simulasi. Dua impor mempertahankan ID prodi dan jumlah baris. Database menolak mata kuliah dengan prodi yang tidak ada. Contoh UAS 2023–2025 tersedia dalam PDF dan PNG di `database/simulasi/`.

**Hasil uji Cloud MySQL.** Backend terhubung ke Filess.io melalui TLS. MySQL 8.0.36-28 memuat 8 tabel, 15 unit, 176 prodi dan 4 mata kuliah contoh. Impor ulang mempertahankan daftar prodi. Uji kunci asing menolak mata kuliah dengan prodi yang tidak terdaftar.

**Uji akhir Tahap 1.** Backend membaca 176 prodi dari Filess.io. Supabase mengonfirmasi bahwa `unive-arsip` dan `unive-bukti` privat. PDF simulasi di bucket arsip dan PNG simulasi di bucket bukti berhasil diunggah dan diunduh dengan isi identik. Permintaan tanpa autentikasi ke kedua URL publik menghasilkan HTTP 400. Kedua objek uji dihapus dan pemeriksaan ulang memastikan keduanya sudah hilang.

**Konfigurasi lingkungan.** Gunakan nama database lengkap dari panel Filess.io pada `MYSQL_DATABASE` di `backend/.env`. Untuk instalasi baru, salin `backend/.env.example` sebelum mengisi kredensial. Gunakan Node.js 22.12+ dan jalankan perintah berikut dari folder backend.

1. `npm ci` memasang dependensi pada lingkungan baru.
2. `npm run db:setup` menerapkan skema dan data contoh. Lanjutkan dengan `npm run db:matkul` untuk mengimpor katalog lengkap.
3. `npm run db:cek` membaca direktori melalui repository dan menampilkan jumlah prodi.
4. `npm run storage:setup` membuat bucket arsip dan bukti jika belum tersedia, lalu memeriksa bahwa keduanya privat.

### Tahap 2 — API akun dan autentikasi · Hari 2–3

- [x] Sediakan `GET /fakultas` dan `GET /prodi?id_fakultas=…` untuk pilihan saat registrasi. Hanya informasi direktori yang perlu tersedia sebelum login.
- [x] Buat `POST /auth/registrasi`. Normalisasi email, validasi domain tepat `student.upi.edu` sebagai konfigurasi awal, periksa NIM dan pasangan fakultas–prodi, hitung angkatan, lalu simpan hash kata sandi. Beri tahu pengguna jika data sudah terdaftar. [Ketentuan akun UPI](https://dsti.upi.edu/wp-content/uploads/2026/04/Peraturan_1776330243_202428.pdf)
- [x] Buat `POST /auth/login`, `POST /auth/otp`, dan `POST /auth/kirim-ulang`. Kirim OTP saat pendaftaran dan setelah kata sandi benar untuk login baru. Kode enam digit berlaku lima menit, maksimal lima percobaan, dan dapat dikirim ulang setelah 60 detik. Kode baru menggantikan kode lama. Hapus hash setelah OTP berhasil digunakan.
- [x] Setelah OTP benar, terbitkan cookie sesi bertanda tangan dengan `HttpOnly`, `SameSite=Lax`, dan `Secure` saat menggunakan HTTPS. Buat `GET /profil` dan `POST /auth/logout` untuk membaca akun aktif dan menghapus cookie.
- [ ] Konfigurasikan SMTP pengirim dan uji penerimaan kode dengan akun mahasiswa yang dikuasai pengelola.
- [ ] Tetapkan satu akun mahasiswa terverifikasi sebagai admin pada Filess.io melalui CLI pengelola.

**Kriteria selesai.** Uji pendaftaran, login, dan logout melalui API. Pastikan domain asing, NIM ganda, OTP salah, kedaluwarsa, atau sudah terpakai ditolak. Akses arsip tanpa sesi menghasilkan 401.

**Demo lokal tanpa OTP (opsional).** Jalankan `npm start` dari `backend` dengan `NODE_ENV=development` dan `MODE_DEMO_LOKAL=true` di `backend/.env`. Server hanya mendengarkan di 127.0.0.1. Gunakan data simulasi karena akun tersimpan pada MySQL yang dikonfigurasi. Registrasi dan login mengembalikan cookie langsung dengan `mode_demo: true` dan `perlu_otp: false`. Validasi email kampus, NIM, fakultas, prodi dan kata sandi tetap berlaku. Demo menerima akun mahasiswa dengan email belum terverifikasi di semua status prodi. Admin resmi dan akun dengan email terverifikasi memerlukan mode normal. Hak admin demo hanya berlaku di server lokal. Aktivasi email pertama mengatur ulang status prodi simulasi dan membersihkan bukti yang masih menunggu.

**Mengaktifkan kembali OTP.** Lengkapi konfigurasi SMTP, ubah `MODE_DEMO_LOKAL=false`, lalu mulai ulang backend. Masuk dengan akun yang sama dan verifikasi kode dari email. Sesi demo tidak berlaku di mode normal. Untuk produksi, gunakan `NODE_ENV=production` dan nonaktifkan demo.

**Menjalankan API.** Dari folder `backend`, jalankan `npm ci` pada instalasi baru, lalu `npm start`. Alamat bawaan adalah `http://127.0.0.1:3000/api`. Kirim JSON dan simpan cookie antarpermintaan. Pada penerapan HTTPS gunakan `NODE_ENV=production` agar cookie selalu memakai Secure.

| Endpoint di bawah `/api` | Masukan dan hasil |
|---|---|
| `GET /fakultas`, `GET /prodi?id_fakultas=…` | Gunakan ID numerik dari hasil direktori. |
| `POST /auth/registrasi` | Kirim `nama_lengkap`, `email_kampus`, `nim` berupa teks tujuh digit, `id_fakultas`, `id_prodi`, dan `kata_sandi` sepanjang 8–128 karakter. Server menghitung angkatan 20xx dan memberi peran MAHASISWA. |
| `POST /auth/login`, `POST /auth/kirim-ulang` | Kirim `email_kampus` dan `kata_sandi`. Simpan `id_pengguna` dan `tantangan` dari respons terbaru registrasi, login, atau kirim ulang. |
| `POST /auth/otp` | Kirim `id_pengguna`, `tantangan`, dan `otp` sebagai teks enam digit. Jika berhasil, cookie bertanda tangan `unive` berlaku delapan jam. |
| `GET /profil`, `POST /auth/logout` | Profil menggunakan sesi dan hak akses terbaru. Logout menghapus cookie dengan respons 204. |

**Konfigurasi pengelola.** Isi `SMTP_HOST`, `SMTP_PORT` (587 dengan STARTTLS atau 465 dengan TLS), `SMTP_USER`, `SMTP_PASSWORD`, dan `SMTP_FROM` di `backend/.env` dengan akun pengirim yang sah. Gunakan `SESSION_SECRET` acak minimal 32 karakter. Mulai ulang server setelah mengubah konfigurasi. Jika pengiriman gagal, API merespons 503 dan membatalkan transaksi. Setelah akun pilihan berhasil melewati OTP, jalankan `npm run admin:set -- alamat@student.upi.edu` dengan alamat yang benar. Perintah menolak akun yang belum terverifikasi dan penambahan admin kedua.

**Hasil pengujian Tahap 2.** Backend membaca 15 unit dan 20 prodi FPMIPA dari Filess.io. Akses arsip tanpa sesi menghasilkan 401. Uji HTTP dengan database MySQL sementara mencakup domain asing, pasangan unit dan prodi, duplikasi NIM dan email, kegagalan pengiriman, kata sandi salah, batas pengiriman dan percobaan, kedaluwarsa, dua verifikasi serentak, perubahan cookie, profil, admin, logout, dan login kembali. Pengiriman SMTP diuji terpisah dengan STARTTLS pada penampung lokal. Ulangi uji integrasi dengan menetapkan `UNIVE_TEST_SOCKET` ke soket MySQL lokal lalu menjalankan `npm test`. Akun uji memerlukan izin membuat dan menghapus skema uji acak. Jika soket tidak disediakan, pengujian dilewati.

### Tahap 3 — Antarmuka dan navigasi · Hari 4–5

- [x] Siapkan React Router, navigasi Beranda, Jelajahi, Tersimpan, Unggah, dan Profil. Buat satu pemanggil Fetch API yang menangani respons gagal dan sesi berakhir.
- [x] Hubungkan formulir daftar, masuk, dan OTP ke tahap 2. Kosongkan pilihan prodi saat fakultas berubah. Tampilkan angkatan hasil perhitungan server pada profil.
- [x] Buat komponen yang digunakan bersama untuk kartu mata kuliah, baris arsip, filter, formulir, dan pesan saat data kosong atau gagal dimuat. Susun tujuh kelompok halaman agar dapat dibuka pada desktop dan ponsel.

**Kriteria selesai.** Pengguna dapat mendaftar hingga masuk ke beranda, memuat ulang halaman tanpa kehilangan sesi, membuka profil, lalu keluar. Tautan ke halaman privat meminta login setelah logout.

**Cara mencoba.** Jalankan `npm start` di folder `backend` dengan mode demo lokal aktif dan `npm run dev` di folder `frontend`. Buka `http://127.0.0.1:5173`. Vite meneruskan permintaan `/api` ke Express di port 3000. Registrasi dan login langsung membuka sesi ketika server mengembalikan `perlu_otp: false`. Form OTP dan kirim ulang hanya muncul jika server mengirim tantangan.

**Hasil uji.** Build Vite berhasil. Di Chromium 1586 × 992 dan 390 × 844, pengujian dengan MySQL sementara berhasil mencakup registrasi, reset prodi, pemulihan sesi, navigasi, angkatan profil, logout, tautan privat, koreksi kata sandi, dan sesi berakhir. Form pendaftaran terhubung ke 15 unit dan 20 prodi FPMIPA di Filess.io. Alur OTP nyata ditunda. Halaman mata kuliah dan arsip memakai data simulasi berlabel. Filter belum aktif.

### Tahap 4 — Katalog dan pencarian · Hari 6

- [x] Buat `GET /mata-kuliah` dengan filter prodi dan semester, `GET /arsip` untuk daftar dan pencarian, serta `GET /arsip/:id` untuk detail. Tampilkan arsip terbaru lebih dahulu.
- [x] Hubungkan direktori dan pintasan prodi dari beranda. Tampilkan mata kuliah berdasarkan semester dan bedakan prodi bernama sama melalui kampus dan jenjang.
- [x] Gabungkan pencarian judul atau mata kuliah dengan filter jenis, tahun ujian, tahun ajaran dan dosen. Simpan filter di URL agar pilihan tetap tersedia setelah kembali dari detail.
- [x] Uji filter dengan data simulasi pada lingkungan uji.

**Kriteria selesai.** Filter UAS 2024 hanya menampilkan UAS yang berlangsung pada 2024. Prodi kosong menampilkan keterangan. Pengguna dapat menghapus filter dan kembali ke seluruh hasil.

**Hasil uji 17 Desember 2026.** Build Vite dan pengujian HTTP dengan MySQL sementara berhasil. Di Chromium pada lebar 1440 dan 390 piksel, akun demo tanpa OTP dapat menelusuri prodi, membuka mata kuliah per semester, mencari arsip, kembali dari detail, memuat ulang filter dari URL, dan menghapus filter. Prodi tanpa mata kuliah menampilkan keterangan. Dari tiga arsip simulasi dengan tahun ajaran yang sama, hanya UAS 2024 yang lolos filter jenis UAS dan tahun ujian 2024.

**Data cloud dan uji lanjutan.** Pemeriksaan baca saja di Filess.io menemukan 176 prodi, empat mata kuliah simulasi, dan nol arsip. Detail menampilkan metadata tanpa URL berkas privat. Pengujian filter dengan unggahan aplikasi sudah diulang pada Tahap 5.

### Tahap 5 — Verifikasi prodi, admin, dan CRUD arsip · Hari 7–8

- [x] Di profil, sediakan `POST /verifikasi-prodi` untuk mengirim potongan bukti yang memperlihatkan nama, NIM, dan prodi. Minta pengguna menutupi data lain. Status berubah dari `BELUM_DIAJUKAN` menjadi `MENUNGGU`.
- [x] Di tab admin, gunakan `GET /admin/verifikasi`, `GET /admin/verifikasi/:id/bukti`, dan `PATCH /admin/verifikasi/:id`. Admin mencocokkan identitas, memilih `DISETUJUI` atau `PERLU_PERBAIKAN`, dan memberi alasan jika perlu perbaikan. Hapus bukti privat setelah keputusan. Izinkan pengajuan ulang setelah perbaikan.
- [x] Buat `POST /arsip`. Server memeriksa persetujuan dan mencocokkan prodi pemilik mata kuliah dengan prodi akun dari sesi. Terima satu PDF, JPEG, atau PNG maksimal 10 MB. Periksa tipe berkas dan metadata. Wajibkan tahun pelaksanaan untuk kuis, UTS, dan UAS.
- [x] Simpan objek privat menggunakan nama unik dan catat URL objek di MySQL. Jika pencatatan gagal, hapus objek yang baru dibuat. Tampilkan unggahan yang berhasil pada katalog dan profil.
- [x] Buat `PATCH /arsip/:id` untuk edit metadata oleh pemilik dan `DELETE /arsip/:id` untuk pemilik atau admin. Periksa kembali prodi jika mata kuliah berubah. Minta konfirmasi sebelum menghapus. Hapus data terkait dan bersihkan objek Storage. Jika pembersihan gagal, catat identitas objek privat agar dapat dicoba ulang.

**Kriteria selesai.** Mahasiswa yang belum disetujui memperoleh 403 saat mencoba unggah. Kontributor Ilmu Komputer dapat membuat, membaca, mengedit, dan menghapus arsip miliknya. Memasukkan ID mata kuliah prodi lain lewat API tetap ditolak. Mahasiswa lain tidak dapat membaca bukti, menyetujui diri sendiri, atau mengubah arsip orang lain.

**Menjalankan demo tanpa OTP**

1. Jalankan backend dan frontend seperti pada Tahap 3. Daftarkan dua akun simulasi dengan NIM dan email berbeda. Buka satu akun per profil browser atau gunakan jendela privat untuk akun kedua.
2. Pilih akun kedua yang belum mengajukan verifikasi sebagai admin demo. Dari folder `backend`, jalankan `npm run admin:demo -- adminuji@student.upi.edu` dengan email akun kedua. Muat ulang Profil untuk membuka tab Admin. Pilihan lokal berada di `backend/.env.admin-demo` yang diabaikan Git. Jalankan `npm run admin:demo -- nonaktif` untuk mencabutnya. Peran MySQL tetap mahasiswa.
3. Di Profil mahasiswa, kirim potongan bukti simulasi berisi nama, NIM, dan prodi. Tutupi data lain. Jangan gunakan kartu identitas asli untuk demo. Dari Profil → Admin, buka bukti, periksa identitas dan kirim keputusan. Perbaikan wajib disertai alasan. Klik Periksa status di akun mahasiswa dan kirim ulang jika perlu.
4. Setelah disetujui, pilih Unggah. Gunakan contoh di `database/simulasi/`, isi metadata dan pilih berkas. Buka Profil → Unggahan saya atau hasil pencarian untuk mengedit metadata atau menghapus dengan konfirmasi. Halaman detail kini juga memuat penampil dokumen dan pembahasan.
5. Jika penghapusan objek gagal, periksa log backend untuk jenis bucket dan nama objek. Sebelum mengulang penghapusan di Supabase Storage, pastikan URL objek sudah tidak dirujuk di MySQL. Jangan memasukkan kunci layanan ke frontend.

**Hasil uji Tahap 5.** Build Vite dan pengujian HTTP dengan MySQL sementara lulus. Uji tiga akun meliputi perbaikan dan pengajuan ulang, penolakan unggah sebelum persetujuan, akses bukti, manipulasi mata kuliah lintas prodi, pembatasan pemilik, penghapusan admin, tipe palsu, batas 10 MB, kompensasi saat pencatatan gagal, dan reset persetujuan demo setelah aktivasi email. Perintah admin lokal diuji terpisah untuk aktivasi dan pencabutan tanpa perubahan peran di MySQL.

Di Chromium pada lebar 1440 dan 390 piksel, pengajuan PNG simulasi, pembacaan bukti admin, persetujuan, unggah PDF, filter UAS 2024, edit dan hapus berhasil dengan MySQL sementara dan kedua bucket privat Supabase. Objek uji dibersihkan. Pemeriksaan Filess.io dilakukan secara baca saja. Belum ada akun admin resmi yang ditetapkan.

### Tahap 6 — Penampil dokumen, komentar, dan interaksi · Hari 9–10

- [x] Sediakan `GET /arsip/:id/berkas` yang memeriksa sesi dan mengalirkan berkas privat. Gunakan penampil PDF bawaan browser dan elemen gambar untuk JPEG atau PNG. Sediakan tautan membuka berkas di tab baru bila tampilan tertanam tidak didukung.
- [x] Hubungkan `GET` dan `POST /arsip/:id/pembahasan`. Muat daftar komentar saat halaman dibuka dan setelah pengguna mengirim komentar. Tampilkan nama penulis, waktu, teks, dan kode opsional. Admin dapat menghapus komentar bermasalah dengan `DELETE /pembahasan/:id`.
- [x] Gunakan `PUT` dan `DELETE /arsip/:id/dukungan`. Ubah baris dukungan dan penghitung dalam satu transaksi. Permintaan berulang dengan keadaan yang sama tidak mengubah jumlah.
- [x] Gunakan `PUT` dan `DELETE /arsip/:id/penanda` untuk menyimpan, mengubah catatan, atau menghapus penanda. Hubungkan `GET /penanda` ke tab Tersimpan. Selalu ambil ID pemilik dari sesi.

**Kriteria selesai.** Dua akun dari prodi berbeda dapat membaca arsip dan melihat komentar satu sama lain setelah memuat ulang. Dua klik dukungan tetap bernilai satu. Catatan pribadi bertahan setelah login ulang dan tidak muncul dalam respons API akun lain.

**Cara mencoba Tahap 6**

1. Buka arsip yang sudah diunggah. Di layar lebar, dokumen tampil di kiri dan diskusi di kanan. Di layar sempit, diskusi berada di bawah dokumen. Gunakan Buka di tab baru bila perlu. Jika browser melaporkan tidak mendukung pratinjau PDF, tersedia tombol Unduh PDF.
2. Kirim penjelasan dengan teks dan potongan kode opsional. Komentar terbaru tampil di atas. Setelah kiriman sendiri daftar diperbarui otomatis. Untuk melihat kiriman akun lain, klik ikon muat ulang di Pembahasan atau muat ulang halaman. Admin dapat menghapus komentar dengan konfirmasi.
3. Klik Dukung untuk memberi satu dukungan dan Didukung untuk membatalkannya. Pilih Simpan, isi catatan bila perlu, lalu pilih Simpan arsip. Gunakan Tersimpan untuk membuka dokumen, mengubah catatan atau menghapus penanda.
4. Endpoint privat tambahan `GET /api/arsip/:id/interaksi` mengembalikan status dukungan, jumlah dukungan dan penanda milik sesi aktif. Respons katalog dan komentar tidak memuat catatan pribadi.

**Hasil uji Tahap 6.** Build Vite dan pengujian HTTP pada MySQL sementara lulus. Dua akun lintas prodi dapat membaca berkas dan berdiskusi. Dua PUT serentak dari satu akun memberi satu dukungan, dua DELETE serentak mengembalikan jumlah ke nol, dan dukungan dua akun menghasilkan dua. Catatan tetap ada setelah login ulang dan tidak terbaca melalui akun lain. Penghapusan komentar dibatasi untuk admin.

Chrome for Testing pada lebar 1440 dan 390 piksel menampilkan PDF di desktop dan PNG di layar sempit. Berkas simulasi mengalir dari Supabase privat melalui Express dan isinya cocok dengan berkas asli. Tampilan alternatif tanpa penampil PDF, kiriman kode, pembaruan diskusi, moderasi, dukungan serta perubahan penanda berhasil diuji. Objek simulasi dibersihkan. Skema Filess.io diperiksa secara baca saja. Mode demo lokal tanpa OTP tetap aktif.

### Tahap 7 — Pengujian, penerapan, dan presentasi · Hari 11–12

- [x] Jalankan skenario demo di bawah dengan satu admin dan dua mahasiswa. Gunakan identitas simulasi, alamat uji yang dikuasai pengembang, dan dokumen buatan sendiri. Catat hasil aktual, perbaiki kesalahan, dan ulangi pengujian yang gagal.
- [x] Periksa tampilan desktop dan layar ponsel, hasil pencarian kosong, sesi berakhir, file terlalu besar, serta kegagalan penyimpanan. Pastikan bukti identitas dan kredensial tidak tampil di respons katalog.
- [x] Bangun frontend dan jalankan bersama Express melalui HTTPS. Uji pemuatan PDF dan persistensi data cloud setelah aplikasi dimulai ulang dalam mode demo tanpa OTP.
- [x] Siapkan README berisi cara menjalankan proyek, daftar variabel lingkungan tanpa nilai rahasia, urutan SQL, diagram tiga lapis, dan ringkasan endpoint. Simpan tangkapan layar serta tabel hasil uji untuk presentasi.

**Kriteria selesai.** Seluruh skenario utama berhasil dari browser. Saat presentasi, satu permintaan dapat ditelusuri dari komponen React melalui service Express hingga repository dan penyimpanan cloud.

**Hasil 17 Desember 2026.** Tujuh skenario utama berhasil dalam mode demo tanpa OTP di [HTTPS lokal](https://localhost:3443). Pengiriman OTP nyata tetap ditunda sesuai permintaan pengguna dan persyaratan OTP mode normal tetap tercatat pada Tahap 2. Penerapan dibatasi ke loopback dengan sertifikat mandiri. Lihat [README](README.md) serta [tabel hasil dan tangkapan layar](docs/presentasi/README.md). Setelah restart, arsip ID 1, PDF, dua komentar, dukungan, penanda dan catatan pribadi tetap tersedia. Arsip tambahan dan objeknya sudah dihapus.

## 6. Skenario demonstrasi akhir

| Langkah | Tindakan | Hasil yang diharapkan |
|---|---|---|
| 1 | Mahasiswa A dari Ilmu Komputer mendaftar, masuk langsung dalam demo (OTP pada mode normal), lalu memilih Unggah. | A dapat membaca katalog dan diarahkan untuk mengajukan bukti prodi sebelum mengunggah. |
| 2 | Admin memeriksa dan menyetujui pengajuan A. | Status pada profil A berubah dan formulir unggah tersedia. |
| 3 | A mengunggah UAS Algoritma dan Struktur Data 2024 lalu memperbaiki judul. | Berkas tersimpan di cloud dan katalog menampilkan judul terbaru. |
| 4 | Mahasiswa B dari prodi lain mencari UAS 2024 dan bertanya tentang soal nomor 3. | B dapat membaca PDF. A melihat komentar B setelah memuat ulang halaman dan dapat menambahkan jawaban. |
| 5 | B memberi dukungan, menyimpan dokumen, dan mencatat “Ulangi traversal pohon”. | Dukungan bertambah satu. Catatan hanya terlihat di akun B. |
| 6 | A mencoba mengunggah ke prodi lain. B mencoba mengubah arsip A. | Server menolak kedua permintaan dengan 403. Panel Network memperlihatkan keputusan API. |
| 7 | A menghapus satu arsip uji tambahan. | Arsip uji beserta interaksi dan objeknya terhapus. UAS 2024 tetap tersedia untuk demonstrasi. |

**Asumsi yang perlu dikonfirmasi sebelum digunakan di lingkungan kampus.** Domain email mahasiswa, pengecualian format NIM, dan kelengkapan kurikulum mengikuti data resmi UPI. Verifikasi prodi pada versi tugas besar merupakan pemeriksaan manual oleh admin Unive.
