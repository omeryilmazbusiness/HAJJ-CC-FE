import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';

// The page behind a QR sticker is a document of its own: scan.html.
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
