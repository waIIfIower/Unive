// Gunakan satu koneksi hingga seluruh perubahan akun berhasil atau dibatalkan.
export async function transaksi(pool, pekerjaan) {
    const db = await pool.getConnection();
    try {
        await db.beginTransaction();
        const hasil = await pekerjaan(db);
        await db.commit();
        return hasil;
    } catch (error) {
        await db.rollback();
        throw error;
    } finally {
        db.release();
    }
}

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
    const [baris] = await db.execute(
        'SELECT id, kata_sandi_hash FROM pengguna WHERE email_kampus = ?', [email]
    );
    return baris[0];
}

// Kunci baris selama pengiriman atau pemeriksaan agar dua permintaan tidak memakai OTP yang sama.
export async function kunciOtp(db, id) {
    const [baris] = await db.execute(`
        SELECT otp_hash, jumlah_percobaan_otp, otp_kedaluwarsa_pada > NOW() AS berlaku,
               TIMESTAMPDIFF(SECOND, otp_terakhir_dikirim_pada, NOW()) AS jeda
        FROM pengguna WHERE id = ? FOR UPDATE
    `, [id]);
    return baris[0];
}

// Waktu penerbitan dan kedaluwarsa menggunakan jam server MySQL yang sama.
export async function simpanOtp(db, id, hash) {
    await db.execute(`
        UPDATE pengguna SET otp_hash = ?, otp_kedaluwarsa_pada = NOW() + INTERVAL 5 MINUTE,
            jumlah_percobaan_otp = 0, otp_terakhir_dikirim_pada = NOW() WHERE id = ?
    `, [hash, id]);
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
        UPDATE pengguna SET sudah_terverifikasi = TRUE, otp_hash = NULL,
            otp_kedaluwarsa_pada = NULL, jumlah_percobaan_otp = 0 WHERE id = ?
    `, [id]);
}

// Baca ulang hak akses terkini. Jangan sertakan hash dan bukti privat dalam profil.
export async function profil(db, id) {
    const [baris] = await db.execute(`
        SELECT u.id, u.email_kampus, u.nim, u.nama_lengkap, u.tahun_angkatan,
               u.peran, u.status_verifikasi_prodi, u.id_prodi, p.nama_prodi,
               p.id_fakultas, f.nama_fakultas
        FROM pengguna u JOIN program_studi p ON p.id = u.id_prodi
        JOIN fakultas f ON f.id = p.id_fakultas
        WHERE u.id = ? AND u.sudah_terverifikasi = TRUE
    `, [id]);
    return baris[0];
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
