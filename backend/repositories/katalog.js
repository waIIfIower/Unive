import { kataKunci, ringkas } from '../../shared/matkul.js';

// Susun kondisi hanya dari kolom tetap. Nilai pengguna selalu dikirim terpisah.
function kondisi(filter, kolom) {
    const syarat = [];
    const nilai = [];
    for (const [kunci, nama] of Object.entries(kolom)) {
        if (filter[kunci] === undefined) continue;
        syarat.push(nama + ' = ?');
        nilai.push(filter[kunci]);
    }
    return { syarat, nilai };
}

// Bagikan klausa yang sama untuk pencarian singkatan dan hasil akhir.
function where(syarat) {
    return syarat.length ? 'WHERE ' + syarat.join(' AND ') : '';
}

// Kode internal hanya mengisi kolom unik, bukan kode kurikulum.
const kodePublik = "IF(m.kode_matkul LIKE 'AUTO-%', NULL, m.kode_matkul)";

// Identitas prodi membedakan mata kuliah dengan nama sama di kampus berbeda.
export async function mataKuliah(pool, filter) {
    const { syarat, nilai } = kondisi(filter, {
        id_prodi: 'm.id_prodi', id_matkul: 'm.id', semester: 'm.semester',
    });
    const [hasil] = await pool.execute(`
        SELECT m.id, m.id_prodi, m.nama_matkul, ${kodePublik} AS kode_matkul, m.semester, m.sks,
               p.nama_prodi, p.jenjang, p.kampus
        FROM mata_kuliah m JOIN program_studi p ON p.id = m.id_prodi
        ${where(syarat)}
        ORDER BY m.semester, m.nama_matkul, m.id`, nilai);
    for (const m of hasil) m.kata_kunci = kataKunci(m.nama_matkul, m.kode_matkul);
    return hasil;
}

// Daftar dan detail berbagi proyeksi metadata tanpa alamat objek privat atau kontak pengguna.
export async function arsip(pool, filter) {
    const { syarat, nilai } = kondisi(filter, {
        id_pengunggah: 'a.id_pengunggah', id: 'a.id', id_prodi: 'm.id_prodi', id_matkul: 'a.id_matkul',
        jenis_dokumen: 'a.jenis_dokumen', tahun_ujian: 'a.tahun_ujian',
        tahun_ajaran: 'a.tahun_ajaran',
    });
    if (filter.nama_dosen) {
        syarat.push('LOCATE(?, a.nama_dosen)');
        nilai.push(filter.nama_dosen);
    }
    // Hitung singkatan hanya untuk mata kuliah yang masih memiliki hasil setelah penyaringan.
    if (filter.q) {
        const [daftar] = await pool.execute(`
            SELECT DISTINCT m.id, m.nama_matkul, ${kodePublik} AS kode_matkul
            FROM arsip a JOIN mata_kuliah m ON m.id = a.id_matkul
            ${where(syarat)}`, nilai);
        if (!daftar.length) return [];
        const kata = ringkas(filter.q) || filter.q;
        const ids = daftar.filter(m => kataKunci(m.nama_matkul, m.kode_matkul).some(k => k.includes(kata)))
            .map(m => m.id);
        const cocok = ['LOCATE(?, a.judul)', 'LOCATE(?, m.nama_matkul)', `LOCATE(?, ${kodePublik})`];
        if (ids.length) cocok.push('a.id_matkul IN (' + ids.map(() => '?').join(', ') + ')');
        syarat.push('(' + cocok.join(' OR ') + ')');
        nilai.push(filter.q, filter.q, filter.q, ...ids);
    }
    const [hasil] = await pool.execute(`
        SELECT a.id, a.id_pengunggah, a.id_matkul, a.judul, a.jenis_dokumen, a.tahun_ujian, a.tahun_ajaran,
               a.periode_semester, a.nama_dosen, a.format_berkas,
               a.ada_kunci_resmi, a.jumlah_dukungan, a.dibuat_pada, u.nama_lengkap AS pengunggah,
               m.nama_matkul, m.id_prodi, p.nama_prodi, p.jenjang, p.kampus
        FROM arsip a JOIN mata_kuliah m ON m.id = a.id_matkul
        JOIN program_studi p ON p.id = m.id_prodi
        JOIN pengguna u ON u.id = a.id_pengunggah
        ${where(syarat)}
        ORDER BY a.dibuat_pada DESC, a.id DESC
        ${filter.terbaru ? 'LIMIT 5' : ''}`, nilai);
    return hasil;
}
