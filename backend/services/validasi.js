import { jenisDokumen as labelDokumen } from '../../shared/dokumen.js';

// Kesalahan yang aman disampaikan kepada pemanggil API.
export class KesalahanApi extends Error {
    constructor(status, pesan) {
        super(pesan);
        this.status = status;
    }
}

// Tolak ID pecahan, parameter berulang, dan nilai di luar rentang INT UNSIGNED.
export function idValid(nilai) {
    if (!['string', 'number'].includes(typeof nilai) ||
        !/^[1-9]\d{0,9}$/.test(nilai) || Number(nilai) > 4294967295) {
        throw new KesalahanApi(400, 'ID tidak valid.');
    }
    return Number(nilai);
}

// Katalog dan formulir unggah mengikuti pilihan dokumen yang sama.
export const jenisDokumen = Object.keys(labelDokumen);

// Filter URL berupa teks, sedangkan perubahan melalui JSON juga bisa berupa angka.
export function tahunValid(tahun) {
    return ['string', 'number'].includes(typeof tahun) && /^[1-9]\d{3}$/.test(tahun);
}

// Tahun ajaran harus memuat dua tahun berurutan.
export function tahunAjaranValid(teks) {
    if (typeof teks !== 'string' || !/^[1-9]\d{3}\/\d{4}$/.test(teks)) return false;
    const [awal, akhir] = teks.split('/').map(Number);
    return akhir === awal + 1;
}
