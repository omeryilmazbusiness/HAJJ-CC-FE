/** The logos of the contractors by their names, which are unique. Any screen can show one without reading the contractors itself. */
import { useEffect, useSyncExternalStore } from 'react';
import { onChanged } from '../shell/control/ask';
import { readAll } from './client';

/** The addresses work for 15 minutes. */
const FRESH = 10 * 60_000, PAUSE = 60_000;
let urls: ReadonlyMap<string, string> = new Map(), readAt = 0, triedAt = 0, asking = false, again = false;
const shown = new Set<() => void>();

async function ask() {
  if (asking) { again = true; return; }
  asking = true;
  do {
    again = false; triedAt = Date.now();
    try { urls = new Map((await readAll('/api/v1/contractors')).flatMap((c) => (c.logo_url ? [[c.name, c.logo_url] as const] : []))); readAt = Date.now(); shown.forEach((f) => f()); } catch { /* the marks and letters stay */ }
  } while (again);
  asking = false;
}
onChanged(() => { readAt = 0; if (shown.size) void ask(); });
const listen = (f: () => void) => { shown.add(f); return () => { shown.delete(f); }; };
/** An address that no longer works. When the storage does not answer, the next one will not help either. */
export const renewLogos = () => { if (Date.now() - triedAt > PAUSE) void ask(); };

export function useLogo(name: string): string | undefined {
  useEffect(() => { if (Date.now() - readAt > FRESH && !asking) void ask(); }, []);
  return useSyncExternalStore(listen, () => urls.get(name));
}
