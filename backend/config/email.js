import nodemailer from 'nodemailer';

const subject = 'Kode verifikasi Unive';

// Gunakan isi yang sama untuk semua jalur pengiriman.
function pesanOtp(kode) {
    return 'Kode verifikasi Unive Anda adalah ' + kode +
        '. Berlaku selama 5 menit. Jangan bagikan kode ini kepada siapa pun.';
}

// Batasi waktu tunggu dan baca respons agar koneksi HTTPS bisa dipakai lagi.
async function kirimJson(url, isi, batas, headers = {}) {
    const respons = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(isi),
        signal: AbortSignal.timeout(batas),
    });
    const hasil = await respons.json().catch(() => null);
    if (!respons.ok) throw new Error('Pengiriman OTP gagal.');
    return hasil;
}

// Pilih satu pengirim saat server dimulai. Jangan kirim ulang jika penyedia gagal.
export function pengirimEmail(env) {
    const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = env;
    const webhook = URL.parse(env.EMAIL_WEBHOOK_URL);
    if (webhook?.protocol === 'https:' && env.EMAIL_WEBHOOK_SECRET) {
        return async (email, kode) => {
            const hasil = await kirimJson(webhook.href, {
                token: env.EMAIL_WEBHOOK_SECRET, to: email, subject, text: pesanOtp(kode),
            }, 15000);
            // Google Apps Script juga dapat mengembalikan halaman login dengan status 200.
            if (hasil?.ok !== true) throw new Error('Pengiriman OTP gagal.');
        };
    }
    if (env.BREVO_API_KEY && SMTP_FROM) {
        return (email, kode) => kirimJson('https://api.brevo.com/v3/smtp/email', {
            sender: { name: 'Unive', email: SMTP_FROM },
            to: [{ email }], subject, textContent: pesanOtp(kode),
        }, 10000, { 'api-key': env.BREVO_API_KEY });
    }

    // Port 465 memakai TLS langsung. Port 587 mengharuskan peningkatan STARTTLS.
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) return null;
    const port = Number(env.SMTP_PORT || 587);
    const smtp = nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: port === 465,
        requireTLS: true,
        auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
    });
    return (email, kode) => smtp.sendMail({ from: SMTP_FROM, to: email, subject, text: pesanOtp(kode) });
}
