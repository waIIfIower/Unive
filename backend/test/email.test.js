import test from 'node:test';
import assert from 'node:assert/strict';
import { pengirimEmail } from '../config/email.js';

// Pastikan jalur webhook HTTPS memvalidasi URL, payload, dan respons JSON secara ketat.
test('Pengirim email webhook HTTPS', async t => {
    assert.equal(pengirimEmail({}), null);
    assert.equal(pengirimEmail({ EMAIL_WEBHOOK_URL: 'https://', EMAIL_WEBHOOK_SECRET: 'uji' }), null);
    assert.equal(pengirimEmail({
        EMAIL_WEBHOOK_URL: 'http://script.google.com/macros/s/uji/exec',
        EMAIL_WEBHOOK_SECRET: 'rahasia',
    }), null);

    const urlUji = 'https://script.google.com/macros/s/uji/exec';
    const kirimOtp = pengirimEmail({
        EMAIL_WEBHOOK_URL: urlUji,
        EMAIL_WEBHOOK_SECRET: 'rahasia-uji',
    });
    assert.equal(typeof kirimOtp, 'function');

    let responsUji = () => new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
    });
    t.mock.method(globalThis, 'fetch', async (url, opsi) => {
        assert.equal(url, urlUji);
        assert.equal(opsi.method, 'POST');
        const isi = JSON.parse(opsi.body);
        assert.equal(isi.token, 'rahasia-uji');
        assert.equal(isi.to, 'mhs@student.upi.edu');
        assert.equal(isi.subject, 'Kode verifikasi Unive');
        assert.match(isi.text, /\b123456\b/);
        return responsUji();
    });

    await kirimOtp('mhs@student.upi.edu', '123456');

    // Respons HTML halaman login Google dengan status 200 harus tetap dianggap gagal.
    responsUji = () => new Response('<html>Masuk Google</html>', { status: 200 });
    await assert.rejects(() => kirimOtp('mhs@student.upi.edu', '123456'), /Pengiriman OTP gagal/);

    // Respons JSON dengan ok: false harus ditolak.
    responsUji = () => new Response(JSON.stringify({ ok: false }), { status: 200 });
    await assert.rejects(() => kirimOtp('mhs@student.upi.edu', '123456'), /Pengiriman OTP gagal/);
});
