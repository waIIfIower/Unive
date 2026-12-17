import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { buatAplikasi } from '../app.js';
import { tetapkanAdmin } from '../repositories/pengguna.js';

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
    const app = buatAplikasi({
        pool, domain: 'student.upi.edu', rahasia: randomBytes(32).toString('hex'),
        kirimOtp: async (email, otp) => {
            if (gagalKirim) throw new Error('SMTP uji gagal');
            kode = otp;
        },
    });
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');

    // Uji lewat endpoint dan cookie HTTP yang dipakai browser.
    async function api(jalur, status, data, cookie = '') {
        const respons = await fetch('http://127.0.0.1:' + server.address().port + '/api' + jalur, {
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
        aktif = (await api('/auth/kirim-ulang', 200, login)).isi;
        await api('/auth/otp', 401, pesan);
    });

    await t.test('OTP sekali pakai, profil privat, cookie, admin, logout dan login baru', async () => {
        const data = { ...aktif, otp: kode };
        const hasil = await Promise.all([1, 2].map(() => fetch(
            'http://127.0.0.1:' + server.address().port + '/api/auth/otp', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
            }
        )));
        assert.deepEqual(hasil.map(r => r.status).sort(), [200, 401]);
        const header = hasil.find(r => r.ok).headers.get('set-cookie');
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
        const baru = (await api('/auth/login', 200, login)).isi;
        await api('/auth/otp', 200, { ...baru, otp: kode });
    });
});
