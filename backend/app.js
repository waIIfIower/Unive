import express from 'express';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { pengendaliAuth } from './controllers/auth.js';
import { layananAuth } from './services/auth.js';
import { ruteBelajar } from './controllers/belajar.js';
import { ruteKontribusi } from './controllers/kontribusi.js';
import { katalog } from './services/katalog.js';
import { KesalahanApi } from './services/validasi.js';

// Bentuk aplikasi dengan dependensi yang dapat diganti oleh lingkungan pengujian.
export function buatAplikasi(opsi) {
    const { pool, rahasia } = opsi;
    if (!rahasia || rahasia.length < 32) throw new Error('SESSION_SECRET minimal 32 karakter.');
    const app = express();
    const api = express.Router();
    const auth = pengendaliAuth(layananAuth(opsi));
    const baca = katalog(pool);
    app.disable('x-powered-by');
    // Hitung batas permintaan setelah satu proksi masuk Render.
    if (opsi.render) app.set('trust proxy', 1);
    app.use('/api', api);

    // Hindari penyimpanan respons akun dan tantangan di cache perantara.
    api.use((req, res, next) => {
        res.set('Cache-Control', 'no-store');
        next();
    });

    api.use(express.json({ limit: '64kb' }));

    // Direktori publik terbatas pada data yang diperlukan formulir pendaftaran.
    api.get('/fakultas', async (req, res) => res.json(await baca.fakultas()));
    api.get('/prodi', async (req, res) => res.json(await baca.prodi(req.query.id_fakultas)));
    // Izinkan pemilik menghapus sesi sekalipun batas percobaan masuk telah tercapai.
    api.post('/auth/logout', auth.logout);

    // Batasi permintaan autentikasi per alamat IP di samping batas OTP per akun.
    api.use(cookieParser(rahasia));
    api.use('/auth', rateLimit({
        windowMs: 60000, limit: 40, standardHeaders: true, legacyHeaders: false,
        message: { pesan: 'Terlalu banyak permintaan. Coba lagi sebentar.' },
    }));
    api.post('/auth/registrasi', auth.registrasi);
    api.post('/auth/login', auth.login);
    // Jalur OTP hanya tersedia saat verifikasi email diaktifkan.
    if (!opsi.demo) {
        api.post('/auth/kirim-ulang', auth.login);
        api.post('/auth/otp', auth.otp);
    }

    // Seluruh endpoint setelah batas ini bersifat privat, termasuk dokumen dan catatan pribadi.
    api.use(auth.wajibMasuk);
    ruteKontribusi(api, opsi);
    ruteBelajar(api, opsi);
    api.get('/profil', (req, res) => res.json(req.pengguna));
    // Direktori lengkap dan metadata arsip hanya tersedia setelah pemeriksaan sesi.
    api.get('/direktori', async (req, res) => res.json(await baca.direktori()));
    api.get('/mata-kuliah', async (req, res) => res.json(await baca.mataKuliah(req.query)));
    api.get('/arsip', async (req, res) => res.json(await baca.arsip(req.query)));
    api.get('/arsip/:id', async (req, res) => res.json(await baca.detail(req.params.id)));
    api.use((req, res) => res.status(404).json({ pesan: 'Endpoint tidak ditemukan.' }));

    // Sembunyikan rincian koneksi, SQL, dan kredensial dari respons kesalahan.
    app.use((error, req, res, next) => {
        if (res.headersSent || res.destroyed) return next(error);
        if (error instanceof KesalahanApi) return res.status(error.status).json({ pesan: error.message });
        if (error.status === 415) return res.status(415).json({ pesan: 'Format permintaan tidak didukung.' });
        if (error.status === 413) return res.status(413).json({ pesan: 'Ukuran unggahan melebihi batas.' });
        if (error.status === 400) {
            return res.status(error.status).json({ pesan: 'Periksa format dan ukuran JSON.' });
        }
        console.error('Kesalahan API:', error.code ?? error.name);
        res.status(500).json({ pesan: 'Permintaan gagal diproses.' });
    });
    return app;
}
