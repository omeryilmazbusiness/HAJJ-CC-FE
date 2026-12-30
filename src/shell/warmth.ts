/** How warm it is at Arafat and Mina, from the backend, which asks the weather service. One question for all headers. */
import { useSyncExternalStore } from 'react';
import { read } from '../api/client';
import type { Sector } from '../dc/types';

export interface Warmth { c: number; at: Date }
type All = Partial<Record<Sector, Warmth>>;

/** Asked again after this time; a number older than KEPT is not shown any more. In milliseconds. */
const EVERY = 600_000, KEPT = 3_600_000;
const PLACES: Record<string, Sector> = { ARAFAT: 'Arafat', MINA: 'Mina' };

let now: All = {}, asked = -Infinity, got = -Infinity, timer = 0;
const heard = new Set<() => void>();
const show = (next: All) => { now = next; heard.forEach((f) => f()); };

async function ask() {
  if (document.hidden || performance.now() - asked < EVERY) return;
  asked = performance.now();
  try {
    const { items } = await read('/api/v1/weather');
    got = performance.now();
    show(Object.fromEntries(items.map((x) => [PLACES[x.place], { c: Math.round(x.temperature_c), at: new Date(x.at) }])));
  } catch {
    // The last number stays for a while; the next try is a minute away.
    asked = performance.now() - EVERY + 60_000;
    if (performance.now() - got > KEPT) show({});
  }
}
const look = () => { void ask(); };

function listen(f: () => void) {
  heard.add(f);
  if (heard.size === 1) { timer = window.setInterval(look, 30_000); document.addEventListener('visibilitychange', look); look(); }
  return () => {
    heard.delete(f);
    if (!heard.size) { window.clearInterval(timer); document.removeEventListener('visibilitychange', look); }
  };
}
/** Empty for a place as long as its temperature is not known. */
export const useWarmth = () => useSyncExternalStore(listen, () => now);
