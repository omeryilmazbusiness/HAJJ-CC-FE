/**
 * The welcome begins on its own after the sign-in, when the press of the button is long over, and browsers then hold its music back.
 * So the player is opened with that press, and the track is already on its way while the account is checked.
 */
import film from './film.m4a';

export interface Player { film: HTMLAudioElement; ctx: AudioContext }
let ready: Player | null = null;
const open = (): Player => { const a = new Audio(film); a.preload = 'auto'; return { film: a, ctx: new AudioContext() }; };

/** To be called while the browser still handles a press or a key. */
export function prime() {
  try {
    ready ??= open(); void ready.ctx.resume().catch(() => undefined);
    // Started and stopped at once: nothing is heard, but from now on the track may start by itself.
    if (ready.film.paused) { ready.film.play().catch(() => undefined); ready.film.pause(); }
  } catch { /* a browser without sound */ }
}
/** The opened player, or a new one if there was no press. */
export function take(): Player { const p = ready ?? open(); ready = null; return p; }
