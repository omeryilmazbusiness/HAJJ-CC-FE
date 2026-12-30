/** The tents of the backend for the maps: read when a screen with a map opens, and again after every change. */
import { useSyncExternalStore } from 'react';
import { SECTOR_CODE, useOf } from '../../api/places';
import { Refusal, explain } from '../../api/problems';
import { readSite, type Site } from '../../api/world';
import { onChanged } from '../../shell/control/ask';
import { SECTORS, TEMPLATES, TENTS, campBy, refit, showTents, surveyed, type Kind, type Plan, type Template, type Tent } from './data';

export interface SiteState { state: 'loading' | 'ready' | 'failed'; /** Why there is nothing to show, when the backend has said it. */ why?: readonly [string, string]; /** Changes when the maps have to be drawn again. */ version: number }

/** The plan that a tent is drawn with: its own, or that of another one of the same use and, if there is one, the same size. */
function planOf(model: string, sector: number, kind: Kind, w: number, l: number): Template {
  const own = TEMPLATES[model], same = (t: Template) => t.w === w && t.l === l;
  if (own?.kind === kind && (!w || same(own))) return own;
  const alike = Object.values(TEMPLATES).filter((t) => t.kind === kind && t.id[0] === 'AM'[sector]);
  return alike.find(same) ?? (own?.kind === kind ? own : alike[0]);
}

function tentsOf({ sectors, regions, camps, tents }: Site): Tent[] {
  const at = new Map(camps.map((c) => [c.id, c])), codes = SECTORS.map((s) => SECTOR_CODE[s]), sectorAt = new Map(sectors.map((s) => [s.id, codes.indexOf(s.code)])), names = new Map(regions.map((r) => [r.id, r.name]));
  return tents.map((x) => {
    const home = at.get(x.camp_id)!, sector = sectorAt.get(home.sector_id)!, camp = campBy(home.number), kind = useOf(x), twin = surveyed(sector, camp, x.number);
    const tpl = planOf(x.model_ref, sector, kind, x.width_m, x.length_m), place = x.position ? { x: x.position[0], z: x.position[2], rot: x.rotation_y_deg * Math.PI / 180 } : twin && { x: twin.x, z: twin.z, rot: twin.rot };
    return {
      id: x.id, sector, camp, ...(place ?? { x: 0, z: 0, rot: 0 }), ...(place ? {} : { loose: true }), w: x.width_m || tpl.w, l: x.length_m || tpl.l, kind, tpl, number: x.number,
      pilgrims: kind === 'pilgrim' ? x.max_capacity : 0, eq: x.items, live: { id: x.id, campId: home.id, camp: home.name, region: names.get(home.region_id) ?? '', status: x.status },
    };
  });
}

/** What each camp of the maps is planned for, by sector. */
const plansOf = ({ sectors, camps }: Site) => SECTORS.map((s) => {
  const id = sectors.find((x) => x.code === SECTOR_CODE[s])?.id;
  return new Map(camps.flatMap((c): [number, Plan][] => (c.sector_id === id ? [[campBy(c.number), c.plan]] : [])));
});

let now: SiteState = { state: 'loading', version: 0 }, held: Tent[] | undefined, plans: Map<number, Plan>[] = [], said = '', turn = 0, asking: Promise<void> | undefined, off = () => {};
const listeners = new Set<() => void>();
const tell = (state: SiteState['state'], version = now.version) => { now = { state, version }; listeners.forEach((f) => f()); };
const show = (list: Tent[]) => { held = list; showTents(list, plans); tell('ready', now.version + 1); };

async function ask(): Promise<void> {
  try {
    let mine: number, site: Site;
    do { mine = turn; site = await readSite(); } while (mine !== turn);
    const answer = JSON.stringify(site);
    if (answer === said && held) return;
    said = answer;
    // The opening film may have started meanwhile: then the maps change when a screen asks for them.
    plans = plansOf(site);
    if (listeners.size) show(tentsOf(site)); else held = tentsOf(site);
  } catch (e) {
    // No open season: what is on the maps is no longer worked on.
    const none = e instanceof Refusal; if (none) { held = undefined; said = ''; }
    if (!held) { now = { state: 'failed', version: now.version, ...(none && { why: explain(e) }) }; listeners.forEach((f) => f()); }
  }
}
export const refresh = (): Promise<void> => (asking ??= ask().finally(() => { asking = undefined; }));
export const retry = () => { tell('loading'); void refresh(); };
const again = () => { turn++; void refresh(); };
function subscribe(f: () => void) {
  if (!listeners.size) off = onChanged(again);
  listeners.add(f);
  if (listeners.size === 1) { if (held && now.state !== 'ready') show(held); void refresh(); }
  return () => { listeners.delete(f); if (!listeners.size) off(); };
}
/** A screen shows its map when this is ready, and draws it anew for each version. */
export const useSite = (): SiteState => useSyncExternalStore(subscribe, () => now);

/** The film shows the camps of the catalogue. The next screen puts the tents of the backend back. */
export function showCatalogue() { showTents(); now = { state: 'loading', version: now.version }; }
/** Another account sees other tents. */
export function forget() { held = undefined; said = ''; turn++; showCatalogue(); }
/** What stands in a tent has been stored. */
export function restock(i: number, eq: Record<string, number>) { turn++; said = ''; refit(i, eq); held = TENTS; }
