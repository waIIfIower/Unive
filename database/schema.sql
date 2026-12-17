-- Unive | MySQL 8.0.16+ | Jalankan pada db_arsip_kuliah yang sudah dipilih.
SET NAMES utf8mb4;

-- Unit induk mencakup fakultas, sekolah, dan kampus daerah.
CREATE TABLE IF NOT EXISTS fakultas (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    kode_fakultas VARCHAR(24) NOT NULL UNIQUE,
    nama_fakultas VARCHAR(150) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Kode internal yang stabil membedakan nama sama lintas kampus dan jenjang.
CREATE TABLE IF NOT EXISTS program_studi (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_fakultas INT UNSIGNED NOT NULL,
    kode_prodi VARCHAR(32) NOT NULL UNIQUE,
    nama_prodi VARCHAR(150) NOT NULL,
    jenjang ENUM('D4','S1','S2','S3','PROFESI') NOT NULL,
    kampus VARCHAR(80) NOT NULL,
    FOREIGN KEY (id_fakultas) REFERENCES fakultas(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Verifikasi email dan persetujuan prodi memiliki status terpisah.
CREATE TABLE IF NOT EXISTS pengguna (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email_kampus VARCHAR(254) NOT NULL UNIQUE,
    nim VARCHAR(24) NOT NULL UNIQUE,
    kata_sandi_hash VARCHAR(255) NOT NULL,
    nama_lengkap VARCHAR(150) NOT NULL,
    id_prodi INT UNSIGNED NOT NULL,
    tahun_angkatan SMALLINT UNSIGNED NOT NULL,
    sudah_terverifikasi BOOLEAN NOT NULL DEFAULT FALSE,
    peran ENUM('MAHASISWA','ADMIN') NOT NULL DEFAULT 'MAHASISWA',
    otp_hash VARCHAR(255),
    otp_kedaluwarsa_pada DATETIME,
    jumlah_percobaan_otp TINYINT UNSIGNED NOT NULL DEFAULT 0,
    otp_terakhir_dikirim_pada DATETIME,
    status_verifikasi_prodi ENUM('BELUM_DIAJUKAN','MENUNGGU','DISETUJUI','PERLU_PERBAIKAN')
        NOT NULL DEFAULT 'BELUM_DIAJUKAN',
    tautan_bukti_sementara VARCHAR(2048),
    alasan_keputusan TEXT,
    dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    diperbarui_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (id_prodi) REFERENCES program_studi(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Satu kode mata kuliah dapat digunakan prodi berbeda.
CREATE TABLE IF NOT EXISTS mata_kuliah (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_prodi INT UNSIGNED NOT NULL,
    kode_matkul VARCHAR(32) NOT NULL,
    nama_matkul VARCHAR(150) NOT NULL,
    semester TINYINT UNSIGNED NOT NULL,
    sks TINYINT UNSIGNED NOT NULL,
    deskripsi TEXT,
    dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id_prodi, kode_matkul),
    FOREIGN KEY (id_prodi) REFERENCES program_studi(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Tahun ujian berdiri sendiri agar arsip dapat dicari lintas tahun ajaran.
CREATE TABLE IF NOT EXISTS arsip (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_matkul INT UNSIGNED NOT NULL,
    id_pengunggah INT UNSIGNED NOT NULL,
    judul VARCHAR(255) NOT NULL,
    jenis_dokumen ENUM('MATERI','KUIS','UTS','UAS','PRAKTIKUM') NOT NULL,
    tahun_ujian SMALLINT UNSIGNED,
    tahun_ajaran CHAR(9) NOT NULL,
    periode_semester ENUM('GANJIL','GENAP','PENDEK') NOT NULL,
    nama_dosen VARCHAR(150),
    sifat_ujian ENUM('BUKU_TERTUTUP','BUKU_TERBUKA','TUGAS_RUMAH','PEMROGRAMAN_LANGSUNG'),
    tautan_berkas VARCHAR(2048) NOT NULL,
    format_berkas ENUM('PDF','JPEG','PNG') NOT NULL,
    ada_kunci_resmi BOOLEAN NOT NULL DEFAULT FALSE,
    jumlah_dukungan INT UNSIGNED NOT NULL DEFAULT 0,
    dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    diperbarui_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_filter_arsip (id_matkul, jenis_dokumen, tahun_ujian),
    INDEX idx_jenis_tahun (jenis_dokumen, tahun_ujian),
    CHECK (jenis_dokumen NOT IN ('KUIS','UTS','UAS') OR tahun_ujian IS NOT NULL),
    FOREIGN KEY (id_matkul) REFERENCES mata_kuliah(id),
    FOREIGN KEY (id_pengunggah) REFERENCES pengguna(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Komentar dan kode opsional ikut dihapus bersama arsip induknya.
CREATE TABLE IF NOT EXISTS pembahasan (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_arsip INT UNSIGNED NOT NULL,
    id_penulis INT UNSIGNED NOT NULL,
    teks_penjelasan TEXT NOT NULL,
    potongan_kode TEXT,
    bahasa_pemrograman VARCHAR(50),
    tautan_gambar_lampiran VARCHAR(2048),
    jawaban_terverifikasi BOOLEAN NOT NULL DEFAULT FALSE,
    dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    diperbarui_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (id_arsip) REFERENCES arsip(id) ON DELETE CASCADE,
    FOREIGN KEY (id_penulis) REFERENCES pengguna(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Kunci gabungan membatasi satu dukungan per akun pada setiap arsip.
CREATE TABLE IF NOT EXISTS dukungan_arsip (
    id_pengguna INT UNSIGNED NOT NULL,
    id_arsip INT UNSIGNED NOT NULL,
    dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_pengguna, id_arsip),
    FOREIGN KEY (id_pengguna) REFERENCES pengguna(id),
    FOREIGN KEY (id_arsip) REFERENCES arsip(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Catatan disimpan per pemilik penanda, terpisah dari diskusi umum.
CREATE TABLE IF NOT EXISTS penanda_belajar (
    id_pengguna INT UNSIGNED NOT NULL,
    id_arsip INT UNSIGNED NOT NULL,
    catatan_pribadi TEXT,
    dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_pengguna, id_arsip),
    FOREIGN KEY (id_pengguna) REFERENCES pengguna(id),
    FOREIGN KEY (id_arsip) REFERENCES arsip(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
