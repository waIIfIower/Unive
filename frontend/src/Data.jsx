import { useEffect, useState } from 'react';
import { Memuat, Pesan } from './Shared';
import { api } from './api/client';

// Batalkan permintaan lama saat URL berubah agar hasil tidak tertukar.
export function useData(url) {
    const [hasil, isi] = useState({});
    const [ulang, coba] = useState(0);
    useEffect(() => {
        if (!url) return;
        const kontrol = new AbortController();
        api(url, { signal: kontrol.signal }).then(data => {
            if (!kontrol.signal.aborted) isi({ url, data });
        }).catch(error => {
            if (!kontrol.signal.aborted) isi({ url, error: error.message });
        });
        return () => kontrol.abort();
    }, [url, ulang]);
    // Muat ulang hanya permintaan ini saat pengguna memilih Coba lagi.
    function retry() {
        isi({});
        coba(n => n + 1);
    }

    if (!url) return {};
    if (hasil.url !== url) return { memuat: true };
    return { data: hasil.data, error: hasil.error, retry };
}

// Daftar dan detail berbagi tampilan pemuatan serta penanganan galat.
export function Data({ url, children }) {
    const hasil = useData(url);
    if (hasil.memuat) return <Memuat />;
    if (hasil.error) return <Pesan error retry={hasil.retry}>{hasil.error}</Pesan>;
    return children(hasil.data);
}

// Cegah pengiriman berulang dan tampilkan kegagalan tanpa menghapus isian.
export function useAksi() {
    const [sibuk, tunggu] = useState(false);
    const [pesan, gagal] = useState('');

    // Tangani status tombol dan pesan untuk satu tindakan pengguna.
    async function jalankan(aksi) {
        if (sibuk) return;
        tunggu(true);
        gagal('');
        try {
            await aksi();
        } catch (err) {
            gagal(err.message);
        } finally {
            tunggu(false);
        }
    }
    return { sibuk, jalankan, hapusPesan: () => gagal(''), kesalahan: pesan && <Pesan error>{pesan}</Pesan> };
}
