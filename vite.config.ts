import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// GitHub Pages cannot send security headers, so the page carries the policy itself (start.mjs sends the same one).
const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'";

export default defineConfig({
  base: './', // the site lives at /plate/ on GitHub Pages and at / on the MacBook
  plugins: [
    react(),
    {
      name: 'plate-csp',
      apply: 'build',
      transformIndexHtml: () => [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
      ],
    },
  ],
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  worker: { format: 'es' },
});
