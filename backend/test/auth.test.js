import { pengirimEmail } from '../config/email.js';
import { storageUji, ujiKontribusi } from './kontribusi.js';
import { ujiKatalog } from './katalog.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { buatAplikasi } from '../app.js';
import { cariAdminDemo, tetapkanAdmin } from '../repositories/pengguna.js';

// Pengujian hanya boleh membuat skema sementara pada MySQL lokal yang dipilih khusus.
const socketPath = process.env.UNIVE_TEST_SOCKET;
test('Alur akun Unive lewat HTTP dan MySQL', {
    skip: socketPath ? false : 'Isi UNIVE_TEST_SOCKET dengan soket MySQL uji lokal.',
}, async t => {
    const opsi = { socketPath, user: process.env.UNIVE_TEST_USER || 'root',
        password: process.env.UNIVE_TEST_PASSWORD };
    const database = 'unive_uji_' + randomBytes(8).toString('hex');
    const induk = await mysql.createConnection(opsi);
    await induk.query('CREATE DATABASE ?? CHARACTER SET utf8mb4', [database]);
    const pool = mysql.createPool({ ...opsi, database, multipleStatements: true });
    let server;

    // Hanya hapus skema acak yang dibuat di atas.
    t.after(async () => {
        server?.close();
        await pool.end();
        await induk.query('DROP DATABASE ??', [database]);
        await induk.end();
    });
    for (const nama of ['schema.sql', 'seed.sql']) {
        await pool.query(await readFile(new URL('../../database/' + nama, import.meta.url), 'utf8'));
    }

    // Tampung surat di memori tanpa mengirim email ke mahasiswa sungguhan.
    let kode;
    let gagalKirim = false;
    const rahasia = randomBytes(32).toString('hex');
    // Jalankan adapter Brevo yang sama dengan produksi. Hanya permintaan keluar yang disimulasikan.
    const asli = globalThis.fetch;
    const kirimOtp = pengirimEmail({ BREVO_API_KEY: 'uji', SMTP_FROM: 'pengirim@example.org' });
    let penerima = 'uji@student.upi.edu';
    const terkirim = [];
    t.mock.method(globalThis, 'fetch', async (url, opsi) => {
        if (String(url).startsWith('http://127.0.0.1:')) return asli(url, opsi);
        assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
        assert.equal(opsi.method, 'POST');
        assert.equal(opsi.headers['api-key'], 'uji');
        const surat = JSON.parse(opsi.body);
        assert.equal(surat.sender.email, 'pengirim@example.org');
        assert.equal(surat.to.length, 1);
        assert.equal(surat.to[0].email, penerima);
        if (gagalKirim) return new Response(null, { status: 401 });
        kode = surat.textContent.match(/\b\d{6}\b/)[0];
        terkirim.push(surat.to[0].email);
        return new Response(null, { status: 201 });
    });
    const app = buatAplikasi({ pool, domain: 'student.upi.edu', rahasia, kirimOtp, render: true });
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');

    // Uji lewat endpoint dan cookie HTTP yang dipakai browser.
    async function api(jalur, status, data, cookie = '', tujuan = server) {
        const respons = await fetch('http://127.0.0.1:' + tujuan.address().port + '/api' + jalur, {
            method: data ? 'POST' : 'GET',
            headers: { 'Content-Type': 'application/json', cookie },
            body: JSON.stringify(data),
        });
        assert.equal(respons.status, status, jalur + ' menerima ' + respons.status);
        const header = respons.headers.get('set-cookie');
        return { isi: status === 204 ? null : await respons.json(), header };
    }

    const unit = (await api('/fakultas', 200)).isi;
    const fakultas = unit.find(f => f.kode_fakultas === 'FPMIPA');
    const prodi = (await api('/prodi?id_fakultas=' + fakultas.id, 200)).isi;
    const akun = {
        nama_lengkap: 'Mahasiswa Simulasi', nim: '2401234', peran: 'ADMIN',
        email_kampus: ' UJI@STUDENT.UPI.EDU ', kata_sandi: 'SandiSimulasi2026',
        id_fakultas: fakultas.id, id_prodi: prodi.find(p => p.nama_prodi === 'Ilmu Komputer').id,
    };
    const login = { email_kampus: 'uji@student.upi.edu', kata_sandi: akun.kata_sandi };
    let pertama;
    await t.test('Direktori dan pendaftaran menolak data yang tidak sesuai', async () => {
        assert.equal(unit.length, 15);
        assert.ok(prodi.every(p => p.id_fakultas === fakultas.id));
        await api('/prodi?id_fakultas=x', 400);
        await api('/arsip', 401);
        await api('/profil', 401);
        await api('/auth/registrasi', 400, { ...akun, email_kampus: 'uji@student.upi.edu.example' });
        await api('/auth/registrasi', 400, { ...akun, nim: 'abcdefg' });
        await api('/auth/registrasi', 400, { ...akun, id_fakultas: 999999 });
        gagalKirim = true;
        await api('/auth/registrasi', 503, akun);
        gagalKirim = false;
        pertama = (await api('/auth/registrasi', 201, akun)).isi;
        assert.match(kode, /^\d{6}$/);
        assert.equal(pertama.otp, undefined);
        await api('/auth/registrasi', 409, { ...akun, email_kampus: 'lain@student.upi.edu' });
        await api('/auth/registrasi', 409, { ...akun, nim: '2401235' });
        await assert.rejects(tetapkanAdmin(pool, login.email_kampus));
        await api('/auth/login', 401, { ...login, kata_sandi: 'sandisalah' });
        await api('/auth/kirim-ulang', 429, login);
    });

    // Geser waktu di skema uji agar pengujian tidak menunggu lima menit.
    async function lewatiJeda() {
        await pool.query('UPDATE pengguna SET otp_terakhir_dikirim_pada = NOW() - INTERVAL 61 SECOND');
    }

    // Dua permintaan serentak lewat proksi HTTPS hanya boleh menghasilkan satu keberhasilan.
    async function serentak(jalur, data, penolakan) {
        const url = 'http://127.0.0.1:' + server.address().port + '/api/auth/' + jalur;
        const hasil = await Promise.all([1, 2].map(() => fetch(url, {
            method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https' },
            body: JSON.stringify(data),
        })));
        assert.deepEqual(hasil.map(r => r.status).sort(), [200, penolakan]);
        return hasil.find(r => r.ok);
    }

    let aktif;
    await t.test('Lima kesalahan, kedaluwarsa, dan penerbitan ulang OTP', async () => {
        const salah = kode === '000000' ? '111111' : '000000';
        for (let i = 0; i < 5; i++) {
            await api('/auth/otp', 401, { ...pertama, otp: salah });
        }
        await api('/auth/otp', 429, { ...pertama, otp: kode });
        await lewatiJeda();
        const lama = (await api('/auth/kirim-ulang', 200, login)).isi;
        const pesan = { ...lama, otp: kode };
        await pool.query('UPDATE pengguna SET otp_kedaluwarsa_pada = NOW() - INTERVAL 1 SECOND');
        await api('/auth/otp', 401, pesan);
        await lewatiJeda();
        const jumlah = terkirim.length;
        aktif = await (await serentak('kirim-ulang', login, 429)).json();
        assert.equal(terkirim.length, jumlah + 1);
        await api('/auth/otp', 401, pesan);
        // Jika kirim ulang gagal, OTP aktif tetap sah untuk uji berikutnya.
        await lewatiJeda();
        gagalKirim = true;
        await api('/auth/kirim-ulang', 503, login);
        gagalKirim = false;
    });

    await t.test('OTP sekali pakai, profil privat, cookie, admin, logout dan login baru', async () => {
        const data = { ...aktif, otp: kode };
        const hasil = await serentak('otp', data, 401);
        const header = hasil.headers.get('set-cookie');
        assert.match(header, /Secure/);
        assert.match(header, /HttpOnly/);
        assert.match(header, /SameSite=Lax/);
        const cookie = header.split(';')[0];
        await api('/profil', 401, undefined, cookie + 'x');
        const profil = (await api('/profil', 200, undefined, cookie)).isi;
        assert.equal(profil.email_kampus, login.email_kampus);
        assert.equal(profil.peran, 'MAHASISWA');
        assert.equal(profil.tahun_angkatan, 2024);
        assert.equal(profil.kata_sandi_hash, undefined);
        assert.equal(profil.otp_hash, undefined);
        await tetapkanAdmin(pool, login.email_kampus);
        assert.equal((await api('/profil', 200, undefined, cookie)).isi.peran, 'ADMIN');
        const keluar = await api('/auth/logout', 204, {}, cookie);
        assert.match(keluar.header, /^unive=;/);
        await api('/profil', 401, undefined, keluar.header.split(';')[0]);
        const jumlah = terkirim.length;
        const baru = (await api('/auth/login', 200, login)).isi;
        assert.equal(terkirim.length, jumlah + 1);
        assert.notEqual(baru.tantangan, aktif.tantangan);
        await api('/auth/otp', 200, { ...baru, otp: kode });
    });

    // Kedua mode berbagi kunci dan skema agar pengujian benar-benar memeriksa pemisahan sesi.
    await t.test('Demo tanpa SMTP dan peralihan kembali ke OTP', async t => {
        const storage = storageUji();
        const demo = buatAplikasi({ pool, rahasia, domain: 'student.upi.edu', demo: true, storage,
            adminDemo: akun => akun.email_kampus === 'pengelola@student.upi.edu' })
            .listen(0, '127.0.0.1');
        t.after(() => demo.close());
        await once(demo, 'listening');
        const data = { ...akun, nim: '2401987', email_kampus: 'demo@student.upi.edu' };
        const daftar = await api('/auth/registrasi', 201, data, '', demo);
        assert.equal(daftar.isi.perlu_otp, false);
        const cookie = daftar.header.split(';')[0];
        const profil = (await api('/profil', 200, undefined, cookie, demo)).isi;
        assert.equal(profil.sudah_terverifikasi, 0);
        assert.equal(profil.peran, 'MAHASISWA');
        assert.deepEqual(await cariAdminDemo(pool, data.email_kampus), { id: profil.id, email: data.email_kampus });
        await assert.rejects(tetapkanAdmin(pool, data.email_kampus));
        await api('/profil', 401, undefined, cookie);
        await t.test('Sesi demo kampus tidak berlaku di server presentasi', async t => {
            const presentasi = buatAplikasi({ pool, rahasia, domain: 'unive.test', demo: true, storage })
                .listen(0, '127.0.0.1');
            t.after(() => presentasi.close());
            await once(presentasi, 'listening');
            await api('/profil', 401, undefined, cookie, presentasi);
        });
        await t.test('Katalog, detail dan kombinasi filter', () => ujiKatalog(pool, api, demo, cookie, profil));
        await t.test('Verifikasi, CRUD, berkas, diskusi, dukungan dan penanda lintas prodi', () =>
            ujiKontribusi({ demo, api, data, profil, cookie, storage }));
        await api('/auth/logout', 204, {}, cookie, demo);
        await api('/auth/login', 401, { ...data, kata_sandi: 'sandi-salah' }, '', demo);
        await api('/auth/login', 403, login, '', demo);
        const masuk = await api('/auth/login', 200, data, '', demo);
        assert.ok(masuk.header);
        penerima = data.email_kampus;
        const normal = await api('/auth/login', 200, data);
        assert.equal(normal.header, null);
        const masukResmi = await api('/auth/otp', 200, { ...normal.isi, otp: kode });
        const resmi = (await api('/profil', 200, undefined, masukResmi.header.split(';')[0])).isi;
        assert.equal(resmi.status_verifikasi_prodi, 'BELUM_DIAJUKAN');
        assert.equal(await cariAdminDemo(pool, data.email_kampus), undefined);
        await api('/profil', 401, undefined, masuk.header.split(';')[0], demo);
        await api('/auth/login', 403, data, '', demo);
    });
});
