/** What the dashboard says about the open QMS issues. The issues come from the QMS board; the time limits come from the settings. */
import type { Contractor, Issue, Priority } from '../screens/qms/issues';
import { TENTS, allOf, type IssueMap } from '../screens/site/data';

/** The time limits of the settings go by these names. */
const LIMIT: Record<Priority, string> = { critical: 'Critical', high: 'High', medium: 'Medium' };
const MINUTE = 60000;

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
  /** Missing for what no contractor looks after. */
  firm?: Contractor;
  /** The one furthest past its limit comes first. */
  faults: Fault[];
  critical: number;
}

export const faultsOf = (issues: IssueMap, now: number, /** Hours in which an issue has to be solved. */ hours: Record<string, number>): Fault[] => [...issues].filter(([tent]) => TENTS[tent].camp >= 0 && !TENTS[tent].loose).flatMap(([tent, first]) => allOf(first).map((issue) => (
  { tent, camp: TENTS[tent].camp, issue, elapsed: Math.max(0, Math.floor((now - issue.reported) / MINUTE)), limit: hours[LIMIT[issue.priority]] * 60 })));

/** Contractors with open faults, the most faults first, then the most critical ones. */
export function byContractor(faults: readonly Fault[]): ContractorFaults[] {
  const out = new Map<string, ContractorFaults>();
  for (const f of faults) {
    const { contractor: firm } = f.issue, key = firm?.id ?? '';
    const c = out.get(key) ?? { firm, faults: [], critical: 0 };
    c.faults.push(f);
    if (f.issue.priority === 'critical') c.critical++;
    out.set(key, c);
  }
  out.forEach((c) => c.faults.sort((a, b) => (b.elapsed - b.limit) - (a.elapsed - a.limit)));
  return [...out.values()].sort((a, b) => b.faults.length - a.faults.length || b.critical - a.critical);
}
