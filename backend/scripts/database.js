import { readFile } from 'node:fs/promises';
import { bukaDatabase } from '../config/database.js';
import { daftarProdi } from '../repositories/prodi.js';

// Terapkan skema, data awal, atau katalog mata kuliah hanya bila opsi diberikan secara eksplisit.
const impor = process.argv.includes('--impor');
const imporMatkul = process.argv.includes('--matkul');
const koneksi = await bukaDatabase({ impor: impor || imporMatkul });
try {
    if (impor) {
        for (const nama of ['schema.sql', 'seed.sql']) {
            const berkas = new URL('../../database/' + nama, import.meta.url);
            await koneksi.query(await readFile(berkas, 'utf8'));
        }

        // Skema lama mewajibkan periode meskipun semester mata kuliah belum diketahui.
        const [wajib] = await koneksi.query(`
            SELECT COLUMN_NAME FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'arsip'
            AND COLUMN_NAME IN ('tahun_ajaran', 'periode_semester') AND IS_NULLABLE = 'NO'`);
        if (wajib.length) await koneksi.query(`
            ALTER TABLE arsip MODIFY tahun_ajaran CHAR(9) NULL,
            MODIFY periode_semester ENUM('GANJIL','GENAP','PENDEK') NULL`);
    }
    if (imporMatkul) {
        const berkas = new URL('../../database/seed_matkul.sql', import.meta.url);
        const isi = await readFile(berkas, 'utf8');
        // Kirim beberapa prodi sekaligus tanpa memotong pernyataan atau transaksi SQL.
        const blok = isi.trim().split(/(?<=;)\s*\n\s*\n/);
        const perPaket = 10;
        for (let i = 0; i < blok.length; i += perPaket) {
            await koneksi.query(blok.slice(i, i + perPaket).join('\n'));
        }
        const [[{ total }]] = await koneksi.query('SELECT COUNT(*) AS total FROM mata_kuliah');
        console.log('Jumlah mata kuliah:', total);
    }

    // Pemeriksaan baca juga dapat dijalankan terpisah tanpa mengubah database.
    const prodi = await daftarProdi(koneksi);
    console.log('Jumlah program studi:', prodi.length);
    if (!prodi.length) throw new Error('Direktori program studi kosong.');
} finally {
    await koneksi.end();
}
