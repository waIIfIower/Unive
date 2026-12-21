import { transaksi } from '../config/database.js';

// Hanya lokasi dan format yang diperlukan oleh layanan pengaliran berkas.
export async function berkas(db, id) {
    const [[hasil]] = await db.execute('SELECT tautan_berkas, format_berkas FROM arsip WHERE id = ?', [id]);
    return hasil;
}

// Kueri pribadi mengikat kedua relasi ke pemegang sesi, termasuk jika belum ada penanda.
export async function interaksi(db, id, pemilik) {
    const [[hasil]] = await db.execute(`
        SELECT a.jumlah_dukungan, d.id_arsip IS NOT NULL AS didukung,
               p.id_arsip IS NOT NULL AS tersimpan, p.catatan_pribadi
        FROM arsip a
        LEFT JOIN dukungan_arsip d ON d.id_arsip = a.id AND d.id_pengguna = ?
        LEFT JOIN penanda_belajar p ON p.id_arsip = a.id AND p.id_pengguna = ?
        WHERE a.id = ?`, [pemilik, pemilik, id]);
    return hasil;
}

// Bedakan arsip yang hilang dari arsip yang belum memiliki komentar.
export async function pembahasan(db, id) {
    const [baris] = await db.execute(`
        SELECT b.id, u.nama_lengkap AS penulis, b.teks_penjelasan, b.potongan_kode,
               b.bahasa_pemrograman, UNIX_TIMESTAMP(b.dibuat_pada) AS waktu
        FROM arsip a LEFT JOIN pembahasan b ON b.id_arsip = a.id
        LEFT JOIN pengguna u ON u.id = b.id_penulis
        WHERE a.id = ? ORDER BY b.dibuat_pada DESC, b.id DESC`, [id]);
    if (!baris.length) return null;
    return baris[0].id === null ? [] : baris;
}

// Nama penulis berasal dari relasi pengguna. ID hanya diambil dari sesi.
export async function komentar(db, id, penulis, teks, kode, bahasa) {
    const [hasil] = await db.execute(`
        INSERT INTO pembahasan (id_arsip, id_penulis, teks_penjelasan, potongan_kode, bahasa_pemrograman)
        SELECT id, ?, ?, ?, ? FROM arsip WHERE id = ?`, [penulis, teks, kode, bahasa, id]);
    return hasil.insertId;
}

// Batasi moderasi admin demo ke komentar sesama akun demo.
export async function moderasi(db, id, resmi) {
    const [hasil] = await db.execute(`
        DELETE b FROM pembahasan b JOIN pengguna u ON u.id = b.id_penulis
        WHERE b.id = ? AND u.sudah_terverifikasi = ?`, [id, resmi]);
    return hasil.affectedRows;
}

// Kunci arsip sebelum memeriksa satu akun. Permintaan identik tidak menulis ulang data.
export function dukungan(pool, id, pemilik, aktif) {
    return transaksi(pool, async db => {
        const [[arsip]] = await db.execute('SELECT jumlah_dukungan FROM arsip WHERE id = ? FOR UPDATE', [id]);
        if (!arsip) return null;
        const [[ada]] = await db.execute(
            'SELECT 1 FROM dukungan_arsip WHERE id_pengguna = ? AND id_arsip = ?', [pemilik, id]);
        if (aktif !== Boolean(ada)) {
            const sql = aktif
                ? 'INSERT INTO dukungan_arsip (id_pengguna, id_arsip) VALUES (?, ?)'
                : 'DELETE FROM dukungan_arsip WHERE id_pengguna = ? AND id_arsip = ?';
            await db.execute(sql, [pemilik, id]);
            arsip.jumlah_dukungan += aktif ? 1 : -1;
            await db.execute('UPDATE arsip SET jumlah_dukungan = ? WHERE id = ?', [arsip.jumlah_dukungan, id]);
        }
        return { didukung: aktif, jumlah_dukungan: arsip.jumlah_dukungan };
    });
}

// Pembaruan penanda tidak mengganti tanggal simpan pertama.
export async function simpan(db, id, pemilik, catatan) {
    const [hasil] = await db.execute(`
        INSERT INTO penanda_belajar (id_pengguna, id_arsip, catatan_pribadi)
        SELECT ?, id, ? FROM arsip WHERE id = ?
        ON DUPLICATE KEY UPDATE catatan_pribadi = ?`, [pemilik, catatan, id, catatan]);
    return hasil.affectedRows;
}

// Penghapusan berulang tidak memengaruhi akun lain.
export async function lepas(db, id, pemilik) {
    await db.execute('DELETE FROM penanda_belajar WHERE id_pengguna = ? AND id_arsip = ?', [pemilik, id]);
}

// Hindari memilih kolom internal maupun catatan mahasiswa lain.
export async function penanda(db, pemilik) {
    const [baris] = await db.execute(`
        SELECT a.id, a.judul, a.jenis_dokumen, a.tahun_ujian, a.tahun_ajaran,
               m.nama_matkul, p.catatan_pribadi
        FROM penanda_belajar p JOIN arsip a ON a.id = p.id_arsip
        JOIN mata_kuliah m ON m.id = a.id_matkul
        WHERE p.id_pengguna = ? ORDER BY p.dibuat_pada DESC, p.id_arsip DESC`, [pemilik]);
    return baris;
}
