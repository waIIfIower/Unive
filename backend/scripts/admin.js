import { buatPool } from '../config/database.js';
import { tetapkanAdmin } from '../repositories/pengguna.js';

// Hanya pengelola database yang menjalankan perintah ini dengan email pilihannya.
const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw new Error('Gunakan npm run admin:set -- email_mahasiswa');
const pool = buatPool();
try {
    await tetapkanAdmin(pool, email);
    console.log('Akun terverifikasi telah ditetapkan sebagai admin.');
} finally {
    await pool.end();
}
