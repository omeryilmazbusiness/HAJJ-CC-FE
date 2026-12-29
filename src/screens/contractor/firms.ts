/** The contractors as the backend knows them. The list with its numbers is read as one; the rest of a contractor when somebody looks at it. */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { read, readAll } from '../../api/client';
import { GROUP } from '../../api/contractors';
import { onChanged } from '../../shell/control/ask';

const list = () => read('/api/v1/contractors/overview');
type Api = Awaited<ReturnType<typeof list>>['items'][number];
export interface Firm extends Api { /** Index into GROUPS, or -1. */ group: number }
export interface Firms { state: 'loading' | 'ready' | 'failed'; firms: readonly Firm[] }

const EVERY = 60_000;
let all: Firms = { state: 'loading', firms: [] }, asking: Promise<void> | undefined, again = false, timer = 0, off = () => {};
const listeners = new Set<() => void>();
const tell = (next: Firms) => { all = next; listeners.forEach((f) => f()); };
async function ask() {
  try {
    const { items } = await list();
    tell({ state: 'ready', firms: items.map((c) => ({ ...c, group: (GROUP as readonly string[]).indexOf(c.profile.trade_group ?? '') })) });
  } catch { if (all.state !== 'ready') tell({ ...all, state: 'failed' }); }
}
/** When something was changed while an answer was on its way, it is asked for once more. */
export function refresh(): Promise<void> {
  if (asking) { again = true; return asking; }
  return (asking = (async () => { do { again = false; await ask(); } while (again); })().finally(() => { asking = undefined; }));
}
/** Another account sees other contractors. */
export const forget = () => { all = { state: 'loading', firms: [] }; };
const turn = () => { if (!document.hidden) void refresh(); };
function subscribe(f: () => void) {
  if (!listeners.size) { timer = window.setInterval(turn, EVERY); document.addEventListener('visibilitychange', turn); off = onChanged(() => void refresh()); void refresh(); }
  listeners.add(f);
  return () => { listeners.delete(f); if (!listeners.size) { window.clearInterval(timer); document.removeEventListener('visibilitychange', turn); off(); } };
}
export const useFirms = (): Firms => useSyncExternalStore(subscribe, () => all);

async function more(id: string) {
  const at = { id };
  const [scope, contracts, papers, camps, regions, sectors] = await Promise.all([
    read('/api/v1/contractors/{id}/scope', undefined, at), read('/api/v1/contractors/{id}/contracts', undefined, at), read('/api/v1/contractors/{id}/documents', undefined, at),
    readAll('/api/v1/camps'), readAll('/api/v1/regions'), readAll('/api/v1/sectors'),
  ]);
  const region = new Map(regions.map((r) => [r.id, r.name])), sector = new Map(sectors.map((s) => [s.id, s.name])), camp = new Map(camps.map((c) => [c.id, c]));
  return {
    contracts: contracts.items, papers: papers.items, parts: scope.parts,
    camps: scope.camps.flatMap((x) => { const c = camp.get(x.camp_id); return c ? [{ ...x, name: c.name, region: region.get(c.region_id) ?? '', sector: sector.get(c.sector_id) ?? '' }] : []; }),
  };
}
export type Details = Awaited<ReturnType<typeof more>>;

/** Links to papers work for a short time only, so they are read again now and then. */
export function useDetails(id: string | undefined): { of?: string; data?: Details; failed?: boolean; retry: () => void } {
  const [got, set] = useState<{ of?: string; data?: Details; failed?: boolean }>({}), [turn, next] = useState(0);
  useEffect(() => {
    if (!id) return;
    let on = true;
    const go = () => more(id).then((data) => { if (on) set({ of: id, data }); }, () => { if (on) set((was) => (was.of === id && was.data ? was : { of: id, failed: true })); });
    void go();
    const every = window.setInterval(() => { if (!document.hidden) void go(); }, 4 * EVERY), stop = onChanged(() => void go());
    return () => { on = false; window.clearInterval(every); stop(); };
  }, [id, turn]);
  return { ...(got.of === id ? got : {}), retry: () => { set({}); next((n) => n + 1); } };
}
