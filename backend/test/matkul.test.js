import test from 'node:test';
import assert from 'node:assert/strict';
import { kataKunci, namaLengkap, ringkas } from '../../shared/matkul.js';

// Uji aturan bersama browser dan API juga saat soket MySQL belum dikonfigurasi.
test('Nama baru harus lengkap dan singkatan lama dapat dicari', () => {
    for (const kata of ['PBO', 'p b o', 'p-b-o', 'daspro']) assert.equal(namaLengkap(kata), false);
    for (const nama of ['Kalkulus', 'Dasar-Dasar Pemrograman', 'Pemrograman Web dan Mobile']) {
        assert.ok(namaLengkap(nama));
    }
    assert.ok(kataKunci('Pemrograman Web dan Mobile').includes('pwm'));
    assert.ok(kataKunci('Dasar-Dasar Pemrograman').includes(ringkas('DASARpemrograman')));
    assert.notEqual(ringkas('C'), ringkas('C++'));
    assert.ok(kataKunci('Algorithms & Data Structures').includes('ads'));
});

// Nama identik tetap dapat dibedakan melalui kode resmi.
test('Dua kode kurikulum dan dua kepanjangan PBO tetap terpisah', () => {
    const data = [
        ['Analisis Kebijakan Pariwisata', 'TH617'], ['Analisis Kebijakan Pariwisata', 'TH657'],
        ['Pemrograman Berorientasi Objek'], ['Pengantar Bisnis Online'],
    ];
    const cari = teks => data.filter(([nama, kode]) => kataKunci(nama, kode).includes(ringkas(teks)));
    assert.equal(cari('ANALISIS KEBIJAKAN PARIWISATA').length, 2);
    assert.deepEqual(cari('th657'), [data[1]]);
    assert.deepEqual(cari('PBO'), data.slice(2));
});
