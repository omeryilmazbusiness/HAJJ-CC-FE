import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
};

// Production security headers (CSP, HSTS, frame-ancestors, ...) are sent by
// Caddy; see Caddyfile. Vite only sets them for its dev server below.

export default defineConfig({
  plugins: [react()],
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
    },
  },
  preview: {
    headers: securityHeaders,
  },
});
