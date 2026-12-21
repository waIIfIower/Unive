import assert from 'node:assert/strict';

// Gunakan dokumen yang benar-benar diunggah oleh pengujian kontribusi.
export async function ujiBelajar({ akses, url, cookie, lain, admin, pdf, data }) {
    const get = async (sesi, path) => (await akses(sesi, 'GET', path, 200)).json();
    const diskusi = url + '/pembahasan';
    const dukungan = url + '/dukungan';
    const penanda = url + '/penanda';
    const pribadi = url + '/interaksi';

    // Akses lintas prodi memerlukan sesi dan tidak mengungkap URL privat.
    for (const path of [url + '/berkas', diskusi, pribadi, '/penanda']) await akses('', 'GET', path, 401);
    assert.notEqual((await get(cookie, '/profil')).id_prodi, (await get(lain, '/profil')).id_prodi);
    for (const sesi of [cookie, lain]) {
        const file = await akses(sesi, 'GET', url + '/berkas', 200);
        assert.equal(file.headers.get('content-type'), 'application/pdf');
        assert.equal(file.headers.get('cache-control'), 'no-store');
        assert.deepEqual(Buffer.from(await file.arrayBuffer()), pdf);
    }
    await akses(cookie, 'GET', '/arsip/4294967295/berkas', 404);

    // Kode dipertahankan sebagai teks, termasuk indentasi dan tanda kurung sudut.
    assert.deepEqual(await get(lain, diskusi), []);
    await akses(cookie, 'POST', diskusi, 400, { teks_penjelasan: ' ' });
    const isi = { teks_penjelasan: 'Langkah pertama', id_penulis: 999,
        potongan_kode: '  if (a < b) return a;', bahasa_pemrograman: 'JavaScript' };
    const { id } = await (await akses(cookie, 'POST', diskusi, 201, isi)).json();
    const [komentar] = await get(lain, diskusi);
    assert.equal(komentar.penulis, data.nama_lengkap);
    assert.equal(komentar.potongan_kode, isi.potongan_kode);
    assert.equal(komentar.bahasa_pemrograman, 'JavaScript');
    assert.ok(komentar.waktu > 0);
    await akses(lain, 'POST', diskusi, 201, { teks_penjelasan: 'Terima kasih' });
    assert.equal((await get(cookie, diskusi))[0].teks_penjelasan, 'Terima kasih');
    await akses(cookie, 'DELETE', '/pembahasan/' + id, 403);
    await akses(admin, 'DELETE', '/pembahasan/' + id, 204);
    assert.equal((await get(lain, diskusi)).length, 1);

    // Ulangi permintaan serentak dan pastikan penghitung sesuai dengan jumlah akun unik.
    for (const [metode, jumlah] of [['PUT', 1], ['DELETE', 0]]) {
        const hasil = await Promise.all([1, 2].map(() => akses(cookie, metode, dukungan, 200)));
        for (const r of hasil) assert.deepEqual(await r.json(), { didukung: Boolean(jumlah), jumlah_dukungan: jumlah });
        assert.equal((await get(lain, url)).jumlah_dukungan, jumlah);
        assert.equal(Number((await get(cookie, pribadi)).didukung), jumlah);
    }
    await Promise.all([cookie, lain].map(s => akses(s, 'PUT', dukungan, 200)));
    assert.equal((await get(cookie, url)).jumlah_dukungan, 2);

    // Penanda tidak berpindah pemilik ketika klien mengirim ID akun lain.
    const rahasia = 'Ulangi graf minggu depan';
    const id_pengguna = (await get(lain, '/profil')).id;
    await akses(cookie, 'PUT', penanda, 200, { catatan_pribadi: 'Awal' });
    for (let i = 0; i < 2; i++) {
        await akses(cookie, 'PUT', penanda, 200, { id_pengguna, catatan_pribadi: rahasia });
    }
    // Payload tidak sah tidak boleh mengosongkan catatan yang sudah tersimpan.
    await akses(cookie, 'PUT', penanda, 400, []);
    await akses(cookie, 'PUT', penanda, 400, new FormData());
    await akses(cookie, 'PUT', penanda, 400, { catatan: 'Nama kolom keliru' });
    assert.equal((await get(cookie, pribadi)).catatan_pribadi, rahasia);
    await akses(lain, 'DELETE', penanda, 204);
    for (const path of ['/penanda', pribadi, url, diskusi, '/arsip']) {
        assert.ok(!JSON.stringify(await get(lain, path)).includes(rahasia));
    }
    assert.deepEqual(await get(lain, '/penanda'), []);
    await akses(cookie, 'POST', '/auth/logout', 204, {});
    const masuk = await akses('', 'POST', '/auth/login', 200, data);
    const sesi = masuk.headers.get('set-cookie').split(';')[0];
    const daftar = await get(sesi, '/penanda');
    assert.equal(daftar.length, 1);
    assert.equal(daftar[0].catatan_pribadi, rahasia);
    await akses(sesi, 'DELETE', penanda, 204);
    assert.deepEqual(await get(sesi, '/penanda'), []);
    await akses(lain, 'PUT', penanda, 200, {});
    return sesi;
}
