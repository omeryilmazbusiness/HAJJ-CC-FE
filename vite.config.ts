import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
};

// Production security headers (CSP, HSTS, frame-ancestors, ...) are sent by
// Caddy; see Caddyfile. Vite only sets them for its dev server below.

/** The page behind a QR sticker is scan.html, as in the Caddyfile. */
const toScan: Connect.NextHandleFunction = (q, _, next) => { if (q.url?.startsWith('/q/') && q.headers.accept?.includes('text/html')) q.url = '/scan.html'; next(); };
/** The one script inside a page: without its hash in the Caddyfile the browser would refuse it, and nobody would notice but the clock. */
function allowed(html: string) {
  for (const [, script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    const hash = `'sha256-${createHash('sha256').update(script).digest('base64')}'`;
    if (!readFileSync(new URL('Caddyfile', import.meta.url), 'utf8').includes(hash)) throw new Error(`Put ${hash} into script-src of the Caddyfile.`);
  }
  return html;
}
const scanPage: Plugin = { name: 'scan-page', transformIndexHtml: { order: 'post', handler: allowed }, configureServer: (s) => { s.middlewares.use(toScan); }, configurePreviewServer: (s) => { s.middlewares.use(toScan); } };

export default defineConfig({
  plugins: [react(), scanPage],
  build: { rollupOptions: { input: ['index.html', 'scan.html'] } },
  define: { __BUILT__: JSON.stringify(new Date().toISOString()) },
  server: {
    port: 5173,
    host: true,
    headers: securityHeaders,
    proxy: {
      '/api': {
        target: 'http://localhost:8090',
        changeOrigin: true,
        secure: false,
      },
      // The page behind a sticker and what it asks the backend have the same path.
      '/q/': {
        target: 'http://localhost:8090',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  preview: {
    headers: securityHeaders,
  },
});
