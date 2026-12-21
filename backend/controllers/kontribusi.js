import express from 'express';
import { idValid, KesalahanApi } from '../services/validasi.js';
import { batasBerkas } from '../../shared/dokumen.js';
import { kontribusi, wajibKontributor } from '../services/kontribusi.js';
import { kirimBerkas } from './belajar.js';

// Batasi badan multipart sebelum parser mengalokasikan memori untuk berkas dan metadata.
const badan = express.raw({ type: 'multipart/form-data', limit: batasBerkas + 16384 });

// Gunakan parser bawaan Node untuk tepat satu berkas dan kolom teks unik.
async function formulir(req) {
    if (!Buffer.isBuffer(req.body)) throw new KesalahanApi(400, 'Gunakan formulir unggah berkas.');
    let bagian;
    try {
        bagian = await new Response(req.body, { headers: { 'Content-Type': req.get('content-type') } }).formData();
    } catch {
        throw new KesalahanApi(400, 'Formulir tidak terbaca.');
    }
    const data = Object.create(null);
    for (const [nama, isi] of bagian) {
        if (Object.hasOwn(data, nama) || (nama !== 'berkas' && typeof isi !== 'string')) {
            throw new KesalahanApi(400, 'Kirim satu berkas dan hindari kolom ganda.');
        }
        data[nama] = isi;
    }
    return data;
}

// Pasang seluruh rute setelah middleware sesi dan batasi cabang admin.
export function ruteKontribusi(api, { pool, storage }) {
    const layanan = kontribusi(pool, storage);
    api.post('/verifikasi-prodi', badan, async (req, res) => {
        await layanan.ajukan(req.pengguna, (await formulir(req)).berkas);
        res.status(201).json({ status: 'MENUNGGU' });
    });
    api.use('/admin', (req, res, next) => {
        if (req.pengguna.peran !== 'ADMIN') throw new KesalahanApi(403, 'Khusus admin.');
        next();
    });
    api.get('/admin/verifikasi', async (req, res) => res.json(await layanan.antrean(req.pengguna)));
    api.get('/admin/verifikasi/:id/bukti', async (req, res) => {
        await kirimBerkas(res, await layanan.unduh(req.pengguna, idValid(req.params.id)), 'bukti');
    });
    api.patch('/admin/verifikasi/:id', async (req, res) => {
        await layanan.putuskan(req.pengguna, idValid(req.params.id), req.body ?? {});
        res.sendStatus(204);
    });

    // Batasi daftar pribadi ke akun dari cookie dan periksa izin sebelum menerima file.
    api.get('/profil/arsip', async (req, res) => res.json(await layanan.unggahan(req.pengguna.id)));
    api.post('/arsip', (req, res, next) => {
        wajibKontributor(req.pengguna);
        next();
    }, badan, async (req, res) => {
        const { berkas, ...data } = await formulir(req);
        res.status(201).json(await layanan.tambah(req.pengguna, data, berkas));
    });
    api.patch('/arsip/:id', async (req, res) => {
        await layanan.ubah(req.pengguna, idValid(req.params.id), req.body ?? {});
        res.sendStatus(204);
    });
    api.delete('/arsip/:id', async (req, res) => {
        await layanan.hapus(req.pengguna, idValid(req.params.id));
        res.sendStatus(204);
    });
}
