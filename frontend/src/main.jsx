import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import '@fontsource-variable/dm-sans/index.css';
import './style.css';
import { api } from './api/client';
import { Memuat, Pesan } from './Shared';
import Akun from './pages/Akun';
import { Beranda, Jelajahi, MataKuliah, Dokumen } from './pages/Katalog';
import { Unggah } from './pages/Kontribusi';
import { Tersimpan } from './pages/Belajar';
import { Kerangka, Profil } from './pages/Ruang';

// Satu permintaan profil aktif untuk pemulihan sesi, login dan pembaruan status.
function useSesi() {
    const [sesi, atur] = useState({ memuat: true });
    const permintaan = useRef();

    // Batalkan pembacaan lama agar hasilnya tidak menimpa sesi yang lebih baru.
    const periksa = useCallback(async (latar = false) => {
        if (latar && permintaan.current) return;
        permintaan.current?.abort();
        const aktif = new AbortController();
        permintaan.current = aktif;
        try {
            const profil = await api('/profil', { signal: aktif.signal });
            if (!aktif.signal.aborted) atur({ profil });
        } catch (error) {
            // Respons 401 sudah ditangani oleh pendengar unive:keluar.
            if (aktif.signal.aborted || error.status === 401) return;
            // Gangguan jaringan saat kembali ke tab tidak boleh menghapus isian.
            atur(lama => latar && !lama.memuat ? lama : { gagal: error.message });
        } finally {
            if (permintaan.current === aktif) permintaan.current = null;
        }
    }, []);

    useEffect(() => {
        function kedaluwarsa() {
            permintaan.current?.abort();
            atur(lama => ({ kedaluwarsa: Boolean(lama.profil || lama.kedaluwarsa) }));
        }
        const fokus = () => periksa(true);
        window.addEventListener('unive:keluar', kedaluwarsa);
        window.addEventListener('focus', fokus);
        periksa();
        return () => {
            permintaan.current?.abort();
            window.removeEventListener('unive:keluar', kedaluwarsa);
            window.removeEventListener('focus', fokus);
        };
    }, [periksa]);

    // Keluar atas permintaan pengguna tidak memunculkan peringatan sesi kedaluwarsa.
    async function logout() {
        await api('/auth/logout', { method: 'POST' });
        permintaan.current?.abort();
        atur({ keluar: true });
    }
    return { ...sesi, periksa, logout };
}

// Sembunyikan halaman privat sampai cookie HttpOnly selesai diperiksa.
function Aplikasi() {
    const { profil, memuat, gagal, kedaluwarsa, keluar, periksa, logout } = useSesi();
    const lokasi = useLocation();
    const halaman = lokasi.pathname.replace(/\/+$/, '');
    const halamanAkun = halaman === '/masuk' || halaman === '/daftar';

    // Buka halaman baru dari atas, termasuk setelah mengirim formulir panjang di ponsel.
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [lokasi.pathname]);

    if (gagal) return <div className="mx-auto max-w-lg p-6">
        <Pesan error retry={() => periksa()}>{gagal}</Pesan>
    </div>;
    if (memuat) return <Memuat />;
    if (!profil) {
        if (!halamanAkun) {
            return <Navigate to="/masuk" replace state={keluar ? null : { asal: lokasi.pathname + lokasi.search }} />;
        }
        return <Akun key={halaman} daftar={halaman === '/daftar'} masuk={periksa} kedaluwarsa={kedaluwarsa} />;
    }
    if (halamanAkun) return <Navigate to={lokasi.state?.asal || '/'} replace />;
    return <Routes>
        <Route element={<Kerangka profil={profil} />}>
            <Route index element={<Beranda profil={profil} />} />
            <Route path="jelajahi" element={<Jelajahi />} />
            <Route path="mata-kuliah/:id" element={<MataKuliah />} />
            <Route path="arsip" element={<MataKuliah />} />
            <Route path="arsip/:id" element={<Dokumen profil={profil} />} />
            <Route path="unggah" element={<Unggah profil={profil} />} />
            <Route path="arsip/:id/edit" element={<Unggah profil={profil} />} />
            <Route path="tersimpan" element={<Tersimpan />} />
            <Route path="profil" element={<Profil profil={profil} logout={logout} perbarui={periksa} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
    </Routes>;
}

// Router menjaga riwayat dan mendukung pembukaan langsung halaman privat.
createRoot(document.getElementById('root')).render(<BrowserRouter><Aplikasi /></BrowserRouter>);
