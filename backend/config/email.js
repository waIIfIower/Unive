import nodemailer from 'nodemailer';

// Port 465 memakai TLS langsung. Port 587 mengharuskan peningkatan STARTTLS.
export function pengirimEmail(env) {
    const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = env;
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

    // Kirim hanya ke alamat yang sudah divalidasi oleh layanan autentikasi.
    return async function kirimOtp(email, kode) {
        await smtp.sendMail({
            from: SMTP_FROM,
            to: email,
            subject: 'Kode verifikasi Unive',
            text: 'Kode verifikasi Unive Anda adalah ' + kode +
                '. Berlaku selama 5 menit. Jangan bagikan kode ini kepada siapa pun.',
        });
    };
}
