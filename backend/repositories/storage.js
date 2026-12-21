import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

// Pemeriksaan yang sama berlaku saat server dimulai dan saat bucket disiapkan.
export function bukaStorage(env) {
    const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: kunci, BUCKET_ARSIP: arsip, BUCKET_BUKTI: bukti } = env;
    if (!url || !kunci || !arsip || !bukti) throw new Error('Lengkapi konfigurasi Supabase di backend/.env.');
    if (arsip === bukti) throw new Error('Gunakan dua nama bucket berbeda untuk arsip dan bukti.');
    return { storage: createClient(url, kunci).storage, bucket: { arsip, bukti } };
}

// Bentuk alamat objek privat tanpa token. Jangan pernah mengambil URL bebas dari database.
export function penyimpanan(env) {
    const { storage, bucket } = bukaStorage(env);
    const awal = jenis => new URL('/storage/v1/object/authenticated/' + bucket[jenis] + '/', env.SUPABASE_URL).href;

    // Batasi baca dan hapus ke objek buatan aplikasi dalam bucket yang sesuai.
    function nama(jenis, alamat) {
        const prefix = awal(jenis);
        const file = alamat.slice(prefix.length);
        if (!alamat.startsWith(prefix) || !/^[a-f0-9-]{36}\.(pdf|jpeg|png)$/.test(file)) {
            throw new Error('Lokasi objek tidak valid.');
        }
        return file;
    }

    return {
        // Tolak penyimpanan jika akses bucket berubah menjadi publik.
        async simpan(jenis, file) {
            const info = await storage.getBucket(bucket[jenis]);
            if (info.data?.public !== false) throw new Error('Bucket privat tidak tersedia.');
            const path = randomUUID() + '.' + file.format.toLowerCase();
            const { error } = await storage.from(bucket[jenis]).upload(path, file.isi, { contentType: file.mime });
            if (error) throw error;
            return awal(jenis) + path;
        },
        // Alirkan arsip maupun bukti tanpa memuat seluruh objek ke memori backend.
        async alir(jenis, alamat) {
            const path = nama(jenis, alamat);
            const { data, error } = await storage.from(bucket[jenis]).download(path).asStream();
            if (error || !data) throw error ?? new Error('Aliran kosong.');
            return data;
        },
        // Operasi hapus aman diulang untuk jalur objek yang sama.
        async hapus(jenis, alamat) {
            const { error } = await storage.from(bucket[jenis]).remove([nama(jenis, alamat)]);
            if (error) throw error;
        },
    };
}
