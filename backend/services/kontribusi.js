import { KesalahanApi, idValid, jenisDokumen, tahunValid, tahunAjaranValid } from './validasi.js';
import { createHash } from 'node:crypto';
import { transaksi } from '../config/database.js';
import { alirBerkas, bersihkan, simpan } from './berkas.js';
import { arsip, mataKuliah } from '../repositories/katalog.js';
import { inisial, ringkas, namaLengkap } from '../../shared/matkul.js';
import * as repo from '../repositories/kontribusi.js';

// Validasi sebelum mengunggah, termasuk ketika mata kuliah baru belum memiliki ID.
function metadata(input, lama = {}) {
    const { judul, nama_dosen, jenis_dokumen, tahun_ujian, ada_kunci_resmi = false } = { ...lama, ...input };
    const { periode_semester, tahun_ajaran } = input;
    if (typeof judul !== 'string' || !judul.trim() || judul.length > 255 ||
        (nama_dosen != null && (typeof nama_dosen !== 'string' || nama_dosen.length > 150)) ||
        !jenisDokumen.includes(jenis_dokumen) ||
        (periode_semester != null && !['GANJIL', 'GENAP', 'PENDEK'].includes(periode_semester)) ||
        ![false, true, 0, 1, 'true', 'false'].includes(ada_kunci_resmi)) {
        throw new KesalahanApi(400, 'Periksa judul, jenis, periode, dosen dan kunci jawaban.');
    }
    if (!tahunValid(tahun_ujian) || Number(tahun_ujian) > new Date().getFullYear()) {
        throw new KesalahanApi(400, 'Isi tahun dokumen yang sudah berlangsung.');
    }
    if (tahun_ajaran != null && !tahunAjaranValid(tahun_ajaran)) {
        throw new KesalahanApi(400, 'Gunakan dua tahun berurutan, misalnya 2024/2025.');
    }
    return {
        judul: judul.trim(), jenis_dokumen, tahun_ujian: Number(tahun_ujian), tahun_ajaran,
        periode_semester, nama_dosen: nama_dosen?.trim() || null,
        ada_kunci_resmi: [true, 1, 'true'].includes(ada_kunci_resmi),
    };
}

// Hitung ulang hanya bila mata kuliah, tahun atau periode berubah. Semester 0 belum terjadwal.
function lengkapi(data, mk, lama = {}) {
    const gantiMatkul = mk.id !== lama.id_matkul;
    const otomatis = mk.semester ? (mk.semester % 2 ? 'GANJIL' : 'GENAP') : null;
    const periode_semester = data.periode_semester ?? (gantiMatkul ? otomatis : lama.periode_semester);
    const berubah = gantiMatkul || data.tahun_ujian !== lama.tahun_ujian || periode_semester !== lama.periode_semester;
    let tahun_ajaran = data.tahun_ajaran ?? (berubah ? null : lama.tahun_ajaran);
    if (berubah && periode_semester && !tahun_ajaran) {
        const awal = data.tahun_ujian - (periode_semester === 'GANJIL' ? 0 : 1);
        if (!tahunValid(awal)) throw new KesalahanApi(400, 'Periksa tahun dokumen dan periode semester.');
        tahun_ajaran = awal + '/' + (awal + 1);
    }
    return { ...data, id_matkul: mk.id, periode_semester, tahun_ajaran };
}

// Hanya formulir tambah arsip yang boleh mengusulkan nama baru.
function usulan(data) {
    if (data.nama_matkul == null && data.singkatan == null) return null;
    if (data.id_matkul || typeof data.nama_matkul !== 'string') {
        throw new KesalahanApi(400, 'Pilih mata kuliah atau masukkan satu nama baru.');
    }
    const nama = data.nama_matkul.trim().replace(/\s+/g, ' ');
    const kode = (data.singkatan || '').trim().toUpperCase();
    if (nama.length > 150 || !/\p{L}/u.test(nama)) {
        throw new KesalahanApi(400, 'Masukkan nama mata kuliah yang valid, maksimal 150 karakter.');
    }
    if (kode && !/^[A-Z0-9]{2,32}$/.test(kode)) {
        throw new KesalahanApi(400, 'Singkatan harus terdiri dari 2–32 huruf atau angka.');
    }
    return { nama, kode };
}

// Setelah mengunci prodi, baca ulang agar unggahan bersamaan memakai satu ID.
async function cariAtauTambah(db, prodi, { nama, kode }) {
    await repo.kunciProdi(db, prodi);
    const daftar = await mataKuliah(db, { id_prodi: prodi });
    const kata = ringkas(nama);
    const cocok = daftar.filter(m => m.kata_kunci.includes(kata));
    if (cocok.length > 1) {
        throw new KesalahanApi(409, 'Singkatan ini dipakai beberapa mata kuliah. Pilih nama lengkapnya.');
    }
    if (cocok.length === 1) return cocok[0];

    // Singkatan boleh dipakai untuk mencari, tetapi tidak sebagai nama baru.
    if (!namaLengkap(nama)) {
        throw new KesalahanApi(400, 'Tulis nama lengkap mata kuliah, misalnya Pemrograman Berorientasi Objek.');
    }

    // Inisial yang sama tidak perlu disimpan dua kali sebagai kode unik prodi.
    const singkatan = ringkas(kode);
    if (kode && daftar.some(m => m.kata_kunci.includes(singkatan))) {
        if (singkatan !== inisial(nama)) {
            throw new KesalahanApi(409, 'Singkatan sudah dipakai. Pilih mata kuliahnya atau gunakan singkatan lain.');
        }
        kode = '';
    }
    kode ||= 'AUTO-' + createHash('sha256').update(kata).digest('hex').slice(0, 24);
    const id = await repo.tambahMatkul(db, prodi, nama, kode);
    return { id, semester: 0 };
}

// Persetujuan hanya berlaku di program studi pada profil sesi.
export function wajibKontributor(akun) {
    if (akun.status_verifikasi_prodi !== 'DISETUJUI') {
        throw new KesalahanApi(403, 'Program studi harus disetujui sebelum mengunggah.');
    }
}

// Kelola izin untuk verifikasi prodi dan arsip.
export function kontribusi(pool, storage) {
    // Admin tidak boleh menangani buktinya sendiri.
    async function bukti(akun, id) {
        if (id === akun.id) throw new KesalahanApi(403, 'Tidak dapat meninjau pengajuan sendiri.');
        const url = await repo.bukti(pool, id, akun.sudah_terverifikasi);
        if (!url) throw new KesalahanApi(404, 'Pengajuan tidak ditemukan atau sudah diproses.');
        return url;
    }

    // Cegah manipulasi pilihan mata kuliah dari klien dan kembalikan data semesternya.
    async function cekProdi(db, prodi, id) {
        const mk = await repo.pilihan(db, prodi, idValid(id));
        if (!mk) throw new KesalahanApi(403, 'Mata kuliah di luar program studi Anda.');
        return mk;
    }

    // Admin hanya mendapat pengecualian untuk hapus di lingkungan akunnya sendiri.
    async function milik(db, akun, id, moderasi = false) {
        const lama = await repo.kunciArsip(db, id);
        if (!lama) throw new KesalahanApi(404, 'Arsip tidak ditemukan.');
        const bolehHapus = moderasi && akun.peran === 'ADMIN';
        if (akun.sudah_terverifikasi !== lama.sudah_terverifikasi || (lama.id_pengunggah !== akun.id && !bolehHapus)) {
            throw new KesalahanApi(403, 'Anda tidak dapat mengubah arsip ini.');
        }
        return lama;
    }

    return {
        // Bukti pengajuan ulang menggantikan alasan perbaikan sebelumnya.
        async ajukan(akun, file) {
            if (akun.peran !== 'MAHASISWA' || !['BELUM_DIAJUKAN', 'PERLU_PERBAIKAN'].includes(akun.status_verifikasi_prodi)) {
                throw new KesalahanApi(409, 'Pengajuan tidak tersedia untuk status ini.');
            }
            await simpan(storage, 'bukti', file, async url => {
                if (!await repo.ajukan(pool, akun, url)) throw new KesalahanApi(409, 'Status telah berubah.');
            });
        },
        unggahan: id_pengunggah => arsip(pool, { id_pengunggah }),
        antrean: akun => repo.antrean(pool, akun.sudah_terverifikasi),
        // Gunakan nama generik agar nama file asli tidak terungkap.
        async unduh(akun, id) {
            const url = await bukti(akun, id);
            return alirBerkas(storage, 'bukti', url, url.split('.').pop());
        },
        // Lepaskan referensi lebih dahulu sebelum menghapus objek yang sudah diputuskan.
        async putuskan(akun, id, { status, alasan }) {
            const url = await bukti(akun, id);
            if (!['DISETUJUI', 'PERLU_PERBAIKAN'].includes(status) ||
                (status === 'PERLU_PERBAIKAN' && (typeof alasan !== 'string' || !alasan.trim() || alasan.length > 500))) {
                throw new KesalahanApi(400, 'Pilih keputusan dan isi alasan perbaikan maksimal 500 karakter.');
            }
            const catatan = status === 'DISETUJUI' ? null : alasan.trim();
            if (!await repo.putuskan(pool, id, url, status, catatan)) throw new KesalahanApi(409, 'Status telah berubah.');
            await bersihkan(storage, 'bukti', url);
        },
        // Pastikan izin dan metadata lengkap sebelum mengirim objek ke cloud.
        async tambah(akun, data, file) {
            wajibKontributor(akun);
            const baru = usulan(data);
            if (baru && akun.peran !== 'MAHASISWA') {
                throw new KesalahanApi(403, 'Hanya mahasiswa dapat menambahkan mata kuliah.');
            }
            const nilai = metadata(data);
            const pilihan = baru ? null : await cekProdi(pool, akun.id_prodi, data.id_matkul);
            return simpan(storage, 'arsip', file, (url, format) => {
                // Satu INSERT cukup kecuali jika mata kuliah juga perlu dibuat.
                async function catat(db, mk) {
                    const id = await repo.tambah(db, akun, lengkapi(nilai, mk), url, format);
                    if (!id) throw new KesalahanApi(403, 'Izin unggah berubah.');
                    return { id };
                }
                if (pilihan) return catat(pool, pilihan);
                return transaksi(pool, async db => catat(db, await cariAtauTambah(db, akun.id_prodi, baru)));
            });
        },
        // Gabungkan setiap PATCH dengan versi terakhir di bawah kunci yang sama.
        ubah(akun, id, data) {
            return transaksi(pool, async db => {
                const lama = await milik(db, akun, id);
                wajibKontributor(lama);
                const { id_matkul = lama.id_matkul } = data;
                const mk = await cekProdi(db, lama.id_prodi, id_matkul);
                const nilai = lengkapi(metadata(data, lama), mk, lama);
                const kolom = Object.keys(data);
                if (!kolom.length || kolom.some(k => !Object.hasOwn(nilai, k))) {
                    throw new KesalahanApi(400, 'Hanya metadata arsip yang dapat diubah.');
                }
                await repo.ubah(db, id, nilai);
            });
        },
        // Hapus objek hanya setelah transaksi penghapusan data induk berhasil.
        async hapus(akun, id) {
            const url = await transaksi(pool, async db => {
                const lama = await milik(db, akun, id, true);
                await repo.hapus(db, id);
                return lama.tautan_berkas;
            });
            await bersihkan(storage, 'arsip', url);
        },
    };
}
