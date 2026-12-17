import { readFile } from 'node:fs/promises';
import { bukaDatabase } from '../config/database.js';
import { daftarProdi } from '../repositories/prodi.js';

// Terapkan skema dan data awal hanya bila opsi impor diberikan secara eksplisit.
const impor = process.argv.includes('--impor');
const koneksi = await bukaDatabase({ impor });
try {
    if (impor) {
        for (const nama of ['schema.sql', 'seed.sql']) {
            const berkas = new URL('../../database/' + nama, import.meta.url);
            await koneksi.query(await readFile(berkas, 'utf8'));
        }
    }

    // Pemeriksaan baca juga dapat dijalankan terpisah tanpa mengubah database.
    const prodi = await daftarProdi(koneksi);
    console.log('Jumlah program studi:', prodi.length);
    console.table(prodi.filter(item => item.nama_prodi === 'Ilmu Komputer'));
    if (!prodi.length) throw new Error('Direktori program studi kosong.');
} finally {
    await koneksi.end();
}
