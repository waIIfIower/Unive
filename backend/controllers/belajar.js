import { pipeline } from 'node:stream/promises';
import { idValid } from '../services/validasi.js';
import { belajar } from '../services/belajar.js';

// Hanya teruskan aliran biner dan nama generik untuk dokumen privat.
export function kirimBerkas(res, { aliran, format }, nama) {
    res.type(format).set({
        'Content-Disposition': 'inline; filename="' + nama + '.' + format + '"',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Frame-Options': 'SAMEORIGIN',
    });
    return pipeline(aliran, res);
}

// Seluruh rute belajar berada di balik pemeriksaan cookie sesi.
export function ruteBelajar(api, opsi) {
    const layanan = belajar(opsi);
    const id = req => idValid(req.params.id);

    // Browser dapat menampilkan dokumen langsung tanpa menerima kredensial Storage.
    api.get('/arsip/:id/berkas', async (req, res) => {
        const idArsip = id(req);
        await kirimBerkas(res, await layanan.berkas(idArsip), 'arsip-' + idArsip);
    });

    // Diskusi lintas prodi dan moderasi.
    api.get('/arsip/:id/pembahasan', async (req, res) => res.json(await layanan.pembahasan(id(req))));
    api.post('/arsip/:id/pembahasan', async (req, res) => {
        res.status(201).json(await layanan.komentar(id(req), req.pengguna.id, req.body ?? {}));
    });
    api.delete('/pembahasan/:id', async (req, res) => {
        await layanan.moderasi(id(req), req.pengguna);
        res.sendStatus(204);
    });

    // Keadaan pribadi terpisah dari metadata katalog yang sama untuk semua mahasiswa.
    api.get('/arsip/:id/interaksi', async (req, res) => res.json(await layanan.interaksi(id(req), req.pengguna.id)));
    api.put('/arsip/:id/dukungan', async (req, res) => res.json(await layanan.dukungan(id(req), req.pengguna.id, true)));
    api.delete('/arsip/:id/dukungan', async (req, res) => res.json(await layanan.dukungan(id(req), req.pengguna.id, false)));
    api.get('/penanda', async (req, res) => res.json(await layanan.penanda(req.pengguna.id)));
    api.put('/arsip/:id/penanda', async (req, res) => {
        res.json(await layanan.simpan(id(req), req.pengguna.id, req.body));
    });
    api.delete('/arsip/:id/penanda', async (req, res) => {
        await layanan.lepas(id(req), req.pengguna.id);
        res.sendStatus(204);
    });
}
