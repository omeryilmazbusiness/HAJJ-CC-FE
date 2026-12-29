import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

/** A scanned QR sticker opens /q/{token} (on a tent then /q/{token}/{kind}): a small page of its own, without a sign-in and without loading the dashboard. */
const scanned = /^\/q\/([^/]*)(?:\/([^/]+))?/.exec(window.location.pathname);

const page = scanned
  ? import('./scan/ScanPage').then(({ ScanPage }) => <ScanPage token={scanned[1]} kind={scanned[2]} />)
  : import('./App').then(({ App }) => <App />);

void page.then((element) => createRoot(document.getElementById('root')!).render(<StrictMode>{element}</StrictMode>));
