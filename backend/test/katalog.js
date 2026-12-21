import assert from 'node:assert/strict';

// Pakai skema sementara dan sesi demo milik pengujian HTTP, tanpa akses cloud.
export async function ujiKatalog(pool, api, demo, cookie, profil) {
    const baca = async (jalur, status = 200) => (await api(jalur, status, undefined, cookie, demo)).isi;
    for (const jalur of ['/direktori', '/mata-kuliah', '/arsip', '/arsip/1']) {
        await api(jalur, 401, undefined, '', demo);
    }
    const prodi = await baca('/direktori');
    const daftar = await baca('/mata-kuliah?id_prodi=' + profil.id_prodi + '&semester=3');
    assert.deepEqual(daftar.map(m => m.kode_matkul), ['DEMO-ASD', 'DEMO-BD']);
    assert.deepEqual(await baca('/mata-kuliah?id_prodi=' + prodi[0].id + '&semester=99'), []);

    // Gunakan tahun ajaran sama untuk membuktikan filter memakai tanggal ujian.
    for (const [judul, jenis, tahun] of [['Graf', 'UAS', 2024], ['Pohon', 'UAS', 2025], ['List', 'UTS', 2024]]) {
        await pool.execute(`INSERT INTO arsip
            (id_matkul, id_pengunggah, judul, jenis_dokumen, tahun_ujian, tahun_ajaran,
             periode_semester, nama_dosen, tautan_berkas, format_berkas)
            VALUES (?, ?, ?, ?, ?, '2024/2025', 'GANJIL', 'Dosen Uji',
                    'https://example.invalid/uji.pdf', 'PDF')`, [daftar[0].id, profil.id, judul, jenis, tahun]);
    }
    const filter = '/arsip?jenis_dokumen=UAS&tahun_ujian=2024';
    assert.deepEqual((await baca(filter)).map(a => a.judul), ['Graf']);
    const lengkap = filter + '&q=algoritma&tahun_ajaran=2024%2F2025&nama_dosen=uji';
    const [hasil] = await baca(lengkap + '&id_matkul=' + daftar[0].id);
    assert.equal(hasil.judul, 'Graf');
    assert.deepEqual(await baca(lengkap + '&id_matkul=' + daftar[1].id), []);
    for (const syarat of ['q=asing', 'nama_dosen=asing', 'tahun_ajaran=2023/2024']) {
        assert.deepEqual(await baca(filter + '&' + syarat), []);
    }
    assert.equal((await baca('/arsip?q=graf')).length, 1);
    assert.deepEqual(await baca('/arsip?q=%25'), []);
    // Pencarian kode dan singkatan tetap mengikuti prodi, dosen, dan jenis arsip.
    assert.deepEqual((await baca(filter + '&q=DEMO-ASD&nama_dosen=Uji')).map(a => a.id), [hasil.id]);
    assert.deepEqual(await baca('/arsip?q=ASD&id_prodi=' + prodi.find(p => p.id !== profil.id_prodi).id), []);
    assert.deepEqual(await baca('/arsip?q=ASD&nama_dosen=Asing'), []);
    assert.deepEqual(await baca('/arsip?q=ASD&jenis_dokumen=KUIS'), []);
    assert.deepEqual((await baca('/arsip')).map(a => a.judul), ['List', 'Pohon', 'Graf']);
    assert.deepEqual(await baca('/arsip/' + hasil.id), hasil);
    assert.equal('tautan_berkas' in hasil, false);
    await baca('/arsip/4294967295', 404);

    assert.deepEqual((await baca(filter + '&q=AlgoritmaDanStrukturData')).map(a => a.id), [hasil.id]);
    // Ubah nama pada skema uji saja. Semua ejaan harus menemukan ID yang sama.
    for (const nama of ['Dasar-Dasar Pemrograman', 'Dasar Pemrograman', 'Daspro']) {
        await pool.execute('UPDATE mata_kuliah SET nama_matkul = ? WHERE id = ?', [nama, daftar[0].id]);
        for (const kata of ['DasPro', 'dasar dasar pemrograman', 'DASAR PEMROGRAMAN', 'dasardasarpemrograman']) {
            const cocok = await baca(filter + '&q=' + encodeURIComponent(kata));
            assert.deepEqual(cocok.map(a => a.id), [hasil.id]);
            assert.deepEqual(await baca('/arsip?id_matkul=' + daftar[1].id + '&q=' + encodeURIComponent(kata)), []);
        }
    }
    await pool.execute('UPDATE mata_kuliah SET nama_matkul = ? WHERE id = ?', [daftar[0].nama_matkul, daftar[0].id]);
    for (const jalur of [
        '/arsip/x', '/arsip?tahun_ajaran=2024/2026', '/arsip?q=a&q=b', '/mata-kuliah?semester=0',
        '/arsip?tahun_ujian=24', '/arsip?jenis_dokumen=LAIN',
    ]) {
        await baca(jalur, 400);
    }
}
