import { batasBerkas } from '../../shared/dokumen.js';
import { KesalahanApi } from './validasi.js';

// Cocokkan ekstensi dan MIME sebelum menyalin isi berkas ke buffer.
const formatBerkas = [
    ['PDF', 'application/pdf', /\.pdf$/i, Buffer.from('%PDF-'), '%%EOF'],
    ['JPEG', 'image/jpeg', /\.jpe?g$/i, Buffer.from('ffd8ff', 'hex'), Buffer.from('ffd9', 'hex')],
    ['PNG', 'image/png', /\.png$/i, Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('49454e44ae426082', 'hex')],
];

// Periksa penanda awal dan akhir. PDF dapat memiliki baris kosong sesudah %%EOF.
async function periksaBerkas(file) {
    if (!(file instanceof File) || !file.size) throw new KesalahanApi(400, 'Pilih satu berkas.');
    if (file.size > batasBerkas) throw new KesalahanApi(413, 'Berkas melebihi 10 MB.');
    for (const [format, mime, pola, awal, akhir] of formatBerkas) {
        if (file.type !== mime || !pola.test(file.name)) continue;
        const isi = Buffer.from(await file.arrayBuffer());
        const selesai = format === 'PDF'
            ? isi.subarray(-1024).toString('latin1').trimEnd().endsWith(akhir)
            : isi.subarray(-akhir.length).equals(akhir);
        if (selesai && isi.subarray(0, awal.length).equals(awal)) return { isi, format, mime };
    }
    throw new KesalahanApi(400, 'Gunakan PDF, JPEG, atau PNG dengan isi dan ekstensi yang sesuai.');
}

// Catat hanya identitas objek pada log server, tanpa isi, token atau data mahasiswa.
export async function bersihkan(storage, jenis, url) {
    try {
        await storage.hapus(jenis, url);
    } catch {
        console.error('Ulangi penghapusan objek privat:', jenis, url.split('/').pop());
    }
}

// Jika penulisan database gagal, batalkan unggahan yang baru dibuat.
export async function simpan(storage, jenis, file, tulis) {
    const berkas = await periksaBerkas(file);
    let url;
    try {
        url = await storage.simpan(jenis, berkas);
    } catch {
        throw new KesalahanApi(503, 'Penyimpanan tidak tersedia. Coba lagi.');
    }
    try {
        return await tulis(url, berkas.format);
    } catch (error) {
        await bersihkan(storage, jenis, url);
        throw error;
    }
}

// Lokasi objek tetap di server, termasuk bila Storage sedang tidak tersedia.
export async function alirBerkas(storage, jenis, url, format) {
    try {
        return { aliran: await storage.alir(jenis, url), format: format.toLowerCase() };
    } catch {
        throw new KesalahanApi(502, 'Berkas belum dapat dibuka. Coba lagi.');
    }
}
