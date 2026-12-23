/** What the dashboard says about the open QMS issues. The issues come from the QMS board; the time limits here are MOCK data. */
import type { Issue, Priority } from '../screens/qms/issues';
import { lastOf } from '../screens/qms/issues';
import { locate, type IssueMap, type Text } from '../screens/camp/camps';

/** Hours in which an issue has to be solved. */
const LIMIT_HOURS: Record<Priority, number> = { critical: 24, high: 48, medium: 72 };
const MINUTE = 60000;

/** Contractor name (in English) to the key of its logo. */
const LOGOS: Record<string, string> = {
  'Abu Sarhad': 'as', 'Al Baddad': 'ab', 'Al Mawrid Water': 'mw', 'Najm Safety Systems': 'ns', 'Lumen Gulf Lighting': 'lg',
  'Rawabi Furnishing': 'rf', 'Haramain Electrical': 'he', 'Saudi Electricity Co.': 'se',
};
export const logoOf = (contractor: Text): string | undefined => LOGOS[contractor[0]];

export interface Fault {
  tent: number;
  region: number;
  camp: number;
  issue: Issue;
  /** Minutes since the report, and minutes allowed. */
  elapsed: number;
  limit: number;
}
export interface ContractorFaults {
  name: Text;
  /** The one furthest past its limit comes first. */
  faults: Fault[];
  critical: number;
}

export const faultsOf = (issues: IssueMap, now: number): Fault[] => [...issues].map(([tent, issue]) => {
  const { region, camp } = locate(tent);
  const since = lastOf(issue, 'reported')?.at ?? now;
  return { tent, region, camp, issue, elapsed: Math.max(0, Math.floor((now - since) / MINUTE)), limit: LIMIT_HOURS[issue.priority] * 60 };
});

/** Contractors with open faults, the most faults first, then the most critical ones. */
export function byContractor(faults: readonly Fault[]): ContractorFaults[] {
  const out = new Map<string, ContractorFaults>();
  for (const f of faults) {
    const name = f.issue.contractor;
    const c = out.get(name[0]) ?? { name, faults: [], critical: 0 };
    c.faults.push(f);
    if (f.issue.priority === 'critical') c.critical++;
    out.set(name[0], c);
  }
  out.forEach((c) => c.faults.sort((a, b) => (b.elapsed - b.limit) - (a.elapsed - a.limit)));
  return [...out.values()].sort((a, b) => b.faults.length - a.faults.length || b.critical - a.critical);
}
