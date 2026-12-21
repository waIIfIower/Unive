// Variasi nama hanya digunakan untuk mencari. Pengelompokan tetap memakai id_matkul.
const aliasMatkul = [
    ['daspro', 'dasarpemrograman', 'dasardasarpemrograman'],
    ['asd', 'algoritmadanstrukturdata'],
];

// Samakan variasi penulisan tanpa menyamakan C dengan C++.
export function ringkas(teks) {
    return teks.normalize('NFKC').toLowerCase().replace(/[\s\p{Pd}]+/gu, '');
}

const penghubung = new Set(['dan', 'atau', 'di', 'ke', 'dari', 'dengan', 'untuk', 'dalam', 'and', 'of', '&']);

// Ambil inisial kata utama. Nama satu kata tidak memerlukan singkatan.
export function inisial(nama) {
    const kata = nama.normalize('NFKC').toLowerCase().split(/[\s\p{Pd}]+/u)
        .filter(k => k && !penghubung.has(k));
    return kata.length > 1 ? kata.map(k => k[0]).join('') : '';
}

// Inisial hanya untuk pencarian. Dua nama berbeda dapat berbagi inisial.
export function kataKunci(nama, kode) {
    const lengkap = ringkas(nama);
    const alias = aliasMatkul.find(grup => grup.includes(lengkap)) || [];
    return [...new Set([lengkap, inisial(nama), kode && ringkas(kode), ...alias].filter(Boolean))];
}

// Terima nama majemuk atau kata utuh seperti Kalkulus. Tolak kode pendek dan inisial.
export function namaLengkap(nama) {
    const kata = nama.trim().match(/\p{L}+/gu) || [];
    if (kata.length > 1) return kata.some(k => k.length > 1);
    return kata.length === 1 && kata[0].length >= 5 && !aliasMatkul.some(grup => grup[0] === ringkas(nama));
}
