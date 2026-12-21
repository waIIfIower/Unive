import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { kontribusi } from '../services/kontribusi.js';
import { penyimpanan } from '../repositories/storage.js';
import { storageUji } from './kontribusi.js';

// Jalur kegagalan dapat diuji tanpa server MySQL maupun akun cloud.
test('Unggahan ditolak sebelum disimpan atau dibatalkan jika pencatatan gagal', async () => {
    const storage = storageUji();
    const profil = { peran: 'MAHASISWA', status_verifikasi_prodi: 'BELUM_DIAJUKAN' };
    const pdf = await readFile(new URL('../../database/simulasi/UAS-ASD-2024.pdf', import.meta.url));
    const file = new File([pdf], 'ujian.pdf', { type: 'application/pdf' });
    // Saat Storage gagal, tidak ada baris yang boleh ditulis dan detail internal tidak dikirim.
    const gagal = { simpan: async () => { throw new Error('Rahasia internal'); } };
    await assert.rejects(kontribusi({}, gagal).ajukan(profil, file),
        error => error.status === 503 && !error.message.includes('Rahasia'));
    // Usulan tanpa judul harus ditolak sebelum mencoba layanan penyimpanan.
    const kontributor = { ...profil, status_verifikasi_prodi: 'DISETUJUI' };
    await assert.rejects(kontribusi({}, gagal).tambah(kontributor, { nama_matkul: 'Riset Informatika' }, file),
        { status: 400 });
    // Simulasikan kegagalan pencatatan bukti setelah upload.
    const rusak = { execute: async () => { throw new Error('Database uji gagal'); } };
    await assert.rejects(kontribusi(rusak, storage).ajukan(profil, file), /Database uji gagal/);
    assert.equal(storage.objek.size, 0);
});

// URL yang salah harus ditolak secara lokal sebelum ada permintaan ke jaringan.
test('Arsip dan bukti hanya dapat diakses melalui bucket masing-masing', async t => {
    const env = { SUPABASE_URL: 'https://example.invalid', SUPABASE_SECRET_KEY: 'uji',
        BUCKET_ARSIP: 'arsip', BUCKET_BUKTI: 'bukti' };
    assert.throws(() => penyimpanan({ ...env, BUCKET_BUKTI: 'arsip' }), /bucket berbeda/);
    const unduh = t.mock.method(globalThis, 'fetch', async () => new Response('contoh'));
    const storage = penyimpanan(env);
    const url = env.SUPABASE_URL + '/storage/v1/object/authenticated/arsip/12345678-abcd-4321-9876-123456789abc.pdf';
    await assert.rejects(storage.alir('bukti', url), /Lokasi objek/);
    await assert.rejects(storage.hapus('arsip', url + '/lain'), /Lokasi objek/);
    assert.equal(unduh.mock.callCount(), 0);
    assert.equal(await new Response(await storage.alir('arsip', url)).text(), 'contoh');
    assert.equal(unduh.mock.callCount(), 1);
});
