import { transaksi } from '../config/database.js';

// Masukkan akun mahasiswa hanya jika pasangan prodi dan fakultas cocok.
export async function daftar(db, data, hash) {
    const [hasil] = await db.execute(`
        INSERT INTO pengguna (email_kampus, nim, nama_lengkap, kata_sandi_hash, id_prodi, tahun_angkatan)
        SELECT ?, ?, ?, ?, id, ? FROM program_studi WHERE id = ? AND id_fakultas = ?
    `, [data.email_kampus, data.nim, data.nama_lengkap, hash, data.tahun_angkatan,
        data.id_prodi, data.id_fakultas]);
    return hasil.insertId;
}

// Hash kata sandi hanya digunakan oleh layanan login.
export async function cariLogin(db, email) {
    const [[akun]] = await db.execute(
        'SELECT id, kata_sandi_hash, peran, sudah_terverifikasi FROM pengguna WHERE email_kampus = ?', [email]
    );
    return akun;
}

// Kunci baris selama pemeriksaan agar dua permintaan tidak memakai OTP yang sama.
export async function kunciOtp(db, id) {
    const [[akun]] = await db.execute(`
        SELECT tautan_bukti_sementara, sudah_terverifikasi, otp_hash,
               jumlah_percobaan_otp, otp_kedaluwarsa_pada > NOW() AS berlaku
        FROM pengguna WHERE id = ? FOR UPDATE
    `, [id]);
    return akun;
}

// Pemeriksaan jeda dan penerbitan kode dilakukan atomik dalam satu pernyataan.
export async function simpanOtp(db, id, hash, jeda) {
    const [hasil] = await db.execute(`
        UPDATE pengguna SET otp_hash = ?, otp_kedaluwarsa_pada = NOW() + INTERVAL 5 MINUTE,
            jumlah_percobaan_otp = 0, otp_terakhir_dikirim_pada = NOW()
        WHERE id = ? AND (otp_hash IS NULL OR otp_terakhir_dikirim_pada <= NOW() - INTERVAL ? SECOND)
    `, [hash, id, jeda]);
    return hasil.affectedRows;
}

// Percobaan gagal harus tersimpan walaupun respons HTTP menolak verifikasi.
export async function catatKegagalan(db, id) {
    await db.execute(
        'UPDATE pengguna SET jumlah_percobaan_otp = jumlah_percobaan_otp + 1 WHERE id = ?', [id]
    );
}

// Aktivasi email dan konsumsi kode dijalankan dalam satu operasi.
export async function verifikasi(db, id) {
    await db.execute(`
        UPDATE pengguna SET
            status_verifikasi_prodi = IF(sudah_terverifikasi, status_verifikasi_prodi, 'BELUM_DIAJUKAN'),
            alasan_keputusan = IF(sudah_terverifikasi, alasan_keputusan, NULL),
            tautan_bukti_sementara = IF(sudah_terverifikasi, tautan_bukti_sementara, NULL),
            sudah_terverifikasi = TRUE, otp_hash = NULL,
            otp_kedaluwarsa_pada = NULL, jumlah_percobaan_otp = 0 WHERE id = ?
    `, [id]);
}

// Baca ulang hak akses terkini. Jangan sertakan hash dan bukti privat dalam profil.
export async function profil(db, id) {
    const [[akun]] = await db.execute(`
        SELECT u.id, u.email_kampus, u.nim, u.nama_lengkap, u.tahun_angkatan,
               u.alasan_keputusan, u.peran, u.sudah_terverifikasi, u.status_verifikasi_prodi, u.id_prodi, p.nama_prodi,
               p.id_fakultas, f.nama_fakultas
        FROM pengguna u JOIN program_studi p ON p.id = u.id_prodi
        JOIN fakultas f ON f.id = p.id_fakultas
        WHERE u.id = ?
    `, [id]);
    return akun;
}

// Admin demo harus memakai akun terpisah yang belum mengajukan verifikasi.
export async function cariAdminDemo(db, email) {
    const [[akun]] = await db.execute(`
        SELECT id, email_kampus AS email FROM pengguna
        WHERE email_kampus = ? AND peran = 'MAHASISWA' AND sudah_terverifikasi = FALSE
        AND status_verifikasi_prodi = 'BELUM_DIAJUKAN'
    `, [email]);
    return akun;
}

// Operasi pengelola hanya melalui CLI. Kunci akun agar penetapan admin tidak berlomba.
export async function tetapkanAdmin(pool, email) {
    await transaksi(pool, async db => {
        const [baris] = await db.execute(`
            SELECT id, email_kampus, peran, sudah_terverifikasi FROM pengguna
            WHERE peran = 'ADMIN' OR email_kampus = ? FOR UPDATE
        `, [email]);
        const akun = baris.find(item => item.email_kampus === email);
        if (!akun?.sudah_terverifikasi) throw new Error('Akun terverifikasi belum ditemukan.');
        if (baris.some(item => item.peran === 'ADMIN' && item.id !== akun.id)) {
            throw new Error('Sudah ada admin lain.');
        }
        await db.execute("UPDATE pengguna SET peran = 'ADMIN' WHERE id = ?", [akun.id]);
    });
}
