/** What the dashboard says about the open QMS issues. The issues come from the QMS board; the time limits come from the settings. */
import type { Issue, Priority } from '../screens/qms/issues';
import { lastOf } from '../screens/qms/issues';
import { TENTS, type IssueMap, type Text } from '../screens/site/data';

/** The time limits of the settings go by these names. */
const LIMIT: Record<Priority, string> = { critical: 'Critical', high: 'High', medium: 'Medium' };
const MINUTE = 60000;

/** Contractor name (in English) to the key of its logo. */
const LOGOS: Record<string, string> = {
  'Abu Sarhad': 'as', 'Al Baddad': 'ab', 'Al Mawrid Water': 'mw', 'Najm Safety Systems': 'ns', 'Lumen Gulf Lighting': 'lg',
  'Rawabi Furnishing': 'rf', 'Haramain Electrical': 'he', 'Saudi Electricity Co.': 'se',
};
export const logoOf = (contractor: Text): string | undefined => LOGOS[contractor[0]];

export interface Fault {
  /** Index into TENTS. */
  tent: number;
  /** Index into CAMPS. */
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

export const faultsOf = (issues: IssueMap, now: number, /** Hours in which an issue has to be solved. */ hours: Record<string, number>): Fault[] => [...issues].map(([tent, issue]) => {
  const since = lastOf(issue, 'reported')?.at ?? now;
  return { tent, camp: TENTS[tent].camp, issue, elapsed: Math.max(0, Math.floor((now - since) / MINUTE)), limit: hours[LIMIT[issue.priority]] * 60 };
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
