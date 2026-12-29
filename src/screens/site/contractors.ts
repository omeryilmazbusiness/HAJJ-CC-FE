/** The contractors of a tent and of a camp, with what they bring. */
import { CTR, type Contractor } from '../contractor/roster';
import type { Issue } from '../qms/issues';
import { TENTS, allOf, rowsOf, type IssueMap, type Row, type Tent } from './data';
import { OWNER } from './trade';

/** Lines that describe another line instead of being a thing of their own. */
const PROPERTIES = new Set(['cooling_btu', 'carpet_mm']);

export interface TentFirm { firm: Contractor; rows: Row[]; /** The open issues of the tent that this firm has to solve. */ issues: readonly Issue[] }

/** The contractors of one tent with what each of them delivers, the one with the open issue first. */
export function firmsOf(tent: Tent, issue?: Issue): TentFirm[] {
  const rows: Row[] = [{ key: 'shell', count: 1, src: 'plan' }, ...rowsOf(tent).filter((r) => !PROPERTIES.has(r.key))];
  return CTR.map((firm) => ({
    firm,
    rows: rows.filter((r) => OWNER.get(r.key) === firm.k),
    issues: allOf(issue).filter((x) => x.contractor?.k === firm.k),
  })).filter((f) => f.rows.length || f.issues.length).sort((a, b) => b.issues.length - a.issues.length);
}

export interface CampFirm { firm: Contractor; /** Tents of the camp in which the firm has work. */ tents: number; /** Open issues that the firm has to solve. */ issues: Issue[] }

/** The contractors of one camp: those with open issues first, then those with work in the most tents. */
export function firmsOfCamp(camp: number, sector: number, issues: IssueMap): CampFirm[] {
  const out = new Map<string, CampFirm>();
  TENTS.forEach((t, i) => {
    if (t.camp !== camp || t.sector !== sector) return;
    for (const { firm, rows, issues: own } of firmsOf(t, issues.get(i))) {
      const f = out.get(firm.k) ?? { firm, tents: 0, issues: [] };
      if (rows.length) f.tents++;
      f.issues.push(...own);
      out.set(firm.k, f);
    }
  });
  return [...out.values()].sort((a, b) => b.issues.length - a.issues.length || b.tents - a.tents);
}
