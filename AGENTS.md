# Panduan kerja Unive

## Sebelum menjawab atau menjalankan perubahan

1. Periksa seluruh ketentuan soal tugas mandiri, lampiran yang tersedia, instruksi terbaru pengguna, dan `PLAN.md`. Cocokkan permintaan dengan setiap persyaratan yang berlaku, termasuk batas tahap dan hasil yang diminta.
2. Bedakan aturan dosen, pilihan desain pengguna, dan contoh teknologi dalam materi. PDF `3-Layer Web Application Architecture.pdf` menjadi acuan konsep tiga lapis. Ketentuan PHP Native dan studi kasus pelanggan pada tugas kelompok berlaku untuk tugas kelompok tersebut.
3. Jika arahan baru berpotensi melanggar ketentuan tugas, jelaskan benturannya sebelum mengubah proyek. Jika sumber penting tidak tersedia, sebutkan keterbatasannya dan minta klarifikasi hanya bila diperlukan untuk mengambil keputusan.
4. Kerjakan hanya tahap yang diminta. Verifikasi hasil terhadap soal dan kriteria tahap sebelum mencentang progres. Laporkan pengujian yang berhasil serta bagian yang masih tertunda.

## Ketentuan dan keputusan proyek

- Gunakan bahasa Indonesia dalam komunikasi dan komentar kode. Tulis SQL, backend, dan frontend secara terstruktur dengan komentar yang jelas pada setiap bagian dan fungsi.
- Unive adalah aplikasi web tugas mandiri untuk mahasiswa UPI. Terapkan tiga lapisan presentasi, logika bisnis, dan data.
- Aturan tugas web mewajibkan framework JavaScript, akses data melalui API Node.js atau FastAPI, serta penyimpanan cloud. Unive menggunakan React, Vite, Tailwind CSS, dan REST API Node.js dengan Express.
- Gunakan Cloud MySQL untuk delapan tabel relasional berbahasa Indonesia. Simpan PDF dan gambar di Supabase Storage dengan dua bucket privat terpisah untuk arsip dan bukti verifikasi. MySQL menyimpan metadata dan URL objek. Seluruh akses aplikasi ke data dan berkas melewati backend.
- Keputusan hosting frontend dan backend terpisah dari pilihan penyimpanan. Pertahankan Cloud MySQL dan Supabase Storage kecuali pengguna secara eksplisit menyetujui perubahan.
