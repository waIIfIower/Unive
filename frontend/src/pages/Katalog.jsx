import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { ArrowLeft, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { DaftarArsip, Bidang, JenisDokumen, Pesan, Pintasan } from '../Shared';
import { Data } from '../Data';
import { Belajar } from './Belajar';
import { Kelola } from './Kontribusi';

// Tautan kembali menyimpan URL asal lengkap, termasuk pencarian di direktori.
function Kembali({ tujuan }) {
    const { state } = useLocation();
    return <Link className="link shortcut" to={state?.asal || tujuan}>
        <ArrowLeft size={17} />Kembali
    </Link>;
}

// Beri konteks kampus pada setiap hasil lintas prodi.
function identitas(p) {
    return [p.jenjang, p.nama_prodi, p.kampus].filter(Boolean).join(' · ');
}

// Gunakan GET melalui router agar muat ulang dan riwayat browser memulihkan filter.
function formulir(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [nama, nilai] of new FormData(event.currentTarget)) {
        if (nilai.trim()) params.set(nama, nilai.trim());
    }
    return params;
}

// Pencarian beranda menjangkau seluruh katalog UPI.
export function Beranda({ profil }) {
    const pergi = useNavigate();
    return <>
        <section className="welcome">
            <div>
                <h1>Halo, {profil.nama_lengkap.trim().split(' ')[0]}!</h1>
                <Pintasan to={'/jelajahi?id_prodi=' + profil.id_prodi}>{profil.nama_prodi}</Pintasan>
            </div>
            <form role="search" onSubmit={e => pergi('/arsip?' + formulir(e))}>
                <Pencarian />
                <button className="primary">Cari</button>
            </form>
        </section>
        <Ringkasan id={profil.id_prodi} beranda />
    </>;
}

// Direktori bisa ditelusuri berdasarkan unit, nama, jenjang, dan lokasi.
export function Jelajahi() {
    return <Data url="/direktori">{semua => <Direktori semua={semua} />}</Data>;
}

// Tampilkan detail satu prodi atau daftar yang sesuai dengan filter URL.
function Direktori({ semua }) {
    const [params, atur] = useSearchParams();
    const lokasi = useLocation();
    const id = params.get('id_prodi');
    const kata = params.get('prodi') || '';
    const unit = params.get('unit') || '';

    // Perbarui satu filter tanpa membuang filter lainnya.
    function ubah(nama, nilai) {
        const baru = new URLSearchParams(params);
        if (nilai) baru.set(nama, nilai);
        else baru.delete(nama);
        atur(baru, { replace: true });
    }

    if (id) {
        const pilihan = semua.find(p => String(p.id) === id);
        return <>
            <Kembali tujuan="/jelajahi" />
            {pilihan ? <DetailProdi prodi={pilihan} /> : <Pesan>Program studi tidak ditemukan.</Pesan>}
        </>;
    }

    const pencarian = kata.trim().toLowerCase();
    const unitList = [...new Set(semua.map(p => p.nama_fakultas))].sort();
    const hasil = semua.filter(p => (!unit || p.nama_fakultas === unit)
        && identitas(p).toLowerCase().includes(pencarian));
    return <>
        <h1>Jelajahi program studi</h1>
        <div className="grid gap-4 md:grid-cols-2">
            <Bidang label="Cari prodi" name="prodi" icon={Search} value={kata}
                type="search" placeholder="Nama, jenjang, atau kampus" onChange={e => ubah('prodi', e.target.value)} />
            <Bidang label="Fakultas atau unit" name="unit" value={unit} onChange={e => ubah('unit', e.target.value)}>
                <option value="">Semua unit</option>
                {unitList.map(u => <option key={u}>{u}</option>)}
            </Bidang>
        </div>
        <div className="section-head">
            <strong role="status">{hasil.length} program studi</strong>
            {(unit || kata) && <button className="link" onClick={() => atur({})}>Hapus filter</button>}
        </div>
        {!hasil.length ? <Pesan>Tidak ada program studi yang cocok.</Pesan> : <div className="directory">
            {hasil.map(p => <Link className="row" key={p.id} to={'/jelajahi?id_prodi=' + p.id}
                state={{ asal: lokasi.pathname + lokasi.search }}>
                <span className="degree">{p.jenjang === 'PROFESI' ? 'Profesi' : p.jenjang}</span>
                <div><strong>{p.nama_prodi}</strong><small>{p.nama_fakultas} · {p.kampus}</small></div>
                <ChevronRight size={18} />
            </Link>)}
        </div>}
    </>;
}

// Mata kuliah dan arsip terbaru memakai ID program studi yang sama.
function DetailProdi({ prodi }) {
    const { id } = prodi;
    return <>
        <h1>{prodi.nama_prodi}</h1>
        <p>{prodi.jenjang} · {prodi.kampus} · {prodi.nama_fakultas}</p>
        <Ringkasan id={id} />
    </>;
}

// Beranda memuat arsip seluruh kampus, halaman prodi hanya memuat arsipnya sendiri.
function Ringkasan({ id, beranda }) {
    return <div className="catalog-columns">
        <section className="catalog-section">
            <div className="section-head">
                <h2>{beranda ? 'Mata kuliah saya' : 'Mata kuliah'}</h2>
                {beranda && <Pintasan to="/jelajahi">Semua prodi</Pintasan>}
            </div>
            <Data url={'/mata-kuliah?id_prodi=' + id}>{daftar => daftar.length
                ? <DaftarKuliah key={id} daftar={daftar} />
                : <Pesan>Belum ada mata kuliah untuk program studi ini.</Pesan>}</Data>
        </section>
        <section className="catalog-section">
            <div className="section-head">
                <h2>{beranda ? 'Arsip terbaru di UPI' : 'Arsip terbaru prodi'}</h2>
                {beranda && <Pintasan to="/arsip">Semua arsip</Pintasan>}
            </div>
            <Daftar query={beranda ? 'terbaru=1' : 'terbaru=1&id_prodi=' + id} />
        </section>
    </div>;
}

// Kelompokkan mata kuliah per semester dengan pemilih semester agar daftar panjang tetap ringkas.
function DaftarKuliah({ daftar }) {
    const lokasi = useLocation();
    const kelompok = Object.groupBy(daftar, mk => mk.semester);
    // Kunci angka sudah berurutan. Pindahkan semester 0 ke akhir.
    const daftarSemester = Object.keys(kelompok).filter(s => s !== '0');
    if (kelompok[0]) daftarSemester.push('0');
    const [pilih, aturPilih] = useState(daftar.length > 15 ? daftarSemester[0] : 'semua');
    const aktif = pilih === 'semua' ? daftarSemester : [pilih];

    return <>
        {daftarSemester.length > 1 && <div className="tabs mb-2 flex-wrap" role="group" aria-label="Pilih semester">
            {daftarSemester.map(s => <button key={s} type="button" aria-pressed={pilih === s}
                onClick={() => aturPilih(s)}>
                {s === '0' ? 'Lainnya' : 'Sem ' + s}
            </button>)}
            <button type="button" aria-pressed={pilih === 'semua'} onClick={() => aturPilih('semua')}>
                Semua ({daftar.length})
            </button>
        </div>}
        {aktif.map(semester => <section className="term" key={semester}>
            <h3>{semester === '0' ? 'Semester belum ditentukan' : 'Semester ' + semester}</h3>
            <div>
                {kelompok[semester].map(m =>
                    <Link className="row" key={m.id} to={'/mata-kuliah/' + m.id}
                        state={{ asal: lokasi.pathname + lokasi.search }}>
                        <div><strong>{m.nama_matkul}</strong><small>{[m.kode_matkul, m.sks && m.sks + ' SKS'].filter(Boolean).join(' · ')}</small></div>
                        <ChevronRight size={18} />
                    </Link>)}
            </div>
        </section>)}
    </>;
}

// Pencarian teks dipakai di beranda dan halaman hasil.
function Pencarian({ nilai = '' }) {
    return <Bidang label="Cari arsip" name="q" type="search" icon={Search} maxLength={255}
        placeholder="Judul atau mata kuliah" defaultValue={nilai} />;
}

// Gunakan nilai URL yang sudah diterapkan sebagai nilai awal setiap kali berpindah riwayat.
function Hasil({ id }) {
    const [params, atur] = useSearchParams();
    const lokasi = useLocation();
    const query = new URLSearchParams(params);
    if (id) query.set('id_matkul', id);
    return <>
        <form className="filters grid gap-4" key={lokasi.key}
            onSubmit={e => atur(formulir(e), { state: lokasi.state })}>
            <div className="grid gap-4 md:grid-cols-2">
                <Pencarian nilai={params.get('q') || ''} />
                <div className="grid grid-cols-2 gap-3">
                    <JenisDokumen nilai={params.get('jenis_dokumen') || ''} />
                    <Bidang label="Tahun" name="tahun_ujian" inputMode="numeric" pattern="[1-9][0-9]{3}"
                        maxLength={4} placeholder="Semua tahun" defaultValue={params.get('tahun_ujian') || ''} />
                </div>
            </div>
            <details open={params.has('nama_dosen') || params.has('tahun_ajaran')}>
                <summary className="link cursor-pointer">Filter tambahan</summary>
                <div className="grid gap-4 mt-3 sm:grid-cols-2">
                    <Bidang label="Dosen" name="nama_dosen" maxLength={150} placeholder="Semua dosen"
                        defaultValue={params.get('nama_dosen') || ''} />
                    <Bidang label="Tahun ajaran" name="tahun_ajaran" maxLength={9} placeholder="2024/2025"
                        defaultValue={params.get('tahun_ajaran') || ''} />
                </div>
            </details>
            <div className="flex gap-5 items-center flex-wrap">
                <button className="primary">Terapkan</button>
                <button type="button" className="link" onClick={() => atur({}, { state: lokasi.state })}>Hapus filter</button>
            </div>
        </form>
        <Daftar query={query.toString()} disaring={Boolean(params.size)} />
    </>;
}

// Tampilkan juga mata kuliah tanpa arsip agar pengguna bisa memulai pencarian.
export function MataKuliah() {
    const { id } = useParams();
    if (!id) return <><h1>Semua arsip</h1><Hasil /></>;
    return <Data url={'/mata-kuliah?id_matkul=' + encodeURIComponent(id)}>{([m]) => <>
        <Kembali tujuan={m ? '/jelajahi?id_prodi=' + m.id_prodi : '/jelajahi'} />
        {m ? <>
            <h1>{m.nama_matkul}</h1>
            <p>{[identitas(m), m.kode_matkul, m.semester && 'Semester ' + m.semester, m.sks && m.sks + ' SKS']
                .filter(Boolean).join(' · ')}</p>
            <Hasil id={m.id} />
        </> : <Pesan>Mata kuliah tidak ditemukan.</Pesan>}
    </>}</Data>;
}

// Simpan asal di riwayat detail agar tombol kembali memulihkan semua parameter.
function Daftar({ query, disaring }) {
    return <Data url={'/arsip?' + query}>{hasil => hasil.length ? <>
        {disaring !== undefined && <div className="section-head">
            <h2>{hasil.length} arsip</h2><span>Terbaru dahulu</span>
        </div>}
        <DaftarArsip daftar={hasil} />
    </> : <Pesan>{disaring ? 'Tidak ada arsip yang cocok. Coba hapus filter.' : 'Belum ada arsip.'}</Pesan>}</Data>;
}

// Tempatkan dokumen dan diskusi di atas rincian metadata.
export function Dokumen({ profil }) {
    const { id } = useParams();
    return <>
        <Kembali tujuan="/arsip" />
        <Data url={'/arsip/' + encodeURIComponent(id)}>{a => <>
            <div className="document-title">
                <h1>{a.judul}</h1>
                <Link className="link" to={'/mata-kuliah/' + a.id_matkul}>{a.nama_matkul} · {identitas(a)}</Link>
            </div>
            <Belajar key={a.id} arsip={a} profil={profil} />
            <details className="metadata">
                <summary className="link">Detail arsip<ChevronDown size={16} /></summary>
                <dl className="grid gap-x-5 sm:grid-cols-2 mt-4">
                    {Object.entries({
                        'Periode': [a.tahun_ajaran, a.periode_semester].filter(Boolean).join(' · ') || 'Belum ditentukan',
                        'Dosen': a.nama_dosen,
                        'Kunci jawaban': a.ada_kunci_resmi ? 'Ada kunci resmi' : 'Tidak ditandai',
                    }).map(([label, nilai]) => <div key={label}><dt>{label}</dt><dd>{nilai ?? '—'}</dd></div>)}
                </dl>
            </details>
            <Kelola arsip={a} profil={profil} />
        </>}</Data>
    </>;
}
