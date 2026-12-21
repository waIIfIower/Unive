// Perubahan bersyarat mencegah dua pengajuan atau dua keputusan bersamaan.
export async function ajukan(db, akun, url) {
    const [hasil] = await db.execute(`
        UPDATE pengguna SET status_verifikasi_prodi = 'MENUNGGU',
            tautan_bukti_sementara = ?, alasan_keputusan = NULL
        WHERE id = ? AND sudah_terverifikasi = ?
        AND status_verifikasi_prodi IN ('BELUM_DIAJUKAN','PERLU_PERBAIKAN')`,
    [url, akun.id, akun.sudah_terverifikasi]);
    return hasil.affectedRows;
}

// Pisahkan antrean akun demo dari akun dengan email terverifikasi.
export async function antrean(db, resmi) {
    const [baris] = await db.execute(`
        SELECT u.id, u.nama_lengkap, u.nim, p.nama_prodi, p.jenjang, p.kampus
        FROM pengguna u JOIN program_studi p ON p.id = u.id_prodi
        WHERE u.status_verifikasi_prodi = 'MENUNGGU' AND u.sudah_terverifikasi = ?
        ORDER BY u.diperbarui_pada, u.id`, [resmi]);
    return baris;
}

// Tautan bukti tidak pernah dikembalikan dalam respons JSON.
export async function bukti(db, id, resmi) {
    const [[baris]] = await db.execute(`
        SELECT tautan_bukti_sementara FROM pengguna WHERE id = ? AND sudah_terverifikasi = ?
        AND status_verifikasi_prodi = 'MENUNGGU'`, [id, resmi]);
    return baris?.tautan_bukti_sementara;
}

// Cocokkan objek agar keputusan lama tidak mengenai pengajuan ulang.
export async function putuskan(db, id, url, status, alasan) {
    const [hasil] = await db.execute(`
        UPDATE pengguna SET status_verifikasi_prodi = ?, alasan_keputusan = ?, tautan_bukti_sementara = NULL
        WHERE id = ? AND tautan_bukti_sementara = ? AND status_verifikasi_prodi = 'MENUNGGU'`,
    [status, alasan, id, url]);
    return hasil.affectedRows;
}

// Kunci dokumen bersama izin pengunggah hingga perubahan atau penghapusan selesai.
export async function kunciArsip(db, id) {
    const [[baris]] = await db.execute(`
        SELECT a.*, u.sudah_terverifikasi, u.status_verifikasi_prodi, u.id_prodi
        FROM arsip a JOIN pengguna u ON u.id = a.id_pengunggah
        WHERE a.id = ? FOR UPDATE`, [id]);
    return baris;
}

// Untuk satu pilihan, cukup baca ID dan semester dari prodi yang diizinkan.
export async function pilihan(db, prodi, id) {
    const [[mk]] = await db.execute(
        'SELECT id, semester FROM mata_kuliah WHERE id = ? AND id_prodi = ? FOR SHARE', [id, prodi]);
    return mk;
}

// Daftar tetap ini juga membatasi kolom yang boleh diubah melalui API.
const kolom = ['id_matkul', 'judul', 'jenis_dokumen', 'tahun_ujian', 'tahun_ajaran',
    'periode_semester', 'nama_dosen', 'ada_kunci_resmi'];

// Antrekan pembuatan mata kuliah per prodi sampai transaksi unggah selesai.
export async function kunciProdi(db, id) {
    await db.execute('SELECT id FROM program_studi WHERE id = ? FOR UPDATE', [id]);
}

// Nol menandai semester dan SKS yang belum diketahui untuk usulan mahasiswa.
export async function tambahMatkul(db, prodi, nama, kode) {
    const [hasil] = await db.execute(`
        INSERT INTO mata_kuliah (id_prodi, nama_matkul, kode_matkul, semester, sks)
        VALUES (?, ?, ?, 0, 0)`, [prodi, nama, kode]);
    return hasil.insertId;
}

// Ulangi pemeriksaan persetujuan dan prodi ketika menulis setelah transfer berkas.
export async function tambah(db, akun, data, url, format) {
    const [hasil] = await db.execute(`
        INSERT INTO arsip (${kolom.join(', ')}, id_pengunggah, tautan_berkas, format_berkas)
        SELECT ${kolom.map(() => '?').join(', ')}, u.id, ?, ?
        FROM pengguna u JOIN mata_kuliah m ON m.id_prodi = u.id_prodi
        WHERE u.id = ? AND m.id = ? AND u.status_verifikasi_prodi = 'DISETUJUI'
        AND u.sudah_terverifikasi = ?`,
    [...kolom.map(k => data[k]), url, format, akun.id, data.id_matkul, akun.sudah_terverifikasi]);
    return hasil.insertId;
}

// Hanya kolom metadata dari arsip yang telah dikunci dapat berubah.
export async function ubah(db, id, data) {
    await db.execute(`UPDATE arsip SET ${kolom.map(k => k + ' = ?').join(', ')} WHERE id = ?`,
        [...kolom.map(k => data[k]), id]);
}

// Kunci asing ON DELETE CASCADE membersihkan pembahasan, dukungan dan penanda.
export async function hapus(db, id) {
    await db.execute('DELETE FROM arsip WHERE id = ?', [id]);
}
