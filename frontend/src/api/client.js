// Semua data pengguna berasal dari Express. Cookie sesi dikelola oleh browser.
export async function api(path, { data, signal, method } = {}) {
    // FormData menyertakan batas multipart otomatis dan mendapat waktu unggah lebih lama.
    const unggahan = data instanceof FormData;
    const json = data && !unggahan;
    const batas = AbortSignal.timeout(unggahan ? 120000 : 25000);
    let response;
    try {
        response = await fetch('/api' + path, {
            method: method ?? (data ? 'POST' : 'GET'),
            credentials: 'same-origin',
            headers: json ? { 'Content-Type': 'application/json' } : {},
            body: json ? JSON.stringify(data) : data || undefined,
            signal: signal ? AbortSignal.any([signal, batas]) : batas,
        });
    } catch (error) {
        if (signal?.aborted) throw error;
        if (batas.aborted) throw new Error('Waktu permintaan habis. Periksa koneksi lalu coba lagi.');
        throw new Error('Server belum dapat dihubungi. Periksa koneksi lalu coba lagi.');
    }
    if (response.status === 204) return null;
    const body = await response.json().catch(() => null);
    signal?.throwIfAborted();
    if (!response.ok || body === null) {
        // Kesalahan kata sandi dan OTP ditangani di formulir masing-masing.
        if (response.status === 401 && !path.startsWith('/auth/')) {
            window.dispatchEvent(new Event('unive:keluar'));
        }
        const error = new Error(body?.pesan || 'Layanan sedang tidak tersedia. Coba lagi.');
        error.status = response.status;
        throw error;
    }
    return body;
}
