import { useReducer, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ExternalLink, FileCheck2, Paperclip, Pencil, Save, Trash2, Upload } from 'lucide-react';
import { Bidang, JenisDokumen, Memuat, Pesan, Pintasan } from '../Shared';
import { namaLengkap, ringkas } from '../../../shared/matkul.js';
import { batasBerkas } from '../../../shared/dokumen.js';
import { api } from '../api/client';
import { Data, useAksi, useData } from '../Data';

// Pemilih berkas tunggal dengan batas yang juga ditegakkan di API.
function Berkas({ label }) {
    const [{ nama, galat }, pilih] = useState({});
    const batas = batasBerkas / (1024 * 1024) + ' MB';

    // Gunakan alasan penolakan yang sama di bawah bidang dan di validasi peramban.
    function ubah(e) {
        const file = e.target.files[0];
        const pesan = file?.size === 0 ? 'Berkas kosong. Pilih berkas lain.'
            : file?.size > batasBerkas ? 'Berkas terlalu besar. Pilih berkas hingga ' + batas + '.' : '';
        e.target.setCustomValidity(pesan);
        pilih({ nama: file?.name, galat: pesan });
    }

    return <div className="field">
        <label htmlFor="berkas">{label}</label>
        <div className="file-picker">
            <input id="berkas" type="file" name="berkas" required accept=".png,.jpg,.jpeg,.pdf"
                aria-describedby="batas-berkas" aria-invalid={Boolean(galat)} onChange={ubah} />
            <span><Paperclip size={17} />{nama ? 'Ganti berkas' : 'Pilih berkas'}</span>
            <span>{nama || 'Belum ada berkas'}</span>
        </div>
        <small id="batas-berkas" aria-live="polite" className={galat ? 'danger' : ''}>
            {galat || 'PDF, JPEG, atau PNG · Maksimal ' + batas}
        </small>
    </div>;
}

// Pengajuan ulang hanya tersedia jika admin meminta perbaikan.
export function Verifikasi({ profil, perbarui }) {
    const { sibuk, jalankan, kesalahan } = useAksi();
    const status = profil.status_verifikasi_prodi;
    if (status === 'DISETUJUI') return <Link className="primary justify-self-start" to="/unggah"><Upload size={18} />Unggah arsip</Link>;
    if (status === 'MENUNGGU') return <>
        <Pesan>Bukti sudah diterima dan menunggu pemeriksaan admin.</Pesan>
        <button className="link justify-self-start" onClick={() => jalankan(perbarui)} disabled={sibuk}>Periksa status</button>
        {kesalahan}
    </>;

    // Perbarui profil dari server setelah bukti berhasil diterima.
    function kirim(e) {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        jalankan(async () => {
            await api('/verifikasi-prodi', { data });
            await perbarui();
        });
    }
    return <form className="panel grid gap-4" onSubmit={kirim}>
        <h2>Verifikasi program studi</h2>
        {profil.alasan_keputusan && <Pesan error>Perlu perbaikan. {profil.alasan_keputusan}</Pesan>}
        <p>Potong bukti akademik hingga hanya nama, NIM, dan program studi yang terlihat.
            Tutupi data lain. Bukti dihapus setelah admin membuat keputusan.</p>
        {!profil.sudah_terverifikasi && <Pesan>Gunakan bukti simulasi saja dalam mode demo.</Pesan>}
        <Berkas label="Bukti program studi" />
        {kesalahan}
        <button disabled={sibuk} className="primary justify-self-start"><FileCheck2 size={19} />
            {sibuk ? 'Mengirim…' : 'Kirim bukti'}</button>
    </form>;
}

// Keputusan dan alasan dikelola terpisah untuk setiap mahasiswa.
function Tinjauan({ akun, selesai }) {
    const { sibuk, jalankan, kesalahan } = useAksi();
    const [status, pilih] = useState('');
    const url = '/admin/verifikasi/' + akun.id;

    // Minta konfirmasi karena bukti akan dihapus setelah keputusan.
    function kirim(e) {
        e.preventDefault();
        const alasan = new FormData(e.currentTarget).get('alasan');
        if (!window.confirm('Kirim keputusan untuk ' + akun.nama_lengkap + ' dan hapus buktinya?')) return;
        jalankan(async () => {
            await api(url, { method: 'PATCH', data: { status, alasan } });
            selesai();
        });
    }
    return <form className="panel grid gap-4" onSubmit={kirim}>
        <div><strong>{akun.nama_lengkap} · {akun.nim}</strong>
            <p>{akun.jenjang} · {akun.nama_prodi} · {akun.kampus}</p></div>
        <a href={'/api' + url + '/bukti'} className="link shortcut" target="_blank" rel="noreferrer">
            Buka bukti privat<ExternalLink size={16} />
        </a>
        <label className="flex items-center gap-3">
            <input type="checkbox" required />Saya sudah mencocokkan nama, NIM, dan prodi.
        </label>
        <Bidang label="Keputusan" name={'status-' + akun.id} required value={status} onChange={e => pilih(e.target.value)}>
            <option value="">Pilih keputusan</option><option value="DISETUJUI">Setujui</option>
            <option value="PERLU_PERBAIKAN">Perlu perbaikan</option>
        </Bidang>
        {status === 'PERLU_PERBAIKAN' && <label className="grid gap-2">Alasan perbaikan
            <textarea name="alasan" maxLength={500} required /></label>}
        {kesalahan}
        <button className="primary justify-self-start" disabled={sibuk}>Kirim keputusan</button>
    </form>;
}

// Muat ulang antrean setelah admin memutuskan pengajuan.
export function Admin() {
    const [versi, muat] = useReducer(v => v + 1, 0);
    return <>
        <div className="flex justify-between flex-wrap gap-3">
            <h2>Antrean verifikasi</h2><button className="link" onClick={muat}>Muat ulang</button>
        </div>
        <Data key={versi} url="/admin/verifikasi">{daftar => daftar.length
            ? daftar.map(a => <Tinjauan key={a.id} akun={a} selesai={muat} />)
            : <Pesan>Tidak ada pengajuan yang menunggu.</Pesan>}</Data>
    </>;
}

// Pisahkan izin edit milik sendiri dari hak moderasi admin.
export function Kelola({ arsip, profil }) {
    const { state } = useLocation();
    const pergi = useNavigate();
    const { sibuk, jalankan, kesalahan } = useAksi();
    const milik = arsip.id_pengunggah === profil.id;
    if (!milik && profil.peran !== 'ADMIN') return null;

    // Minta persetujuan sebelum menghapus berkas dan pembahasannya.
    function hapus() {
        if (!window.confirm('Hapus “' + arsip.judul + '” beserta berkas dan seluruh data terkait secara permanen?')) return;
        jalankan(async () => {
            await api('/arsip/' + arsip.id, { method: 'DELETE' });
            pergi(milik ? '/profil' : '/arsip', { replace: true });
        });
    }
    return <>
        <div className="flex gap-6 flex-wrap">
            {milik && profil.status_verifikasi_prodi === 'DISETUJUI' &&
                <Link className="study-btn" state={state} to={'/arsip/' + arsip.id + '/edit'}><Pencil size={18} />Edit metadata</Link>}
            <button className="danger shortcut" disabled={sibuk} onClick={hapus}>
                <Trash2 size={18} />Hapus arsip</button>
        </div>
        {kesalahan}
    </>;
}

// Muat pilihan dan metadata bersamaan setelah izin unggah tersedia.
export function Unggah({ profil }) {
    const { id } = useParams();
    const izin = profil.status_verifikasi_prodi === 'DISETUJUI';
    const mahasiswa = profil.peran === 'MAHASISWA';
    const arsip = useData(izin && id && '/arsip/' + encodeURIComponent(id));
    const judul = <h1>{id ? 'Edit metadata' : 'Unggah arsip'}</h1>;

    if (!izin) return <>
        {judul}
        {mahasiswa ? <>
            <Pesan>Program studi harus disetujui sebelum Anda dapat mengunggah arsip.</Pesan>
            <Pintasan to="/profil">Buka profil untuk verifikasi</Pintasan>
        </> : <Pesan>Gunakan akun mahasiswa dengan program studi yang sudah disetujui untuk mengunggah arsip.</Pesan>}
    </>;
    return <>
        {judul}
        <p>{profil.nama_prodi} · {profil.nama_lengkap}</p>
        <Data url={'/mata-kuliah?id_prodi=' + profil.id_prodi}>{daftar => {
            if (arsip.memuat) return <Memuat />;
            if (arsip.error) return <Pesan error retry={arsip.retry}>{arsip.error}</Pesan>;
            if (id && arsip.data.id_pengunggah !== profil.id) return <Pesan error>Hanya pemilik yang dapat mengedit.</Pesan>;
            return <FormArsip key={id} daftar={daftar} arsip={arsip.data} bolehTambah={mahasiswa} />;
        }}</Data>
    </>;
}

// Kode, semester dan SKS membedakan dua entri kurikulum dengan nama yang sama.
function labelMatkul(m) {
    return [m.nama_matkul, m.kode_matkul, m.semester && 'Sem ' + m.semester, m.sks && m.sks + ' SKS']
        .filter(Boolean).join(' · ');
}

// Cocokkan masukan dengan nama, kode, dan singkatan dari katalog prodi.
function PilihMatkul({ daftar, bolehTambah }) {
    const [teks, ketik] = useState('');
    const [baru, tambah] = useState(false);
    const kata = ringkas(teks);
    const cocok = kata ? daftar.filter(m => m.kata_kunci.includes(kata)) : [];
    const saran = kata && !cocok.length ? daftar.filter(m => m.kata_kunci.some(k => k.includes(kata))).slice(0, 5) : [];

    // Mengubah nama membatalkan pilihan tambah sebelumnya.
    function ubah(nama) {
        ketik(nama);
        tambah(false);
    }

    return <div className="grid gap-2">
        <Bidang label="Mata kuliah" name="cari_matkul" type="search" autoComplete="off" required
            placeholder="Ketik nama atau singkatan" value={teks} maxLength={150}
            onChange={e => ubah(e.target.value)} />
        {cocok.length > 1 ? <fieldset key={kata}>
            <legend className="font-medium">Pilih nama lengkap mata kuliah</legend>
            {cocok.map(m => <label key={m.id} className="flex items-center gap-3 py-2 cursor-pointer">
                <input type="radio" name="id_matkul" value={m.id} required className="size-4 shrink-0" />
                {labelMatkul(m)}
            </label>)}
        </fieldset> : cocok.length === 1 ? <>
            <input type="hidden" name="id_matkul" value={cocok[0].id} />
            <small role="status">Terpilih · {labelMatkul(cocok[0])}</small>
        </> : baru ? <>
            <input type="hidden" name="nama_matkul" value={teks.trim()} />
            <Bidang label="Singkatan lain (opsional)" name="singkatan" placeholder="Misalnya Pemweb"
                pattern="[A-Za-z0-9]{2,32}" title="Gunakan 2–32 huruf atau angka" maxLength={32} />
            <small role="status">Inisial dibuat otomatis. Isi jika ada singkatan lain.</small>
        </> : <>
            {!daftar.length && !teks && <small>Belum ada mata kuliah di prodi ini.{bolehTambah && ' Ketik nama lengkapnya.'}</small>}
            {saran.map(m => <button key={m.id} type="button" className="link text-left py-1"
                onClick={() => ubah(m.kode_matkul || m.nama_matkul)}>
                {labelMatkul(m)}
            </button>)}
            {bolehTambah && kata && (namaLengkap(teks) ? <button type="button" className="link text-left py-1" onClick={() => tambah(true)}>
                + Tambahkan “{teks.trim()}”</button> :
                <small>Untuk menambah mata kuliah, tulis nama lengkapnya.</small>)}
        </>}
    </div>;
}

// PATCH hanya mengirim metadata. Pengunggahan baru menyertakan satu berkas.
function FormArsip({ daftar, arsip = {}, bolehTambah }) {
    const { state } = useLocation();
    const pergi = useNavigate();
    const { sibuk, jalankan, kesalahan } = useAksi();

    // Kirim hanya pilihan akhir ke API, tanpa teks pencarian.
    function kirim(e) {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        data.delete('cari_matkul');
        if (!data.has('ada_kunci_resmi')) data.set('ada_kunci_resmi', 'false');
        jalankan(async () => {
            if (!data.has('id_matkul') && !data.has('nama_matkul')) {
                throw new Error(bolehTambah ? 'Pilih mata kuliah yang tersedia atau klik Tambahkan di bawah namanya.'
                    : 'Pilih mata kuliah yang tersedia.');
            }
            let id = arsip.id;
            if (id) {
                // Jangan timpa kolom yang mungkin telah disunting di tab lain.
                const perubahan = {};
                for (const [nama, nilai] of data) {
                    const awal = nama === 'ada_kunci_resmi' ? Boolean(arsip[nama]) : arsip[nama] ?? '';
                    if (nilai !== String(awal)) perubahan[nama] = nilai;
                }
                if (Object.keys(perubahan).length) await api('/arsip/' + id, { method: 'PATCH', data: perubahan });
            } else {
                id = (await api('/arsip', { data })).id;
            }
            pergi('/arsip/' + id, { replace: true, state: state ?? { asal: '/profil' } });
        });
    }
    return <form className="archive-form grid gap-5" onSubmit={kirim}>
        <Bidang label="Judul" name="judul" maxLength={255} required defaultValue={arsip.judul} />
        {arsip.id ? <Bidang label="Mata kuliah" name="id_matkul" required defaultValue={arsip.id_matkul}>
            {daftar.map(m => <option key={m.id} value={m.id}>
                {labelMatkul(m)}
            </option>)}
        </Bidang> : <PilihMatkul daftar={daftar} bolehTambah={bolehTambah} />}
        <div className="grid gap-5 md:grid-cols-2">
            <JenisDokumen wajib nilai={arsip.jenis_dokumen} />
            <Bidang label="Tahun dokumen" name="tahun_ujian" required
                placeholder={String(new Date().getFullYear())} inputMode="numeric" pattern="[1-9][0-9]{3}" maxLength={4}
                defaultValue={arsip.tahun_ujian ?? ''} />
        </div>
        {!arsip.id && <Berkas label="Berkas arsip" />}
        <details open={Boolean(arsip.nama_dosen || arsip.ada_kunci_resmi)}>
            <summary className="link cursor-pointer">Dosen dan kunci jawaban (opsional)</summary>
            <div className="grid gap-3 mt-3">
                <Bidang label="Dosen" name="nama_dosen" maxLength={150} defaultValue={arsip.nama_dosen ?? ''} />
                <label><input type="checkbox" value="true" name="ada_kunci_resmi"
                    defaultChecked={Boolean(arsip.ada_kunci_resmi)} /> Berkas memuat kunci jawaban dari dosen</label>
            </div>
        </details>
        {kesalahan}
        <div className="flex flex-wrap gap-5 items-center">
            <button disabled={sibuk} className="primary">
                {arsip.id ? <Save size={18} /> : <Upload size={18} />}
                {sibuk ? 'Menyimpan…' : arsip.id ? 'Simpan perubahan' : 'Unggah arsip'}</button>
            {!sibuk && <Link className="link" state={state} to={arsip.id ? '/arsip/' + arsip.id : '/profil'}>Batal</Link>}
        </div>
    </form>;
}
