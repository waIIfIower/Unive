import { writeFile } from 'node:fs/promises';
import { buatPool } from '../config/database.js';
import { domainAkun } from '../config/presentasi.js';
import { cariAdminDemo } from '../repositories/pengguna.js';

// Pilih akun simulasi yang sudah ada melalui terminal lokal, tanpa mengubah peran MySQL.
if (process.env.RENDER === 'true' || process.env.NODE_ENV !== 'development' || process.env.MODE_DEMO_LOKAL !== 'true') {
    throw new Error('Perintah ini hanya untuk demo lokal.');
}
const presentasi = process.argv[2] === '--presentasi';
const pilihan = presentasi ? '../.env.admin-presentasi' : '../.env.admin-demo';
const email = process.argv[presentasi ? 3 : 2]?.trim().toLowerCase();
if (!email) throw new Error('Masukkan email admin demo atau nonaktif.');
let isi = '';
if (email !== 'nonaktif') {
    const domain = domainAkun(presentasi);
    if (!email.endsWith('@' + domain)) throw new Error('Gunakan akun @' + domain + '.');
    const pool = buatPool();
    try {
        const akun = await cariAdminDemo(pool, email);
        if (!akun) throw new Error('Pilih akun demo terpisah yang belum mengajukan verifikasi.');
        isi = JSON.stringify(akun);
    } finally {
        await pool.end();
    }
}
// Pencabutan hak lokal tetap bisa dilakukan ketika database tidak tersedia.
await writeFile(new URL(pilihan, import.meta.url), isi, { mode: 0o600 });
console.log('Pilihan admin demo diperbarui. Muat ulang profil.');
