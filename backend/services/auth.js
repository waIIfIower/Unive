import { createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { bersihkan } from './berkas.js';
import { transaksi } from '../config/database.js';
import { KesalahanApi, idValid } from './validasi.js';
import * as pengguna from '../repositories/pengguna.js';

const scryptAsync = promisify(scrypt);
const jedaOtp = 60;

// Terima hanya email kampus dengan domain persis dan kata sandi yang utuh.
function kredensial(data, domain) {
    const email = typeof data.email_kampus === 'string' ? data.email_kampus.trim().toLowerCase() : '';
    const [lokal, alamat] = email.split('@');
    if (email.length > 254 || !/^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@[a-z0-9.-]+$/.test(email)
        || lokal.length > 64 || alamat !== domain) {
        throw new KesalahanApi(400, 'Gunakan alamat email mahasiswa @' + domain + '.');
    }
    if (typeof data.kata_sandi !== 'string' || data.kata_sandi.length < 8 || data.kata_sandi.length > 128) {
        throw new KesalahanApi(400, 'Kata sandi harus terdiri dari 8–128 karakter.');
    }
    return email;
}

// Gunakan garam unik per akun dan scrypt dengan batas memori eksplisit.
function hashSandi(sandi, garam) {
    return scryptAsync(sandi, garam, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
}

// Pisahkan kunci OTP dari tanda tangan cookie. Tantangan acak mengikat kode ke satu login.
function hashOtp(rahasia, nilai) {
    return createHmac('sha256', rahasia).update('otp:' + nilai).digest('hex');
}

// Akses demo hanya untuk mahasiswa yang belum mengaktifkan email resmi.
function bolehDemo(akun) {
    return akun.peran === 'MAHASISWA' && !akun.sudah_terverifikasi;
}

// Dalam demo tidak ada tantangan OTP atau perubahan status email.
function hasilDemo(id) {
    return { id_pengguna: id, mode_demo: true, perlu_otp: false };
}

// Bagikan dependensi database dan transport email pada seluruh alur akun.
export function layananAuth({ pool, kirimOtp, rahasia, domain, storage, demo = false, adminDemo }) {
    // Kegagalan pengiriman membatalkan transaksi, termasuk perubahan kode sebelumnya.
    async function terbitkan(db, id, email) {
        if (!kirimOtp) throw new KesalahanApi(503, 'Konfigurasi email belum lengkap.');
        const kode = String(randomInt(1000000)).padStart(6, '0');
        const tantangan = randomBytes(32).toString('hex');
        const hash = hashOtp(rahasia, tantangan) + ':' + hashOtp(rahasia, tantangan + kode);
        if (!await pengguna.simpanOtp(db, id, hash, jedaOtp)) {
            throw new KesalahanApi(429, 'Tunggu ' + jedaOtp + ' detik sejak pengiriman terakhir.');
        }
        try {
            await kirimOtp(email, kode);
        } catch {
            throw new KesalahanApi(503, 'Pengiriman email gagal. Silakan coba lagi.');
        }
        return { id_pengguna: id, tantangan, berlaku_detik: 300, kirim_ulang_detik: jedaOtp };
    }

    // Tentukan angkatan di server dan abaikan peran atau status kiriman pengguna.
    async function registrasi(data) {
        const email = kredensial(data, domain);
        const nama = typeof data.nama_lengkap === 'string' ? data.nama_lengkap.trim() : '';
        if (!nama || nama.length > 150) throw new KesalahanApi(400, 'Nama lengkap tidak valid.');
        if (typeof data.nim !== 'string' || !/^\d{7}$/.test(data.nim)) {
            throw new KesalahanApi(400, 'Masukkan NIM tujuh digit sebagai teks.');
        }
        const tahun = 2000 + Number(data.nim.slice(0, 2));
        if (tahun > new Date().getFullYear()) throw new KesalahanApi(400, 'Angkatan NIM belum berlaku.');
        const akun = {
            nama_lengkap: nama, email_kampus: email, nim: data.nim, tahun_angkatan: tahun,
            id_fakultas: idValid(data.id_fakultas), id_prodi: idValid(data.id_prodi),
        };
        const garam = randomBytes(16).toString('hex');
        const hash = await hashSandi(data.kata_sandi, garam);
        // Satu INSERT cukup untuk demo. Mode biasa juga harus mengirim kode sebelum commit.
        async function daftar(db) {
            const id = await pengguna.daftar(db, akun, garam + ':' + hash.toString('hex'));
            if (!id) throw new KesalahanApi(400, 'Program studi tidak sesuai dengan fakultas.');
            return demo ? hasilDemo(id) : terbitkan(db, id, email);
        }
        try {
            return await (demo ? daftar(pool) : transaksi(pool, daftar));
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') throw new KesalahanApi(409, 'Email atau NIM sudah terdaftar.');
            throw error;
        }
    }

    // Login dan pengiriman ulang sama-sama memerlukan kata sandi yang benar.
    async function login(data) {
        const email = kredensial(data, domain);
        const akun = await pengguna.cariLogin(pool, email);
        const [garam, nilai] = akun?.kata_sandi_hash.split(':') ?? ['', ''];
        const aktual = await hashSandi(data.kata_sandi, garam);
        const tersimpan = Buffer.from(nilai ?? '', 'hex');
        if (aktual.length !== tersimpan.length || !timingSafeEqual(aktual, tersimpan)) {
            throw new KesalahanApi(401, 'Email atau kata sandi salah.');
        }
        if (demo) {
            if (!bolehDemo(akun)) throw new KesalahanApi(403, 'Akun ini memerlukan mode OTP.');
            return hasilDemo(akun.id);
        }
        return transaksi(pool, db => terbitkan(db, akun.id, email));
    }

    // Kembalikan penolakan setelah commit supaya hitungan kesalahan tidak ikut dibatalkan.
    async function verifikasi(data) {
        const id = idValid(data.id_pengguna);
        const { tantangan, otp } = data;
        if (typeof otp !== 'string' || !/^\d{6}$/.test(otp) ||
            typeof tantangan !== 'string' || !/^[a-f0-9]{64}$/.test(tantangan)) {
            throw new KesalahanApi(400, 'Format OTP atau tantangan tidak valid.');
        }
        const hasil = await transaksi(pool, async db => {
            const akun = await pengguna.kunciOtp(db, id);
            if (!akun?.berlaku || !akun.otp_hash) return false;
            const [token, hash] = akun.otp_hash.split(':');
            if (token !== hashOtp(rahasia, tantangan) || !/^[a-f0-9]{64}$/.test(hash)) return false;
            if (akun.jumlah_percobaan_otp >= 5) {
                throw new KesalahanApi(429, 'Batas percobaan tercapai. Minta kode baru.');
            }
            const aktual = hashOtp(rahasia, tantangan + otp);
            if (!timingSafeEqual(Buffer.from(hash), Buffer.from(aktual))) {
                await pengguna.catatKegagalan(db, id);
                return false;
            }
            await pengguna.verifikasi(db, id);
            return akun;
        });
        if (!hasil) throw new KesalahanApi(401, 'OTP salah atau sudah tidak berlaku.');
        // Persetujuan simulasi tidak berlaku setelah aktivasi email resmi.
        const buktiDemo = !hasil.sudah_terverifikasi && hasil.tautan_bukti_sementara;
        if (buktiDemo) await bersihkan(storage, 'bukti', buktiDemo);
        return id;
    }

    // Cookie satu host dapat ikut terkirim ke port demo dan presentasi yang berbeda.
    async function profil(id) {
        const akun = await pengguna.profil(pool, id);
        if (!akun?.email_kampus.endsWith('@' + domain)) return null;
        if (demo ? !bolehDemo(akun) : !akun.sudah_terverifikasi) return null;
        if (demo && await adminDemo?.(akun)) akun.peran = 'ADMIN';
        return akun;
    }

    return { demo, registrasi, login, verifikasi, profil };
}
