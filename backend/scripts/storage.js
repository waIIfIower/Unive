import { createClient } from '@supabase/supabase-js';

// Pastikan pemisahan bucket sebelum melakukan perubahan pada proyek cloud.
const { SUPABASE_URL, SUPABASE_SECRET_KEY, BUCKET_ARSIP, BUCKET_BUKTI } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !BUCKET_ARSIP || !BUCKET_BUKTI) {
    throw new Error('Lengkapi konfigurasi Supabase di backend/.env.');
}
if (BUCKET_ARSIP === BUCKET_BUKTI) {
    throw new Error('Gunakan dua nama bucket berbeda untuk arsip dan bukti.');
}

const { storage } = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY);
const { data: daftar, error } = await storage.listBuckets();
if (error) throw error;

// Buat hanya bucket yang belum tersedia. Laporkan konflik izin pada bucket lama.
for (const nama of [BUCKET_ARSIP, BUCKET_BUKTI]) {
    const lama = daftar.find(bucket => bucket.name === nama);
    if (lama?.public) throw new Error('Bucket harus privat: ' + nama);
    if (!lama) {
        const hasil = await storage.createBucket(nama, { public: false });
        if (hasil.error) throw hasil.error;
    }
    const hasil = await storage.getBucket(nama);
    if (hasil.error) throw hasil.error;
    if (hasil.data.public !== false) throw new Error('Periksa izin bucket ' + nama);
    console.log('Bucket privat siap:', nama);
}
