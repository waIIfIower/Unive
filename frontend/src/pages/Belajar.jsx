import { useReducer, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUp, Bookmark, ChevronRight, Code2, ExternalLink, FileText, NotebookPen, RefreshCw, Send, Trash2 } from 'lucide-react';
import { Data, useAksi } from '../Data';
import { IkonBerkas, JudulArsip, Pesan, Pintasan } from '../Shared';
import { jenisDokumen } from '../../../shared/dokumen.js';
import { api } from '../api/client';

// URL relatif menjaga cookie sesi pada permintaan penampil maupun tab baru.
function Penampil({ arsip, url }) {
    const [gagal, tandai] = useState(false);
    const pdf = arsip.format_berkas === 'PDF';
    // Browser tanpa penampil PDF dapat memulai unduhan otomatis jika iframe tetap dibuat.
    const tanpaPenampil = pdf && navigator.pdfViewerEnabled === false;
    // Sembunyikan panel miniatur dan sesuaikan halaman dengan lebar kolom bila didukung.
    const pratinjau = url + '#navpanes=0&view=FitH';
    return <section className="viewer" aria-label="Dokumen">
        <div className="study-bar">
            <strong className="flex gap-2 items-center"><IkonBerkas format={arsip.format_berkas} />{arsip.format_berkas}</strong>
            <a className="link flex items-center gap-2" href={url} target="_blank" rel="noreferrer">
                Buka di tab baru <ExternalLink size={16} />
            </a>
        </div>
        {tanpaPenampil ? <div className="grid gap-4 p-6 justify-items-center text-center my-auto">
            <FileText size={44} className="muted" />
            <strong>Pratinjau PDF tidak tersedia di browser ini.</strong>
            <p>Buka PDF di tab baru atau unduh untuk membacanya di perangkat Anda.</p>
            <a className="primary" href={url} download={'arsip-' + arsip.id + '.pdf'}>Unduh PDF</a>
        </div> : pdf ? <iframe src={pratinjau} title={arsip.judul} /> : gagal
            ? <Pesan error retry={() => tandai(false)}>Gambar belum dapat dimuat.</Pesan>
            : <div className="sheet" role="region" tabIndex={0} aria-label="Pratinjau gambar">
                <img src={url} alt={arsip.judul} onError={() => tandai(true)} />
            </div>}
    </section>;
}

// Ubah tombol sesuai status terakhir dari transaksi server.
function Dukungan({ url, awal }) {
    const [{ didukung, jumlah_dukungan }, ubah] = useState(awal);
    const { sibuk, jalankan, kesalahan } = useAksi();

    // Tunggu jumlah terbaru sebelum mengubah tampilan.
    function klik() {
        jalankan(async () => ubah(await api(url, { method: didukung ? 'DELETE' : 'PUT' })));
    }
    return <>
        <button className="study-btn" type="button" aria-pressed={Boolean(didukung)}
            onClick={klik} disabled={sibuk} title={didukung ? 'Batalkan dukungan' : 'Dukung arsip'}>
            <ArrowUp size={18} />{didukung ? 'Didukung' : 'Dukung'} · {jumlah_dukungan}
        </button>
        {kesalahan}
    </>;
}

// Editor yang sama dipakai di halaman detail dan daftar belajar.
function Catatan({ id, nilai, selesai, batal }) {
    const { sibuk, jalankan, kesalahan } = useAksi();
    const url = '/arsip/' + id + '/penanda';

    // Kosongkan editor hanya setelah catatan berhasil disimpan.
    function kirim(e) {
        e.preventDefault();
        const catatan_pribadi = new FormData(e.currentTarget).get('catatan_pribadi');
        jalankan(async () => selesai(await api(url, { method: 'PUT', data: { catatan_pribadi } })));
    }
    // Hapus catatan dan penanda bersama setelah konfirmasi pemilik.
    function hapus() {
        if (!window.confirm('Hapus penanda beserta catatan pribadi ini?')) return;
        jalankan(async () => {
            await api(url, { method: 'DELETE' });
            selesai({ tersimpan: false, catatan_pribadi: null });
        });
    }
    return <form className="note-editor" onSubmit={kirim}>
        <label className="grid gap-2 font-bold">Catatan pribadi
            <textarea rows={3} disabled={sibuk} name="catatan_pribadi" maxLength={2000} defaultValue={nilai.catatan_pribadi ?? ''}
                placeholder="Misalnya, ulangi soal nomor 3 sebelum ujian" />
        </label>
        {kesalahan}
        <div className="flex flex-wrap gap-4 items-center">
            <button className="primary" disabled={sibuk}>{nilai.tersimpan ? 'Simpan catatan' : 'Simpan arsip'}</button>
            <button className="link" type="button" disabled={sibuk} onClick={batal}>Batal</button>
            {Boolean(nilai.tersimpan) && <button type="button" className="danger" disabled={sibuk}
                onClick={hapus}>Hapus penanda</button>}
        </div>
    </form>;
}

// Simpan status lokal hanya untuk pengguna dan dokumen yang sedang dilihat.
function AksiBelajar({ arsip, awal }) {
    const [nilai, ubah] = useState(awal);
    const [terbuka, buka] = useState(false);
    return <>
        <div className="study-actions">
            <span className="mr-auto muted">{jenisDokumen[arsip.jenis_dokumen]} · {arsip.tahun_ujian || arsip.tahun_ajaran}
                {' · '}Diunggah oleh {arsip.pengunggah}</span>
            <Dukungan url={'/arsip/' + arsip.id + '/dukungan'} awal={awal} />
            <button className="study-btn" aria-expanded={terbuka} onClick={() => buka(!terbuka)}>
                <Bookmark size={17} fill={nilai.tersimpan ? 'currentColor' : 'none'} />
                {nilai.tersimpan ? 'Tersimpan' : 'Simpan'}
            </button>
        </div>
        {terbuka && <Catatan id={arsip.id} nilai={nilai} batal={() => buka(false)}
            selesai={hasil => { ubah(hasil); buka(false); }} />}
    </>;
}

// Gunakan waktu perangkat pembaca dengan nama bulan dalam bahasa Indonesia.
const waktu = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

// React menampilkan kiriman sebagai teks biasa. Kode tidak dievaluasi sebagai HTML.
function Komentar({ item, admin, muat }) {
    const { sibuk, jalankan, kesalahan } = useAksi();
    const tanggal = new Date(item.waktu * 1000);

    // Muat ulang diskusi setelah komentar dihapus.
    function hapus() {
        if (!window.confirm('Hapus komentar ini secara permanen?')) return;
        jalankan(async () => {
            await api('/pembahasan/' + item.id, { method: 'DELETE' });
            muat();
        });
    }
    return <article className="reply">
        <div className="flex gap-3 justify-between items-start">
            <div><strong>{item.penulis}</strong>
                <time dateTime={tanggal.toISOString()}>{waktu.format(tanggal)}</time></div>
            {admin && <button aria-label="Hapus komentar" className="danger p-2" onClick={hapus}
                disabled={sibuk}><Trash2 size={17} /></button>}
        </div>
        <p className="whitespace-pre-wrap">{item.teks_penjelasan}</p>
        {item.potongan_kode && <div className="snippet">
            <small>{item.bahasa_pemrograman || 'Kode'}</small>
            <pre><code>{item.potongan_kode}</code></pre>
        </div>}
        {kesalahan}
    </article>;
}

// Pertahankan draf saat memuat ulang diskusi, kosongkan hanya setelah kiriman berhasil.
function Diskusi({ url, admin }) {
    const [versi, muat] = useReducer(v => v + 1, 0);
    const [kode, tampil] = useState(false);
    const { sibuk, jalankan, kesalahan } = useAksi();

    // Muat komentar baru setelah server mengonfirmasi penerimaan.
    function kirim(e) {
        e.preventDefault();
        const form = e.currentTarget;
        const data = Object.fromEntries(new FormData(form));
        jalankan(async () => {
            await api(url, { data });
            form.reset();
            tampil(false);
            muat();
        });
    }
    return <section className="discussion" aria-label="Pembahasan">
        <div className="study-bar">
            <h2>Pembahasan</h2>
            <button className="link p-2" aria-label="Muat ulang pembahasan" title="Muat ulang pembahasan"
                onClick={muat}><RefreshCw size={17} /></button>
        </div>
        <div className="replies">
            <Data key={versi} url={url}>{daftar => daftar.length
                ? daftar.map(item => <Komentar key={item.id} item={item} admin={admin} muat={muat} />)
                : <p className="p-5">Belum ada pembahasan. Mulai dengan pertanyaan atau langkah penyelesaian.</p>}
            </Data>
        </div>
        <form className="composer" onSubmit={kirim}>
            <textarea aria-label="Teks pembahasan" name="teks_penjelasan" placeholder="Tulis pembahasan…"
                rows={3} required maxLength={2000} disabled={sibuk} />
            {/* Menyembunyikan kode mempertahankan draf dan mengecualikannya dari pengiriman. */}
            <fieldset hidden={!kode} disabled={!kode || sibuk} className="grid gap-3">
                <input aria-label="Bahasa pemrograman" name="bahasa_pemrograman" placeholder="Bahasa pemrograman" maxLength={50} />
                <textarea className="font-mono" name="potongan_kode" aria-label="Potongan kode" rows={4}
                    placeholder="Tempel kode di sini" maxLength={8000} spellCheck={false} />
            </fieldset>
            {kesalahan}
            <div className="flex flex-wrap gap-2 justify-between items-center">
                <button type="button" className="link flex gap-2 items-center" aria-expanded={kode}
                    disabled={sibuk} onClick={() => tampil(!kode)}><Code2 size={19} />{kode ? 'Tanpa kode' : 'Tambah kode'}</button>
                <button className="primary" disabled={sibuk}><Send size={16} />Kirim</button>
            </div>
        </form>
    </section>;
}

// Susunan dua kolom berubah menjadi satu kolom pada layar sempit.
export function Belajar({ arsip, profil }) {
    const dasar = '/arsip/' + arsip.id;
    return <>
        <Data url={dasar + '/interaksi'}>{awal => <AksiBelajar awal={awal} arsip={arsip} />}</Data>
        <div className="study">
            <Penampil arsip={arsip} url={'/api' + dasar + '/berkas'} />
            <Diskusi url={dasar + '/pembahasan'} admin={profil.peran === 'ADMIN'} />
        </div>
    </>;
}

// Perbarui atau lepas penanda tanpa memuat ulang seluruh halaman.
function DaftarBelajar({ awal }) {
    const [daftar, isi] = useState(awal);
    const [edit, pilih] = useState(null);

    // Tutup hanya editor terkait jika permintaan selesai setelah pengguna berpindah.
    function perbarui(id, nilai) {
        isi(baris => nilai.tersimpan
            ? baris.map(a => a.id === id ? { ...a, ...nilai } : a)
            : baris.filter(a => a.id !== id));
        pilih(aktif => aktif === id ? null : aktif);
    }
    if (!daftar.length) return <Pesan>Buka arsip dan pilih Simpan untuk menambahkannya di sini.</Pesan>;
    return <div className="saved">{daftar.map(a => <article key={a.id}>
        <Link to={'/arsip/' + a.id} state={{ asal: '/tersimpan' }} className="row">
            <Bookmark size={19} fill="currentColor" />
            <JudulArsip arsip={a} />
            <ChevronRight size={18} />
        </Link>
        {edit === a.id ? <Catatan id={a.id} nilai={{ ...a, tersimpan: true }} batal={() => pilih(null)}
            selesai={nilai => perbarui(a.id, nilai)} /> : <>
            {a.catatan_pribadi && <p>{a.catatan_pribadi}</p>}
            <button className="link shortcut" onClick={() => pilih(a.id)}>
                <NotebookPen size={16} />
                {a.catatan_pribadi ? 'Edit catatan' : 'Tambah catatan'}
            </button>
        </>}
    </article>)}</div>;
}

// Daftar selalu berasal dari sesi aktif tanpa parameter pemilik di URL.
export function Tersimpan() {
    return <>
        <h1>Tersimpan</h1>
        <Data url="/penanda">{awal => <DaftarBelajar awal={awal} />}</Data>
        <Pintasan to="/jelajahi">Jelajahi mata kuliah</Pintasan>
    </>;
}
