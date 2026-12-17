import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// Siapkan pemrosesan Tailwind untuk komponen React pada tahap antarmuka.
export default defineConfig({
    plugins: [tailwindcss()],
});
