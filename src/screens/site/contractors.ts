/** The contractors of a tent and of a camp, with what they look after. The backend knows who holds each part of a tent; the things of the catalogue are sorted into these parts. */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { read, readAll } from '../../api/client';
import { SECTOR_CODE, seasonId } from '../../api/places';
import { onChanged } from '../../shell/control/ask';
import type { Issue } from '../qms/issues';
import { CAMPS, SECTORS, TENTS, allOf, rowsOf, type IssueMap, type Row, type Tent, type Text } from './data';

/** What a contractor can hold of a tent, in the words of the backend. */
export const PART_NAME: Record<string, Text> = {
  tent_structure_and_insulation: ['Tent structure', 'هيكل الخيمة'], hvac: ['Cooling', 'التبريد'], electrical_and_lighting: ['Electricity and lighting', 'الكهرباء والإضاءة'], water_and_sanitation: ['Water and sanitation', 'المياه والصرف الصحي'],
  cleaning_and_catering_support: ['Cleaning and catering', 'النظافة والتموين'], furniture_and_fitout: ['Furniture', 'الأثاث والتجهيز'], fire_and_safety: ['Fire safety', 'السلامة من الحريق'], other: ['Other work', 'أعمال أخرى'],
};
/** Part of a tent, in the words of the backend, to the lines of the equipment list. It sorts reported things the same way (tent_component_of). */
const PARTS: Record<string, readonly string[]> = {
  tent_structure_and_insulation: ['shell', 'wall', 'door', 'ramp'],
  hvac: ['ac_split_24000btu', 'ac_package_60000btu', 'ac', 'hvac', 'electric_fans', 'cooling_btu'],
  electrical_and_lighting: ['sockets_220v_usb', 'screen_65in', 'speakers', 'led_panels_600'],
  water_and_sanitation: ['water_dispenser', 'wc_cabins', 'wc_accessible', 'showers', 'basins', 'urinals_if_male_block', 'sink'],
  fire_and_safety: ['fire_extinguishers', 'smoke_detectors'],
  furniture_and_fitout: ['sofa_beds', 'bunk_beds', 'carpet_m2', 'carpet_mm', 'shoe_shelf_pairs', 'desks', 'chair', 'cabinet', 'shelf', 'prayer_rows', 'mihrab', 'pillow_blanket_sets', 'med_beds', 'stretchers', 'wheelchairs'],
  cleaning_and_catering_support: ['cook', 'prep', 'fridge', 'fridge_first_aid', 'seats', 'table', 'bench', 'bins_50l', 'bins_10l', 'mosquito_traps'],
};
const PART_OF = new Map(Object.entries(PARTS).flatMap(([part, lines]) => lines.map((l) => [l, part] as const)));
/** Lines that describe another line instead of being a thing of their own. */
const PROPERTIES = new Set(['cooling_btu', 'carpet_mm']);

const ofCamp = (id: string) => read('/api/v1/camps/{id}/contractors', undefined, { id });
export type Part = Awaited<ReturnType<typeof ofCamp>>['items'][number];
export type Firm = Part['contractor'];
export interface CampParts { state: 'loading' | 'ready' | 'failed'; parts: readonly Part[] }

/** The number of a camp in the backend: 11/62 is 1162. */
const numberOf = (camp: number) => Number(CAMPS[camp].code.replace('/', ''));
/** What was read is kept for a while: Dashboard 2 goes from camp to camp by itself. */
const FRESH = 2 * 60_000, kept = new Map<string, { at: number; what: Promise<unknown> }>();
function keep<T>(key: string, get: () => Promise<T>): Promise<T> {
  const old = kept.get(key);
  if (old && Date.now() - old.at < FRESH) return old.what as Promise<T>;
  const what = get();
  kept.set(key, { at: Date.now(), what });
  what.catch(() => { if (kept.get(key)?.what === what) kept.delete(key); });
  return what;
}
/** Another account sees other contractors, and so does everybody after a change. */
let edition = 0;
const readers = new Set<() => void>(), reading = (f: () => void) => { readers.add(f); return () => { readers.delete(f); }; };
export const forget = () => { kept.clear(); edition++; readers.forEach((f) => f()); };
onChanged(forget);
const campsOf = () => keep('camps', async () => Promise.all([readAll('/api/v1/sectors'), seasonId().then((season_id) => readAll('/api/v1/camps', { season_id }))]));
const partsOf = (id: string) => keep(id, async (): Promise<readonly Part[]> => (await ofCamp(id)).items);
async function load(sector: number, camp: number): Promise<readonly Part[]> {
  const [sectors, camps] = await campsOf(), at = sectors.find((s) => s.code === SECTOR_CODE[SECTORS[sector]])?.id, own = camps.filter((c) => c.sector_id === at && c.number === numberOf(camp)), found = own.find((c) => c.name === CAMPS[camp].code) ?? own[0];
  return found ? partsOf(found.id) : [];
}
const LOADING: CampParts = { state: 'loading', parts: [] };
/** Who holds what in one camp, read when somebody looks at it. The camp goes by its place in the catalogue or by its id in the backend. */
export function useCampParts(at: { sector: number; camp: number } | { id: string } | undefined): CampParts {
  const [got, set] = useState<CampParts & { of: string }>({ ...LOADING, of: '' }), of = !at ? '' : 'id' in at ? at.id : at.camp < 0 ? '' : `${at.sector}:${at.camp}`;
  const turn = useSyncExternalStore(reading, () => edition);
  useEffect(() => {
    if (!of) return;
    let on = true;
    const [sector, camp] = of.split(':');
    (camp === undefined ? partsOf(of) : load(Number(sector), Number(camp))).then((parts) => { if (on) set({ of, state: 'ready', parts }); }, () => { if (on) set({ of, state: 'failed', parts: [] }); });
    return () => { on = false; };
  }, [of, turn]);
  return got.of === of ? got : LOADING;
}

/** The part of a tent that a line of the equipment list belongs to, with whoever holds it. */
export const partFor = (line: string, tent: { number: number }, parts: readonly Part[]) => { const part = PART_OF.get(line); return part ? parts.find((p) => p.tent_number === tent.number && p.component === part) : undefined; };

export interface TentFirm { firm: Firm; rows: Row[]; /** The open issues of the tent that this firm has to solve. */ issues: readonly Issue[] }
/** The contractors of one tent with what each of them looks after, the one with the open issue first. */
export function firmsOf(tent: Tent, parts: readonly Part[], issue?: Issue): TentFirm[] {
  const rows: Row[] = [{ key: 'shell', count: 1, src: 'plan' }, ...rowsOf(tent).filter((r) => !PROPERTIES.has(r.key))];
  const own = parts.filter((p) => p.tent_number === tent.number), firms = new Map(own.map((p) => [p.contractor.id, p.contractor]));
  return [...firms.values()].map((firm) => ({
    firm,
    rows: rows.filter((r) => own.some((p) => p.contractor.id === firm.id && p.component === PART_OF.get(r.key))),
    issues: allOf(issue).filter((x) => x.contractor?.id === firm.id),
  })).sort((a, b) => b.issues.length - a.issues.length || a.firm.name.localeCompare(b.firm.name));
}

export interface CampFirm { firm: Firm; /** Tents of the camp in which the firm has work. */ tents: number; /** Open issues that the firm has to solve. */ issues: Issue[] }
/** The contractors of one camp: those with open issues first, then those with work in the most tents. */
export function firmsOfCamp(camp: number, sector: number, parts: readonly Part[], issues: IssueMap): CampFirm[] {
  const out = new Map<string, CampFirm & { in: Set<number> }>();
  for (const p of parts) {
    const f = out.get(p.contractor.id) ?? { firm: p.contractor, tents: 0, issues: [], in: new Set<number>() };
    f.in.add(p.tent_number); f.tents = f.in.size; out.set(p.contractor.id, f);
  }
  TENTS.forEach((t, i) => { if (t.camp === camp && t.sector === sector) for (const x of allOf(issues.get(i))) if (x.contractor) out.get(x.contractor.id)?.issues.push(x); });
  return [...out.values()].sort((a, b) => b.issues.length - a.issues.length || b.tents - a.tents || a.firm.name.localeCompare(b.firm.name));
}
export const useCampFirms = (camp: number, sector: number, issues: IssueMap) => { const { state, parts } = useCampParts({ sector, camp }); return useMemo(() => ({ state, firms: firmsOfCamp(camp, sector, parts, issues) }), [state, camp, sector, parts, issues]); };
