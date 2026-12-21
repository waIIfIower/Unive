import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Eye, EyeOff } from 'lucide-react';
import { useData, useAksi } from '../Data';
import { api } from '../api/client';
import { Bidang, Logo, Pesan } from '../Shared';

// Hanya direktori untuk registrasi yang diambil pada tahap ini.
function Identitas() {
    const [unit, setUnit] = useState('');
    const fakultas = useData('/fakultas');
    const prodi = useData(unit && '/prodi?id_fakultas=' + unit);
    const gagal = fakultas.error ? fakultas : prodi;
    return <>
        <Bidang name="nama_lengkap" label="Nama lengkap" autoComplete="name" maxLength={150} required />
        <Bidang name="nim" label="NIM" inputMode="numeric" pattern="[0-9]{7}" maxLength={7}
            title="Masukkan tujuh digit NIM" placeholder="7 digit" required />
        <Bidang name="id_fakultas" label="Fakultas atau kampus" value={unit}
            onChange={event => setUnit(event.target.value)} required>
            <option value="">{fakultas.memuat ? 'Memuat unit…' : 'Pilih fakultas atau kampus'}</option>
            {fakultas.data?.map(item => <option key={item.id} value={item.id}>{item.nama_fakultas}</option>)}
        </Bidang>
        <Bidang key={unit} name="id_prodi" label="Program studi" disabled={!unit} required>
            <option value="">{prodi.memuat ? 'Memuat prodi…' : 'Pilih program studi'}</option>
            {prodi.data?.map(item => <option key={item.id} value={item.id}>
                {item.jenjang} · {item.nama_prodi}
            </option>)}
        </Bidang>
        {gagal.error && <Pesan error retry={gagal.retry}>{gagal.error}</Pesan>}
    </>;
}

// Hitung waktu sebenarnya meski peramban menunda timer saat pengguna membuka email.
function KirimUlang({ jeda, sibuk, ulang }) {
    const [sisa, setSisa] = useState(jeda);
    useEffect(() => {
        const batas = Date.now() + jeda * 1000;
        const timer = setInterval(() => {
            const detik = Math.max(0, Math.ceil((batas - Date.now()) / 1000));
            setSisa(detik);
            if (!detik) clearInterval(timer);
        }, 1000);
        return () => clearInterval(timer);
    }, [jeda]);

    return <button className="link" type="button" disabled={sibuk || sisa > 0} onClick={ulang}>
        Kirim ulang {sisa > 0 && '(' + sisa + ' detik)'}
    </button>;
}

// Registrasi dan login mengikuti respons server, tanpa sakelar autentikasi di browser.
export default function Akun({ daftar, masuk, kedaluwarsa }) {
    const { state } = useLocation();
    const pergi = useNavigate();
    const [lihat, setLihat] = useState(false);
    const { sibuk, jalankan, kesalahan, hapusPesan } = useAksi();
    const [otp, setOtp] = useState(null);
    const judul = daftar ? 'Buat akun Unive' : 'Masuk ke Unive';
    // Domain simulasi hanya tersedia pada server presentasi lokal.
    const presentasi = Boolean(document.querySelector('meta[name="unive-presentasi"]'));
    const keterangan = presentasi ? 'Demo tanpa OTP untuk akun @unive.test.'
        : daftar ? 'Daftar dengan email mahasiswa UPI.' : 'Gunakan email mahasiswa UPI.';

    // Registrasi, login, dan kirim ulang mengganti tantangan hanya setelah berhasil.
    function ajukan(url, data) {
        const { email_kampus, kata_sandi } = data;
        jalankan(async () => {
            const hasil = await api(url, { data });
            if (hasil.tantangan) setOtp({ ...hasil, kredensial: { email_kampus, kata_sandi } });
            else await masuk();
        });
    }

    // Kirim hanya ID, tantangan terbaru, dan kode saat memeriksa OTP.
    function kirim(event) {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        if (!otp) return ajukan(daftar ? '/auth/registrasi' : '/auth/login', data);
        const { id_pengguna, tantangan } = otp;
        jalankan(async () => {
            await api('/auth/otp', { data: { id_pengguna, tantangan, otp: data.otp } });
            await masuk();
        });
    }

    // Akun sudah dibuat setelah pendaftaran, sehingga pengguna cukup masuk kembali.
    function kembali() {
        if (daftar) return pergi('/masuk', { replace: true, state });
        setOtp(null);
        setLihat(false);
        hapusPesan();
    }

    return <main className={'auth' + (daftar && !otp ? ' register' : '')}>
        <Logo />
        <h1>{otp ? 'Periksa email Anda' : judul}</h1>
        <p>{otp ? 'Masukkan kode yang dikirim ke ' + otp.kredensial.email_kampus : keterangan}</p>
        {kedaluwarsa && !otp && <Pesan>Sesi berakhir. Silakan masuk kembali.</Pesan>}
        <form onSubmit={kirim} onChange={hapusPesan} key={otp?.tantangan}>
            {otp ? <Bidang name="otp" label="Kode verifikasi" required autoComplete="one-time-code"
                inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="6 digit" /> : <>
                {daftar && <Identitas />}
                <Bidang name="email_kampus" label="Email kampus" type="email" maxLength={254}
                    placeholder={presentasi ? 'nama@unive.test' : undefined} autoComplete="username" required />
                <Bidang name="kata_sandi" label="Kata sandi"
                    autoComplete={daftar ? 'new-password' : 'current-password'}
                    type={lihat ? 'text' : 'password'} minLength={8} maxLength={128} required
                    placeholder={daftar ? 'Minimal 8 karakter' : ''}
                    action={<button type="button" onClick={() => setLihat(!lihat)}
                        aria-label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
                        {lihat ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>} />
            </>}
            {kesalahan}
            <button className="primary" disabled={sibuk}>
                {sibuk ? 'Memproses…' : otp ? 'Verifikasi' : daftar ? 'Daftar' : 'Masuk'}
            </button>
            {otp && <KirimUlang jeda={otp.kirim_ulang_detik} sibuk={sibuk}
                ulang={() => ajukan('/auth/kirim-ulang', otp.kredensial)} />}
        </form>
        <footer>{otp ? <button className="link" disabled={sibuk} onClick={kembali}>Kembali ke halaman masuk</button> :
            <>{daftar ? 'Sudah punya akun? ' : 'Belum punya akun? '}
                <Link className="link" state={state} to={daftar ? '/masuk' : '/daftar'}>{daftar ? 'Masuk' : 'Daftar'}</Link>
            </>}</footer>
    </main>;
}
