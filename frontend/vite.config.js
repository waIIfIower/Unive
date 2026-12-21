import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// Seluruh UI berjalan di browser. Lepas penanda React Server Components sebelum bundling.
const buildBrowser = {
    name: 'unive-browser',
    apply: 'build',
    transform: {
        filter: { id: /\/node_modules\/(react-router|lucide-react)\//, code: '"use client";' },
        handler(kode) {
            return kode.replace(/^"use client";$/m, '');
        },
    },
};

export default defineConfig({
    plugins: [tailwindcss(), buildBrowser],
    // Proxy satu origin agar cookie HttpOnly diteruskan ke Express selama pengembangan.
    server: {
        fs: { allow: ['.', '../shared'] },
        host: '127.0.0.1',
        proxy: { '/api': 'http://127.0.0.1:3000' },
    },
});
