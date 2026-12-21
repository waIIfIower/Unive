import { ujiBelajar } from './belajar.js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

// Simulasikan dua ruang objek privat tanpa memerlukan kunci Supabase dalam pengujian rutin.
export function storageUji() {
    const objek = new Map();
    return {
        objek,
        async simpan(jenis, file) {
            const url = 'https://example.invalid/' + jenis + '/' + randomUUID() + '.' + file.format.toLowerCase();
            objek.set(url, file.isi);
            return url;
        },
        // Tiru aliran biner Supabase untuk pengujian tanpa jaringan.
        async alir(jenis, url) {
            assert.ok(url.includes('/' + jenis + '/'));
            if (!objek.has(url)) throw new Error('Objek tidak ditemukan.');
            return new Blob([objek.get(url)]).stream();
        },
        async hapus(jenis, url) {
            assert.ok(url.includes('/' + jenis + '/'));
            assert.ok(objek.delete(url));
        },
    };
}

// Latih batas peran menggunakan tiga cookie yang berbeda.
export async function ujiKontribusi({ demo, api, data, profil, cookie, storage }) {
    const dasar = 'http://127.0.0.1:' + demo.address().port + '/api';
    const pdf = await readFile(new URL('../../database/simulasi/UAS-ASD-2024.pdf', import.meta.url));
    const file = new File([pdf], 'ujian.pdf', { type: 'application/pdf' });
    async function daftar(nim, email_kampus, prodi = {}) {
        const hasil = await api('/auth/registrasi', 201, { ...data, ...prodi, nim, email_kampus }, '', demo);
        return hasil.header.split(';')[0];
    }
    const admin = await daftar('2401988', 'pengelola@student.upi.edu');
    const direktori = (await api('/direktori', 200, undefined, cookie, demo)).isi;
    const prodi = direktori.find(p => p.id !== profil.id_prodi);
    const lain = await daftar('2401989', 'lain@student.upi.edu', {
        id_prodi: prodi.id, id_fakultas: prodi.id_fakultas,
    });

    // Pisahkan badan multipart dari JSON untuk menguji parser sebenarnya.
    async function akses(sesi, method, url, status, nilai) {
        const headers = { cookie: sesi };
        let body = nilai;
        if (nilai && !(nilai instanceof FormData)) {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(nilai);
        }
        const r = await fetch(dasar + url, { headers, method, body });
        assert.equal(r.status, status, method + ' ' + url + ' menerima ' + r.status);
        return r;
    }
    const baca = async url => (await akses(cookie, 'GET', url, 200)).json();
    const jalur = '/admin/verifikasi/' + profil.id;
    const bukti = new FormData();
    bukti.set('berkas', file);
    const setuju = { status: 'DISETUJUI' };
    await akses(cookie, 'POST', '/arsip', 403, bukti);
    await akses(cookie, 'POST', '/verifikasi-prodi', 201, bukti);
    await akses(cookie, 'POST', '/verifikasi-prodi', 409, bukti);
    await akses(lain, 'GET', jalur + '/bukti', 403);
    await akses(cookie, 'PATCH', jalur, 403, setuju);
    const daftarAdmin = await (await akses(admin, 'GET', '/admin/verifikasi', 200)).json();
    assert.equal(daftarAdmin[0].id, profil.id);
    assert.equal('tautan_bukti_sementara' in daftarAdmin[0], false);
    const unduh = await akses(admin, 'GET', jalur + '/bukti', 200);
    assert.equal(unduh.headers.get('content-type'), 'application/pdf');
    assert.equal(unduh.headers.get('cache-control'), 'no-store');
    assert.deepEqual(Buffer.from(await unduh.arrayBuffer()), pdf);
    await akses(admin, 'PATCH', jalur, 400, { status: 'PERLU_PERBAIKAN' });
    await akses(admin, 'PATCH', jalur, 204, { status: 'PERLU_PERBAIKAN', alasan: 'NIM terpotong' });
    assert.equal((await baca('/profil')).alasan_keputusan, 'NIM terpotong');
    assert.equal(storage.objek.size, 0);
    await akses(cookie, 'POST', '/verifikasi-prodi', 201, bukti);
    await akses(admin, 'PATCH', jalur, 204, setuju);
    await akses(admin, 'GET', jalur + '/bukti', 404);
    assert.equal(storage.objek.size, 0);

    // Uji data cacat, manipulasi prodi, batas ukuran dan tipe palsu.
    const semua = await baca('/mata-kuliah');
    const id_matkul = semua.find(m => m.kode_matkul === 'DEMO-ASD').id;
    const asing = semua.find(m => m.id_prodi !== profil.id_prodi).id;
    const form = new FormData();
    const metadata = { id_matkul, judul: 'UAS Simulasi', jenis_dokumen: 'UAS', periode_semester: 'GANJIL',
        tahun_ajaran: '2024/2025', tahun_ujian: '2024', berkas: file };
    for (const [k, v] of Object.entries(metadata)) form.set(k, v);
    for (const [k, v, status] of [
        ['id_matkul', asing, 403], ['tahun_ujian', '', 400],
        ['tahun_ajaran', '2024/2026', 400], ['tahun_ujian', '9999', 400],
        ['jenis_dokumen', 'LAIN', 400],
        ['berkas', new File(['palsu'], 'tes.pdf', { type: 'application/pdf' }), 400],
        ['berkas', new File([pdf, 'isi di luar dokumen'], 'tes.pdf', { type: 'application/pdf' }), 400],
        ['berkas', new File([Buffer.alloc(10485761)], 'besar.pdf', { type: 'application/pdf' }), 413],
    ]) {
        form.set(k, v);
        await akses(cookie, 'POST', '/arsip', status, form);
        form.set(k, metadata[k]);
    }
    assert.equal(storage.objek.size, 0);

    // Pastikan periode dan tahun ajaran dihitung otomatis dari semester mata kuliah.
    const otomatis = new FormData();
    for (const [k, v] of form) if (!['tahun_ajaran', 'periode_semester'].includes(k)) otomatis.set(k, v);
    const autoId = (await (await akses(cookie, 'POST', '/arsip', 201, otomatis)).json()).id;
    const autoArsip = await baca('/arsip/' + autoId);
    assert.equal(autoArsip.periode_semester, 'GANJIL');
    assert.equal(autoArsip.tahun_ajaran, '2024/2025');
    const mkGenap = semua.find(m => m.kode_matkul === 'DEMO-SO');
    assert.equal(mkGenap.semester, 4);
    const urlAuto = '/arsip/' + autoId;
    await akses(cookie, 'PATCH', urlAuto, 400, { id_matkul: null });
    await akses(cookie, 'PATCH', urlAuto, 204, { id_matkul: mkGenap.id });
    await akses(cookie, 'PATCH', urlAuto, 400, { tahun_ujian: '1000' });
    const setelah = await baca(urlAuto);
    assert.equal(setelah.periode_semester, 'GENAP');
    assert.equal(setelah.tahun_ajaran, '2023/2024');

    // Form edit mengirim ID dan tahun sebagai teks, meskipun hanya judul diganti.
    await akses(cookie, 'PATCH', urlAuto, 204, { periode_semester: 'PENDEK', tahun_ajaran: '2024/2025' });
    await akses(cookie, 'PATCH', urlAuto, 204, { judul: 'Revisi', id_matkul: String(mkGenap.id), tahun_ujian: '2024' });
    const revisi = await baca(urlAuto);
    assert.equal(revisi.periode_semester, 'PENDEK');
    assert.equal(revisi.tahun_ajaran, '2024/2025');
    await akses(cookie, 'PATCH', urlAuto, 204, { tahun_ujian: '2023' });
    assert.equal((await baca(urlAuto)).tahun_ajaran, '2022/2023');
    // Perubahan dua bidang berbeda dari tab terpisah tidak boleh saling menimpa.
    await Promise.all([
        akses(cookie, 'PATCH', urlAuto, 204, { nama_dosen: 'Dosen Uji' }),
        akses(cookie, 'PATCH', urlAuto, 204, { judul: 'Versi akhir' }),
    ]);
    const akhir = await baca(urlAuto);
    assert.equal(akhir.nama_dosen, 'Dosen Uji');
    assert.equal(akhir.judul, 'Versi akhir');
    await akses(cookie, 'DELETE', urlAuto, 204);

    // Pastikan metadata terlihat, izin tetap diperiksa saat edit, dan kedua jalur hapus bekerja.
    for (const penghapus of [cookie, admin]) {
        const { id } = await (await akses(cookie, 'POST', '/arsip', 201, form)).json();
        const url = '/arsip/' + id;
        assert.equal((await baca('/profil/arsip'))[0].id, id);
        assert.equal((await baca('/arsip?jenis_dokumen=UAS&tahun_ujian=2024'))[0].id, id);
        await akses(lain, 'PATCH', url, 403, { judul: 'Ubah' });
        await akses(lain, 'DELETE', url, 403);
        await akses(admin, 'PATCH', url, 403, { judul: 'Ubah' });
        await akses(cookie, 'PATCH', url, 403, { id_matkul: asing });
        // Perubahan sebagian tetap harus menghasilkan dokumen yang valid.
        await akses(cookie, 'PATCH', url, 400, { jenis_dokumen: 'MATERI', tahun_ujian: null });
        await akses(cookie, 'PATCH', url, 204, { jenis_dokumen: 'MATERI' });
        await akses(cookie, 'PATCH', url, 400, { tahun_ujian: [2024] });
        await akses(cookie, 'PATCH', url, 204, { judul: 'Revisi', jenis_dokumen: 'UAS', tahun_ujian: 2024 });
        assert.equal((await baca(url)).judul, 'Revisi');
        if (penghapus === admin) {
            cookie = await ujiBelajar({ akses, url, cookie, lain, admin, pdf, data });
        }
        await akses(penghapus, 'DELETE', url, 204);
        assert.deepEqual(await (await akses(lain, 'GET', '/penanda', 200)).json(), []);
        await akses(cookie, 'GET', url, 404);
        assert.equal(storage.objek.size, 0);
    }

    // Dua unggahan serentak harus menyimpan dua arsip pada satu mata kuliah.
    function usul(nama, singkatan = '') {
        const baru = new FormData();
        for (const [k, v] of form) if (k !== 'id_matkul') baru.set(k, v);
        baru.set('nama_matkul', nama);
        baru.set('singkatan', singkatan);
        return baru;
    }
    const prodiSaya = '/mata-kuliah?id_prodi=' + profil.id_prodi;
    const awal = (await baca(prodiSaya)).length;
    await akses(lain, 'POST', '/arsip', 403, usul('Dasar Pemrograman'));
    await akses(cookie, 'POST', '/arsip', 400, usul('  -  '));
    const campur = usul('Tidak sah');
    campur.set('id_matkul', id_matkul);
    await akses(cookie, 'POST', '/arsip', 400, campur);
    const rusakMatkul = usul('Berkas rusak');
    rusakMatkul.set('berkas', new File(['x'], 'x.pdf', { type: 'application/pdf' }));
    await akses(cookie, 'POST', '/arsip', 400, rusakMatkul);
    assert.equal((await baca(prodiSaya)).length, awal);

    // Tanpa padanan, singkatan tidak boleh menjadi mata kuliah baru.
    for (const nama of ['PBO', 'pbo', 'P.B.O.', 'daspro']) {
        await akses(cookie, 'POST', '/arsip', 400, usul(nama));
    }
    assert.equal((await baca(prodiSaya)).length, awal);
    assert.equal(storage.objek.size, 0);

    // Nama yang sudah ada harus memakai semester kurikulum walau dikirim sebagai usulan.
    function tanpaPeriode(nama) {
        const data = usul(nama);
        data.delete('tahun_ajaran');
        data.delete('periode_semester');
        return data;
    }
    const so = await akses(cookie, 'POST', '/arsip', 201, tanpaPeriode('Sistem Operasi'));
    const urlSo = '/arsip/' + (await so.json()).id;
    const sistem = await baca(urlSo);
    assert.equal(sistem.id_matkul, mkGenap.id);
    assert.equal(sistem.periode_semester, 'GENAP');
    assert.equal(sistem.tahun_ajaran, '2023/2024');
    await akses(cookie, 'DELETE', urlSo, 204);

    const kiriman = await Promise.all(['Pemrograman Berorientasi Objek', 'PEMROGRAMAN-berorientasi-objek']
        .map(nama => akses(cookie, 'POST', '/arsip', 201, tanpaPeriode(nama))));
    const daftarBaru = await baca(prodiSaya);
    assert.equal(daftarBaru.length, awal + 1);
    const matkul = daftarBaru.find(m => m.kata_kunci.includes('pbo'));
    assert.ok(matkul);
    assert.equal((await baca('/arsip?q=pbo')).length, 2);
    await akses(cookie, 'POST', '/arsip', 409, usul('Nama berbeda', 'pbo'));
    kiriman.push(await akses(cookie, 'POST', '/arsip', 201, tanpaPeriode('pBo')));
    for (const respons of kiriman) {
        const url = '/arsip/' + (await respons.json()).id;
        const arsip = await baca(url);
        assert.equal(arsip.id_matkul, matkul.id);
        assert.equal(arsip.periode_semester, null);
        assert.equal(arsip.tahun_ajaran, null);
        await akses(cookie, 'DELETE', url, 204);
    }

    // Dua nama lengkap dengan inisial yang sama tetap memakai ID masing-masing.
    const kedua = await akses(cookie, 'POST', '/arsip', 201, usul('Pengantar Bisnis Online', 'PBO'));
    const urlKedua = '/arsip/' + (await kedua.json()).id;
    const pilihan = (await baca(prodiSaya)).filter(m => m.kata_kunci.includes('pbo'));
    assert.equal(pilihan.length, 2);
    assert.notEqual((await baca(urlKedua)).id_matkul, matkul.id);
    await akses(cookie, 'POST', '/arsip', 409, usul('pbo'));
    form.set('id_matkul', matkul.id);
    const pertama = await akses(cookie, 'POST', '/arsip', 201, form);
    const urlPertama = '/arsip/' + (await pertama.json()).id;
    assert.equal((await baca(urlPertama)).id_matkul, matkul.id);
    assert.equal((await baca('/arsip?q=PBO')).length, 2);
    await akses(cookie, 'DELETE', urlPertama, 204);
    await akses(cookie, 'DELETE', urlKedua, 204);

    // Singkatan khusus dan inisial tetap bisa digunakan bersamaan.
    const web = await akses(cookie, 'POST', '/arsip', 201, usul('Pemrograman Web dan Mobile', 'Pemweb'));
    const urlWeb = '/arsip/' + (await web.json()).id;
    for (const kata of ['pwm', 'Pemweb']) {
        assert.equal((await baca('/arsip?q=' + kata))[0].id_matkul, (await baca(urlWeb)).id_matkul);
    }
    await akses(cookie, 'DELETE', urlWeb, 204);

    // Alias bawaan dan nama lengkap tanpa singkatan juga tetap satu entri.
    for (const nama of ['Dasar-Dasar Pemrograman', 'daspro', 'dasar pemrograman']) {
        const r = await akses(cookie, 'POST', '/arsip', 201, usul(nama));
        await akses(cookie, 'DELETE', '/arsip/' + (await r.json()).id, 204);
    }
    assert.equal((await baca(prodiSaya)).length, awal + 4);

    // Prodi lain boleh memiliki nama yang sama dengan ID sendiri.
    await akses(lain, 'POST', '/verifikasi-prodi', 201, bukti);
    const peserta = await (await akses(lain, 'GET', '/profil', 200)).json();
    await akses(admin, 'PATCH', '/admin/verifikasi/' + peserta.id, 204, setuju);
    const permintaan = usul('Pemrograman Berorientasi Objek', 'PBO');
    permintaan.set('id_prodi', profil.id_prodi);
    const unggah = await akses(lain, 'POST', '/arsip', 201, permintaan);
    const alamat = '/arsip/' + (await unggah.json()).id;
    const dokumen = await baca(alamat);
    assert.notEqual(dokumen.id_matkul, matkul.id);
    assert.equal(dokumen.id_prodi, peserta.id_prodi);
    await akses(lain, 'DELETE', alamat, 204);
    assert.equal(storage.objek.size, 0);
}
