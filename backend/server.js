import { buatAplikasi } from './app.js';
import { buatPool } from './config/database.js';
import { pengirimEmail } from './config/email.js';

// Baca konfigurasi privat sekali saat backend dijalankan.
const pool = buatPool();
const kirimOtp = pengirimEmail(process.env);
if (!kirimOtp) console.warn('SMTP belum dikonfigurasi. Pengiriman OTP belum aktif.');
const app = buatAplikasi({
    pool,
    kirimOtp,
    rahasia: process.env.SESSION_SECRET,
    domain: process.env.DOMAIN_KAMPUS?.trim().toLowerCase() || 'student.upi.edu',
});

// Gunakan loopback saat pengembangan dan tutup koneksi saat proses dihentikan.
const port = Number(process.env.PORT || 3000);
const server = app.listen(port, process.env.HOST || '127.0.0.1', () => {
    console.log('API Unive aktif pada port', port);
});
for (const sinyal of ['SIGINT', 'SIGTERM']) {
    process.once(sinyal, () => server.close(() => pool.end()));
}
