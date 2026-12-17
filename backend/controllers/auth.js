import { profil } from '../repositories/pengguna.js';
import { KesalahanApi } from '../services/auth.js';

const durasi = 8 * 60 * 60 * 1000;

// Samakan atribut cookie saat dibuat dan dihapus.
function opsiCookie(req) {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: req.secure || process.env.NODE_ENV === 'production',
        path: '/api',
    };
}

// Terbitkan sesi hanya sesudah OTP berhasil dikonsumsi di database.
export function pengendaliAuth(auth, pool) {
    // Informasi tantangan dikirim lewat API, kode hanya lewat email.
    async function registrasi(req, res) {
        res.status(201).json(await auth.registrasi(req.body ?? {}));
    }

    // Pengiriman ulang menghasilkan tantangan pengganti.
    async function login(req, res) {
        res.json(await auth.login(req.body ?? {}));
    }

    // Batas waktu ditandatangani agar server dapat menolak cookie kedaluwarsa.
    async function otp(req, res) {
        const id = await auth.verifikasi(req.body ?? {});
        const sesi = { id, berakhir: Date.now() + durasi };
        res.cookie('unive', sesi, { ...opsiCookie(req), signed: true, maxAge: durasi });
        res.json({ pesan: 'Verifikasi berhasil.' });
    }

    // Ambil data terbaru sehingga perubahan peran langsung berlaku.
    async function wajibMasuk(req, res, next) {
        const sesi = req.signedCookies.unive;
        if (sesi?.berakhir > Date.now()) req.pengguna = await profil(pool, sesi.id);
        if (!req.pengguna) throw new KesalahanApi(401, 'Silakan masuk kembali.');
        next();
    }

    // Penghapusan cookie tetap berhasil ketika sesi sudah kedaluwarsa.
    function logout(req, res) {
        res.clearCookie('unive', opsiCookie(req));
        res.sendStatus(204);
    }

    return { registrasi, login, otp, wajibMasuk, logout };
}
