import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Bookmark, Compass, House, LogOut, Upload, UserRound } from 'lucide-react';
import { Data, useAksi } from '../Data';
import { DaftarArsip, Logo, Pesan, Pintasan } from '../Shared';
import { Admin, Verifikasi } from './Kontribusi';

// Gunakan urutan navigasi yang sama di desktop dan ponsel.
const menu = [
    ['/', 'Beranda', House], ['/jelajahi', 'Jelajahi', Compass], ['/tersimpan', 'Tersimpan', Bookmark],
    ['/unggah', 'Unggah', Upload], ['/profil', 'Profil', UserRound],
];

// Navigasi bersama untuk halaman dengan sesi aktif.
export function Kerangka({ profil }) {
    const lokasi = useLocation();
    const pathname = lokasi.pathname.replace(/\/$/, '') || '/';
    // Pertahankan penanda bagian ketika membuka mata kuliah atau rincian dokumen.
    const bagian = pathname.endsWith('/edit') ? '/unggah'
        : /^\/(arsip|mata-kuliah)(\/|$)/.test(pathname) ? '/jelajahi' : pathname;
    const ringkas = ['/profil', '/unggah', '/tersimpan'].includes(bagian);
    return <div className="workspace">
        <header><div className="bar">
            <Link to="/" aria-label="Unive, beranda"><Logo /></Link>
            <nav aria-label="Utama">{menu.map(([url, teks, Icon]) =>
                <Link key={url} to={url} aria-current={pathname === url ? 'page' : bagian === url ? 'location' : undefined}>
                    <Icon size={19} />{teks}
                </Link>)}</nav>
            {!profil.sudah_terverifikasi && <span className="demo">Demo lokal</span>}
        </div></header>
        <main className={ringkas ? 'content narrow' : 'content'}><Outlet key={profil.id} /></main>
    </div>;
}

// Gunakan label Indonesia untuk status dari API.
const status = {
    DISETUJUI: 'Disetujui', MENUNGGU: 'Menunggu persetujuan',
    BELUM_DIAJUKAN: 'Belum diajukan', PERLU_PERBAIKAN: 'Perlu perbaikan',
};

// Profil menampilkan data API, termasuk status email dan prodi yang terpisah.
export function Profil({ profil, logout, perbarui }) {
    const [tab, pilih] = useState('profil');
    const admin = profil.peran === 'ADMIN';
    const { sibuk, jalankan, kesalahan } = useAksi();
    const data = [
        ['Email kampus', profil.email_kampus], ['NIM', profil.nim],
        ['Fakultas atau kampus', profil.nama_fakultas], ['Program studi', profil.nama_prodi],
        ['Angkatan', profil.tahun_angkatan], ['Verifikasi email', profil.sudah_terverifikasi ? 'Terverifikasi' : 'Belum diverifikasi'],
        ['Verifikasi prodi', status[profil.status_verifikasi_prodi]],
    ];
    return <>
        <h1>Profil</h1>
        {admin && <div className="tabs">
            {['profil', 'admin'].map(t => <button key={t} aria-pressed={tab === t}
                onClick={() => pilih(t)}>
                {t === 'profil' ? 'Profil saya' : 'Admin'}</button>)}
        </div>}
        {admin && tab === 'admin' ? <Admin /> : <>
            <section className="profile">
                <div className="section-head">
                    <h2>{profil.nama_lengkap}</h2>
                    <button className="logout" onClick={() => jalankan(logout)} disabled={sibuk}><LogOut size={17} /> Keluar</button>
                </div>
                <dl>{data.map(([nama, nilai]) => <div key={nama}><dt>{nama}</dt><dd>{nilai}</dd></div>)}</dl>
                {kesalahan}
            </section>
            {!admin && <Verifikasi profil={profil} perbarui={perbarui} />}
            <div className="section-head">
                <h2>Unggahan saya</h2>
                <Pintasan to="/tersimpan">Tersimpan dan catatan pribadi</Pintasan>
            </div>
            <Data url="/profil/arsip">{daftar => daftar.length
                ? <DaftarArsip daftar={daftar} ringkas /> : <Pesan>Belum ada unggahan.</Pesan>}</Data>
        </>}
    </>;
}
