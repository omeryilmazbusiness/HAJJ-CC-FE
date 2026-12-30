/** What only Dashboard 1 reads: how far the work is, the places it is counted for, and the announcements. Issues and contractors come from their own screens. */
import { useSyncExternalStore } from 'react';
import { read } from '../api/client';
import { readPlaces, type Places } from '../api/world';
import { onChanged } from '../shell/control/ask';

const progress = () => read('/api/v1/tasks/progress');
export type Progress = Awaited<ReturnType<typeof progress>>;
const rated = () => read('/api/v1/satisfaction');
export type Rated = Awaited<ReturnType<typeof rated>>;
export interface Base { state: 'loading' | 'ready' | 'failed'; places: Places; progress: Progress; /** The published announcements, the newest first. */ news: readonly string[]; /** What the pilgrims say. */ rated: Rated }
const EMPTY: Base = { state: 'loading', places: { sectors: [], regions: [], camps: [], tents: [] }, progress: { places: [], history: [], limits: [] }, news: [], rated: { season: null, camps: [], days: [] } };

/** Announcements and ratings are an extra: without them the rest still stands. */
const news = () => read('/api/v1/announcements', { status: 'published', limit: 20 }).then(({ items }) => items.filter((a) => !a.expires_at || Date.parse(a.expires_at) > Date.now())
  .sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? '')).map((a) => a.title), () => undefined);

const EVERY = 60_000, /** Places change seldom. */ FRESH = 5 * 60_000;
let base = EMPTY, placed = 0, asking: Promise<void> | undefined, timer = 0, off = () => {};
const listeners = new Set<() => void>();
const tell = (next: Base) => { base = next; listeners.forEach((f) => f()); };
async function ask() {
  const all = Date.now() - placed > FRESH;
  try {
    const [p, places, titles, stars] = await Promise.all([progress(), all ? readPlaces() : base.places, news(), rated().catch(() => undefined)]);
    if (all) placed = Date.now();
    tell({ state: 'ready', progress: p, places, news: titles ?? base.news, rated: stars ?? base.rated });
  } catch { if (base.state !== 'ready') tell({ ...base, state: 'failed' }); }
}
export const refresh = (): Promise<void> => (asking ??= ask().finally(() => { asking = undefined; }));
/** Another account sees other places. */
export const forget = () => { base = EMPTY; placed = 0; };
const turn = () => { if (!document.hidden) void refresh(); };
function subscribe(f: () => void) {
  if (!listeners.size) { timer = window.setInterval(turn, EVERY); document.addEventListener('visibilitychange', turn); off = onChanged(() => { placed = 0; void refresh(); }); void refresh(); }
  listeners.add(f);
  return () => { listeners.delete(f); if (!listeners.size) { window.clearInterval(timer); document.removeEventListener('visibilitychange', turn); off(); } };
}
export const useBase = (): Base => useSyncExternalStore(subscribe, () => base);
