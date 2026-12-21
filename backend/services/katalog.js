import { KesalahanApi, idValid, jenisDokumen, tahunValid, tahunAjaranValid } from './validasi.js';
import { daftarFakultas, daftarProdi } from '../repositories/prodi.js';
import * as data from '../repositories/katalog.js';

// Validasi parameter tunggal agar filter ganda atau salah ketik tidak diabaikan.
function baca(query, aturan) {
    const hasil = {};
    for (const [nama, mentah] of Object.entries(query)) {
        const nilai = typeof mentah === 'string' ? mentah.trim() : null;
        if (nilai === null || !Object.hasOwn(aturan, nama) || !aturan[nama](nilai)) {
            throw new KesalahanApi(400, 'Periksa kembali parameter katalog.');
        }
        hasil[nama] = nilai;
    }
    return hasil;
}

// Pisahkan aturan daftar mata kuliah dari filter dokumen dan pencarian global.
export function katalog(pool) {
    const lingkup = { id_prodi: idValid, id_matkul: idValid };
    const matkul = { ...lingkup, semester: s => idValid(s) <= 255 };
    const arsip = {
        ...lingkup,
        q: s => s.length <= 255,
        nama_dosen: s => s.length <= 150,
        jenis_dokumen: s => jenisDokumen.includes(s),
        tahun_ujian: tahunValid,
        tahun_ajaran: tahunAjaranValid,
        terbaru: s => s === '1',
    };
    return {
        fakultas: () => daftarFakultas(pool),
        prodi: id => daftarProdi(pool, idValid(id)),
        direktori: () => daftarProdi(pool),
        mataKuliah: query => data.mataKuliah(pool, baca(query, matkul)),
        arsip: query => data.arsip(pool, baca(query, arsip)),
        // ID pada jalur detail tidak dapat ditimpa oleh parameter pencarian.
        async detail(id) {
            const [hasil] = await data.arsip(pool, { id: idValid(id) });
            if (!hasil) throw new KesalahanApi(404, 'Arsip tidak ditemukan.');
            return hasil;
        },
    };
}
