import { domainAkun, sajikanWeb, serverPresentasi } from './config/presentasi.js';
import { readFile } from 'node:fs/promises';
import { penyimpanan } from './repositories/storage.js';
import { buatAplikasi } from './app.js';
import { buatPool } from './config/database.js';
import { pengirimEmail } from './config/email.js';

// Baca konfigurasi privat sekali saat backend dijalankan.
const pool = buatPool();
// Mode demo hanya boleh aktif secara eksplisit pada mesin pengembangan.
const render = process.env.RENDER === 'true';
const produksi = process.env.NODE_ENV === 'production';
if (render && !produksi) throw new Error('Render memerlukan NODE_ENV=production.');
const demo = !render && process.env.MODE_DEMO_LOKAL === 'true' && process.env.NODE_ENV === 'development';
// Presentasi memakai domain simulasi dan pilihan admin sendiri di mesin pengembang.
// Akses alternatif untuk browser yang menolak sertifikat mandiri, khusus demo loopback.
const demoHttp = process.argv.includes('--demo-http');
const presentasi = demoHttp || process.argv.includes('--presentasi');
if (presentasi && !demo) throw new Error('Presentasi memerlukan mode demo lokal aktif.');
const berkasAdmin = presentasi ? './.env.admin-presentasi' : './.env.admin-demo';
const host = render ? '0.0.0.0' : demo ? '127.0.0.1' : (process.env.HOST || '127.0.0.1');
let port = Number(process.env.PORT || 3000);
if (demoHttp) port = 3444;
else if (presentasi) port = Number(process.env.PORT_PRESENTASI || 3443);
const kirimOtp = demo ? null : pengirimEmail(process.env);
if (demo) console.warn('Demo lokal aktif. Akun mahasiswa belum terverifikasi dapat masuk tanpa OTP.');
if (!demo && !kirimOtp) console.warn('Pengiriman OTP belum dikonfigurasi.');
const app = buatAplikasi({
    pool,
    render,
    storage: penyimpanan(process.env),
    // Muat ulang pilihan admin tanpa memulai ulang server atau memberi peran permanen.
    async adminDemo(akun) {
        try {
            const pilihan = JSON.parse(await readFile(new URL(berkasAdmin, import.meta.url), 'utf8'));
            return pilihan.id === akun.id && pilihan.email === akun.email_kampus;
        } catch {
            return false;
        }
    },
    demo,
    kirimOtp,
    rahasia: process.env.SESSION_SECRET,
    domain: domainAkun(presentasi),
});

// Render menangani HTTPS. React dan REST memakai domain yang sama.
if (produksi) {
    app.get('/healthz', (_req, res) => res.sendStatus(200));
    sajikanWeb(app);
}

// Gunakan loopback saat pengembangan dan tutup koneksi saat proses dihentikan.
const server = presentasi ? serverPresentasi(app, { demoHttp }) : app;
const pendengar = server.listen(port, host, () => {
    const aktif = pendengar.address().port;
    if (demoHttp) console.log('Demo Unive siap di http://127.0.0.1:' + aktif + '/masuk');
    else if (presentasi) console.log('Unive siap di https://localhost:' + aktif);
    else console.log('API Unive aktif pada port', aktif);
});
for (const sinyal of ['SIGINT', 'SIGTERM']) {
    process.once(sinyal, () => pendengar.close(() => pool.end()));
}
