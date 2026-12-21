import { KesalahanApi } from './validasi.js';
import { alirBerkas } from './berkas.js';
import * as data from '../repositories/belajar.js';

// Jangan ungkap lokasi objek atau rincian koneksi saat arsip tidak tersedia.
function tersedia(hasil) {
    if (!hasil) throw new KesalahanApi(404, 'Arsip tidak ditemukan.');
    return hasil;
}

// Pertahankan spasi dan indentasi kode. Kolom lain dibersihkan di tepi.
function teks(nilai, batas, kode = false) {
    if (nilai == null) return null;
    if (typeof nilai !== 'string' || nilai.length > batas) {
        throw new KesalahanApi(400, 'Periksa jenis dan panjang teks.');
    }
    const bersih = nilai.trim();
    if (!bersih) return null;
    return kode ? nilai : bersih;
}

// Layanan menerima identitas dari middleware sesi, terpisah dari data formulir.
export function belajar({ pool, storage }) {
    return {
        // Alirkan hanya arsip. Bukti verifikasi tetap melalui rute admin terpisah.
        async berkas(id) {
            const arsip = tersedia(await data.berkas(pool, id));
            return alirBerkas(storage, 'arsip', arsip.tautan_berkas, arsip.format_berkas);
        },
        interaksi: async (id, pemilik) => tersedia(await data.interaksi(pool, id, pemilik)),
        pembahasan: async id => tersedia(await data.pembahasan(pool, id)),
        // Komentar wajib berisi penjelasan. Bahasa hanya disimpan bersama kode.
        async komentar(id, penulis, isi) {
            const penjelasan = teks(isi.teks_penjelasan, 2000);
            if (!penjelasan) throw new KesalahanApi(400, 'Tulis penjelasan terlebih dahulu.');
            const kode = teks(isi.potongan_kode, 8000, true);
            const bahasa = kode ? teks(isi.bahasa_pemrograman, 50) : null;
            return { id: tersedia(await data.komentar(pool, id, penulis, penjelasan, kode, bahasa)) };
        },
        // Peran dari sesi tidak dapat diganti lewat badan permintaan.
        async moderasi(id, akun) {
            if (akun.peran !== 'ADMIN') throw new KesalahanApi(403, 'Hanya admin dapat menghapus komentar.');
            if (!await data.moderasi(pool, id, akun.sudah_terverifikasi)) {
                throw new KesalahanApi(404, 'Komentar tidak ditemukan.');
            }
        },
        dukungan: async (id, pemilik, aktif) => tersedia(await data.dukungan(pool, id, pemilik, aktif)),
        // Objek kosong sah. Jangan timpa catatan bila badan JSON tidak terbaca.
        async simpan(id, pemilik, isi) {
            if (!isi || Array.isArray(isi) || (Object.keys(isi).length && !Object.hasOwn(isi, 'catatan_pribadi'))) {
                throw new KesalahanApi(400, 'Kirim objek JSON kosong atau isi catatan_pribadi.');
            }
            const catatan = teks(isi.catatan_pribadi, 2000);
            tersedia(await data.simpan(pool, id, pemilik, catatan));
            return { tersimpan: true, catatan_pribadi: catatan };
        },
        lepas: (id, pemilik) => data.lepas(pool, id, pemilik),
        penanda: pemilik => data.penanda(pool, pemilik),
    };
}
