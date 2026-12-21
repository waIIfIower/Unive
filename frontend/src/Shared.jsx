import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronRight, ChevronDown, CircleAlert, FileImage, FileText, Info, LoaderCircle } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { jenisDokumen } from '../../shared/dokumen.js';
import lambang from './unive.svg';

// Lambang yang sama dipakai pada tab peramban dan di sebelah nama aplikasi.
export function Logo() {
    return <span className="brand"><img src={lambang} width="40" height="40" alt="" />Unive</span>;
}

// Gunakan satu penanda arah untuk pintasan antarhalaman.
export function Pintasan({ children, ...props }) {
    return <Link className="link shortcut" {...props}>{children}<ArrowRight size={17} /></Link>;
}

// Formulir unggah dan filter memakai pilihan jenis yang sama.
export function JenisDokumen({ nilai = '', wajib = false }) {
    return <Bidang label={wajib ? 'Jenis dokumen' : 'Jenis'} name="jenis_dokumen" required={wajib} defaultValue={nilai}>
        <option value="">{wajib ? 'Pilih jenis' : 'Semua jenis'}</option>
        {Object.entries(jenisDokumen).map(([kode, nama]) => <option key={kode} value={kode}>{nama}</option>)}
    </Bidang>;
}

// Bedakan dokumen dan gambar tanpa mengandalkan warna atau nama berkas.
export function IkonBerkas({ format, size = 20 }) {
    const Ikon = ['JPEG', 'PNG'].includes(format) ? FileImage : FileText;
    return <Ikon size={size} aria-hidden="true" />;
}

// Cukup tampilkan rincian yang belum tertulis dalam judul pengunggah.
export function JudulArsip({ arsip: a, tambahan = [] }) {
    const judul = ' ' + a.judul.toLowerCase() + ' ';
    const detail = [jenisDokumen[a.jenis_dokumen], a.tahun_ujian || a.tahun_ajaran, a.nama_matkul]
        .filter(teks => teks && !judul.includes(' ' + String(teks).toLowerCase() + ' '));
    const keterangan = [...detail, ...tambahan].filter(Boolean).join(' · ');
    return <div>
        <strong>{a.judul}</strong>
        {keterangan && <small>{keterangan}</small>}
    </div>;
}

// Pertahankan filter asal ketika membuka detail. Profil cukup menampilkan informasi arsip.
export function DaftarArsip({ daftar, ringkas = false }) {
    const { pathname, search } = useLocation();
    return <div>{daftar.map(a => {
        const prodi = ringkas ? [] : [a.jenjang, a.nama_prodi, a.kampus];
        return <Link className="row" key={a.id} to={'/arsip/' + a.id} state={{ asal: pathname + search }}>
            <span className="file-type"><IkonBerkas format={a.format_berkas} size={23} />{a.format_berkas}</span>
            <JudulArsip arsip={a} tambahan={[...prodi, a.jumlah_dukungan + ' dukungan']} />
            <ChevronRight size={18} />
        </Link>;
    })}</div>;
}

// Pesan yang diumumkan pembaca layar dan tombol pemulihan opsional.
export function Pesan({ error, retry, children }) {
    return <div role={error ? 'alert' : 'status'} className={error ? 'notice error' : 'notice'}>
        {error ? <CircleAlert size={20} /> : <Info size={20} />}
        <div>{children}</div>
        {retry && <button type="button" className="link" onClick={retry}>Coba lagi</button>}
    </div>;
}

// Status pemuatan tetap terbaca saat animasi dinonaktifkan.
export function Memuat() {
    return <div role="status" className="flex items-center justify-center gap-2 p-6">
        <LoaderCircle size={19} className="motion-safe:animate-spin" /> Memuat…
    </div>;
}

// Menu pilihan tetap asli agar navigasi papan ketik dan pemilih ponsel tetap berfungsi.
// Tampilkan teks pilihan di lapisan yang dapat membungkus nama fakultas yang panjang.
function Pilihan({ children, onChange, ...props }) {
    const menu = useRef(null);
    const [teks, tampilkan] = useState('');

    // Cocokkan kembali setelah pilihan bertingkat dimuat atau filter dipulihkan dari URL.
    useLayoutEffect(() => {
        tampilkan(menu.current.selectedOptions[0]?.label ?? '');
    }, [children, props.value, props.defaultValue]);

    function pilih(event) {
        tampilkan(event.currentTarget.selectedOptions[0]?.label ?? '');
        onChange?.(event);
    }

    return <div className="control choice">
        <select ref={menu} {...props} onChange={pilih}>{children}</select>
        <span aria-hidden="true">{teks}</span>
        <ChevronDown size={17} />
    </div>;
}

// Satu pola label dan kontrol untuk masukan teks dan pilihan bertingkat.
export function Bidang({ label, name, icon: Icon, children, action, ...props }) {
    return <div className="field">
        <label htmlFor={name}>{label}</label>
        {children ? <Pilihan id={name} name={name} {...props}>{children}</Pilihan> :
            <div className="control">
                {Icon && <Icon size={19} aria-hidden="true" />}
                <input id={name} name={name} {...props} />
                {action}
            </div>}
    </div>;
}
