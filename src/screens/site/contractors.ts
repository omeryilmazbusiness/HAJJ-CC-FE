/**
 * Who builds or supplies each thing in a tent. The camp catalogue names no firms, so this is MOCK data: every thing goes
 * to the sample contractor whose trade it is. With real contracts, replace TRADE.
 */
import { CTR, type Contractor } from '../contractor/roster';
import type { Issue } from '../qms/issues';
import { TENTS, rowsOf, type IssueMap, type Row, type Tent } from './data';

/** Contractor key to the lines of the equipment list. */
const TRADE: Record<string, readonly string[]> = {
  as: ['shell', 'wall'],
  bl: ['ramp'],
  ab: ['ac_split_24000btu', 'ac_package_60000btu', 'ac', 'hvac', 'electric_fans'],
  he: ['sockets_220v_usb', 'screen_65in', 'speakers'],
  lg: ['led_panels_600'],
  rf: ['sofa_beds', 'bunk_beds', 'carpet_m2', 'shoe_shelf_pairs', 'desks', 'chair', 'cabinet', 'shelf', 'prayer_rows', 'mihrab'],
  tl: ['pillow_blanket_sets', 'med_beds', 'stretchers', 'wheelchairs', 'fridge_first_aid'],
  ns: ['door', 'fire_extinguishers', 'smoke_detectors'],
  mw: ['water_dispenser', 'wc_cabins', 'wc_accessible', 'showers', 'basins', 'urinals_if_male_block', 'sink'],
  zd: ['cook', 'prep', 'fridge', 'seats', 'table', 'bench'],
  wf: ['bins_50l', 'bins_10l', 'mosquito_traps'],
};
const OWNER = new Map(Object.entries(TRADE).flatMap(([k, things]) => things.map((t) => [t, k] as const)));
/** The firm that brings the things of this line. */
export const firmOf = (line: string) => CTR.find((c) => c.k === OWNER.get(line));
/** Lines that describe another line instead of being a thing of their own. */
const PROPERTIES = new Set(['cooling_btu', 'carpet_mm']);

export interface TentFirm { firm: Contractor; rows: Row[]; /** The open issue of the tent, when this firm has to solve it. */ issue?: Issue }

/** The contractors of one tent with what each of them delivers, the one with the open issue first. */
export function firmsOf(tent: Tent, issue?: Issue): TentFirm[] {
  const rows: Row[] = [{ key: 'shell', count: 1, src: 'plan' }, ...rowsOf(tent).filter((r) => !PROPERTIES.has(r.key))];
  return CTR.map((firm) => ({
    firm,
    rows: rows.filter((r) => OWNER.get(r.key) === firm.k),
    issue: issue?.contractor[0] === firm.n[0] ? issue : undefined,
  })).filter((f) => f.rows.length || f.issue).sort((a, b) => Number(!!b.issue) - Number(!!a.issue));
}

export interface CampFirm { firm: Contractor; /** Tents of the camp in which the firm has work. */ tents: number; /** Tents (index into TENTS) with an open issue that the firm has to solve. */ issues: number[] }

/** The contractors of one camp: those with open issues first, then those with work in the most tents. */
export function firmsOfCamp(camp: number, sector: number, issues: IssueMap): CampFirm[] {
  const out = new Map<string, CampFirm>();
  TENTS.forEach((t, i) => {
    if (t.camp !== camp || t.sector !== sector) return;
    for (const { firm, rows, issue } of firmsOf(t, issues.get(i))) {
      const f = out.get(firm.k) ?? { firm, tents: 0, issues: [] };
      if (rows.length) f.tents++;
      if (issue) f.issues.push(i);
      out.set(firm.k, f);
    }
  });
  return [...out.values()].sort((a, b) => b.issues.length - a.issues.length || b.tents - a.tents);
}
