/** The page behind a QR sticker, /q/{token} (on a tent then /q/{token}/{kind}): a document of its own (scan.html), so that a phone on a weak network loads nothing of the dashboard and waits for no font. */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { ScanPage } from './ScanPage';

const [, token = '', kind] = /^\/q\/([^/]*)(?:\/([^/]+))?/.exec(window.location.pathname) ?? [];
createRoot(document.getElementById('root')!).render(<StrictMode><ScanPage token={token} kind={kind} /></StrictMode>);

// Until they are here, the page is written in the letters of the phone.
const fonts = document.createElement('link');
fonts.rel = 'stylesheet';
fonts.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Inter:wght@300;400;500;600;700&display=swap';
document.head.append(fonts);
