import express from 'express';
import { createServer } from 'node:https';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// CLI admin dan server memakai domain akun yang sama.
export function domainAkun(presentasi) {
    return presentasi ? 'unive.test' : process.env.DOMAIN_KAMPUS?.trim().toLowerCase() || 'student.upi.edu';
}

// Sertifikat hanya berlaku untuk mesin lokal, tanpa mengubah daftar kepercayaan sistem.
function sertifikatLokal() {
    const kunci = fileURLToPath(new URL('../localhost.key', import.meta.url));
    const sertifikat = fileURLToPath(new URL('../localhost.pem', import.meta.url));
    if (!existsSync(kunci) && !existsSync(sertifikat)) {
        execFileSync('openssl', [
            'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '90',
            '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1',
            '-keyout', kunci, '-out', sertifikat,
        ], { stdio: 'pipe' });
    }
    return { key: readFileSync(kunci), cert: readFileSync(sertifikat) };
}

// Sajikan hanya keluaran Vite. Rute REST sudah dipasang sebelum fallback React Router.
export function sajikanWeb(app, { presentasi = false } = {}) {
    const dist = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
    const index = join(dist, 'index.html');
    if (!existsSync(index)) throw new Error('Jalankan npm run build di folder frontend.');
    // Baca ulang index.html agar build frontend baru langsung terbaca tanpa merujuk aset lama.
    app.get(/^\/(?:masuk|daftar|jelajahi|profil|tersimpan|unggah|mata-kuliah\/\d+|arsip(?:\/\d+(?:\/edit)?)?)?\/?$/, async (req, res) => {
        let halaman = await readFile(index, 'utf8');
        if (presentasi) halaman = halaman.replace('<head>', '<head><meta name="unive-presentasi" content="aktif">');
        res.set('Cache-Control', 'no-store').type('html').send(halaman);
    });
    app.use('/assets', express.static(join(dist, 'assets'), { index: false, dotfiles: 'deny' }));
}

// Sertifikat mandiri dan penanda demo hanya dipakai di komputer lokal.
export function serverPresentasi(app, { demoHttp = false } = {}) {
    sajikanWeb(app, { presentasi: true });
    return demoHttp ? app : createServer(sertifikatLokal(), app);
}
