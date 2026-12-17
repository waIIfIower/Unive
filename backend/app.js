import express from 'express';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { pengendaliAuth } from './controllers/auth.js';
import { layananAuth, KesalahanApi, idValid } from './services/auth.js';
import { daftarFakultas, daftarProdi } from './repositories/prodi.js';

// Bentuk aplikasi dengan dependensi yang dapat diganti oleh lingkungan pengujian.
export function buatAplikasi(opsi) {
    const { pool, rahasia } = opsi;
    if (!rahasia || rahasia.length < 32) throw new Error('SESSION_SECRET minimal 32 karakter.');
    const app = express();
    const api = express.Router();
    const auth = pengendaliAuth(layananAuth(opsi), pool);
    app.disable('x-powered-by');
    app.use(express.json({ limit: '16kb' }));
    app.use(cookieParser(rahasia));
    app.use('/api', api);

    // Hindari penyimpanan respons akun dan tantangan di cache perantara.
    api.use((req, res, next) => {
        res.set('Cache-Control', 'no-store');
        next();
    });

    // Direktori publik terbatas pada data yang diperlukan formulir pendaftaran.
    api.get('/fakultas', async (req, res) => {
        res.json(await daftarFakultas(pool));
    });
    api.get('/prodi', async (req, res) => {
        res.json(await daftarProdi(pool, idValid(req.query.id_fakultas)));
    });

    // Batasi permintaan autentikasi per alamat IP di samping batas OTP per akun.
    api.use('/auth', rateLimit({
        windowMs: 60000, limit: 40, standardHeaders: true, legacyHeaders: false,
        message: { pesan: 'Terlalu banyak permintaan. Coba lagi sebentar.' },
    }));
    api.post('/auth/registrasi', auth.registrasi);
    api.post('/auth/login', auth.login);
    api.post('/auth/kirim-ulang', auth.login);
    api.post('/auth/otp', auth.otp);
    api.post('/auth/logout', auth.logout);

    // Seluruh endpoint setelah batas ini bersifat privat, termasuk arsip pada tahap mendatang.
    api.use(auth.wajibMasuk);
    api.get('/profil', (req, res) => res.json(req.pengguna));
    api.use((req, res) => res.status(404).json({ pesan: 'Endpoint tidak ditemukan.' }));

    // Sembunyikan rincian koneksi, SQL, dan kredensial dari respons kesalahan.
    app.use((error, req, res, next) => {
        if (error instanceof KesalahanApi) return res.status(error.status).json({ pesan: error.message });
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ pesan: 'Email atau NIM sudah terdaftar.' });
        }
        if (error.status === 400 || error.status === 413) {
            return res.status(error.status).json({ pesan: 'Periksa format dan ukuran JSON.' });
        }
        console.error('Kesalahan API:', error.code ?? error.name);
        res.status(500).json({ pesan: 'Permintaan gagal diproses.' });
    });
    return app;
}
