import { KesalahanApi } from '../services/validasi.js';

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

// Tandai mode pada cookie bertanda tangan agar sesi demo tidak berlaku di mode normal.
export function pengendaliAuth(auth) {
    const { demo } = auth;

    // Batas waktu ditandatangani agar server dapat menolak cookie kedaluwarsa.
    function buatSesi(req, res, id) {
        const sesi = { id, demo, berakhir: Date.now() + durasi };
        res.cookie('unive', sesi, { ...opsiCookie(req), signed: true, maxAge: durasi });
    }

    // Registrasi, login, dan kirim ulang menghasilkan tantangan atau sesi demo.
    function mulai(aksi, status) {
        return async (req, res) => {
            const hasil = await aksi(req.body ?? {});
            if (demo) buatSesi(req, res, hasil.id_pengguna);
            res.status(status).json(hasil);
        };
    }

    // Mode biasa baru membuka sesi setelah verifikasi kode.
    async function otp(req, res) {
        const id = await auth.verifikasi(req.body ?? {});
        buatSesi(req, res, id);
        res.json({ pesan: 'Verifikasi berhasil.' });
    }

    // Ambil data terbaru sehingga perubahan peran langsung berlaku.
    async function wajibMasuk(req, res, next) {
        const sesi = req.signedCookies.unive;
        if (sesi?.berakhir > Date.now() && sesi.demo === demo) {
            req.pengguna = await auth.profil(sesi.id);
        }
        if (!req.pengguna) throw new KesalahanApi(401, 'Silakan masuk kembali.');
        next();
    }

    // Penghapusan cookie tetap berhasil ketika sesi sudah kedaluwarsa.
    function logout(req, res) {
        res.clearCookie('unive', opsiCookie(req));
        res.sendStatus(204);
    }

    return { registrasi: mulai(auth.registrasi, 201), login: mulai(auth.login, 200), otp, wajibMasuk, logout };
}
