import { bukaStorage } from '../repositories/storage.js';

const { storage, bucket } = bukaStorage(process.env);
const { data: daftar, error } = await storage.listBuckets();
if (error) throw error;

// Buat hanya bucket yang belum tersedia. Laporkan konflik izin pada bucket lama.
for (const nama of Object.values(bucket)) {
    const lama = daftar.find(item => item.name === nama);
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
