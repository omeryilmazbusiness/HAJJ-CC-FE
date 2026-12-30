/** What the screens and the control panel tell each other. */
import type { Kind } from './data';

const ASK = 'hajj:control', CHANGED = 'hajj:records';
let wanted: Kind | undefined;

/** Opens the panel with an empty form. */
export function askForNew(kind: Kind) { wanted = kind; window.dispatchEvent(new Event(ASK)); }
/** The form that a screen has asked for, once. */
export function takeAsked() { const kind = wanted; wanted = undefined; return kind; }
export function onAsked(f: () => void) { window.addEventListener(ASK, f); return () => window.removeEventListener(ASK, f); }

/** A record was made, changed or removed. */
export const tellChanged = () => { window.dispatchEvent(new Event(CHANGED)); };
export function onChanged(f: () => void) { window.addEventListener(CHANGED, f); return () => window.removeEventListener(CHANGED, f); }
