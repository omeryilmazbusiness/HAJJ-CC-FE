/** Ready issues in the backend: the likely problems that the GPM enters for each kind of thing in a tent. */
import { AuthApiError } from '../auth/types';
import { toReady, type ReadyIssue } from '../scan/ready';
import { create, readAll, remove, update } from './client';
import type { components } from './schema';
import { unlessGone } from './problems';

const SEVERITY = { critical: 'critical', high: 'high', medium: 'normal' } as const;
export type ReadyLists = Readonly<Record<string, readonly ReadyIssue[]>>;

/** The lists by the name of the thing, each in the order in which it was entered. */
export async function readReadyIssues(): Promise<ReadyLists> {
  const lists: Record<string, ReadyIssue[]> = {};
  for (const x of await readAll('/api/v1/qms/ready-issues')) (lists[x.item] ??= []).push(toReady(x));
  return lists;
}

/** `x.id` is chosen by the form and stays the same when it is sent again, so a lost answer never makes the issue twice. */
export async function createReadyIssue(kind: string, x: ReadyIssue): Promise<void> {
  try { await create('/api/v1/qms/ready-issues', { id: x.id, item: kind as components['schemas']['QMSReadyItem'], name: x.name[0], name_ar: x.name[1], icon: x.icon, severity: SEVERITY[x.priority] }); } catch (e) {
    if (!(e instanceof AuthApiError) || e.serverCode !== 'qms_ready_issue_exists') throw e;
  }
}
export const changeReadyIssue = (x: ReadyIssue) => update('/api/v1/qms/ready-issues/{id}', { name: x.name[0], name_ar: x.name[1], icon: x.icon, severity: SEVERITY[x.priority] }, { id: x.id });
export const removeReadyIssue = (id: string) => unlessGone(remove('/api/v1/qms/ready-issues/{id}', { id }));
