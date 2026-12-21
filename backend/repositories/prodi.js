// Baca direktori beserta unit induknya untuk pemeriksaan data setelah impor.
export async function daftarProdi(koneksi, idFakultas = null) {
    const [baris] = await koneksi.execute(`
        SELECT p.id, p.id_fakultas, p.kode_prodi, p.nama_prodi, p.jenjang, p.kampus, f.nama_fakultas
        FROM program_studi AS p
        JOIN fakultas AS f ON f.id = p.id_fakultas
        ${idFakultas === null ? '' : 'WHERE p.id_fakultas = ?'}
        ORDER BY p.nama_prodi, p.jenjang, p.kampus
    `, idFakultas === null ? [] : [idFakultas]);
    return baris;
}

// Batasi respons pendaftaran pada identitas unit akademik.
export async function daftarFakultas(db) {
    const [baris] = await db.execute(
        'SELECT id, kode_fakultas, nama_fakultas FROM fakultas ORDER BY nama_fakultas'
    );
    return baris;
}
