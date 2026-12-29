/** Tasks in the backend. */
import { AuthApiError } from '../auth/types';
import { act, create, read, update } from './client';
import { sectorId } from './places';
import { Refusal } from './problems';
import { placeId, userId, type Post } from './users';

const PRIORITY = { Critical: 'urgent', High: 'high', Medium: 'normal', Low: 'low' } as const;
const PROGRAM = { c: 'cahiziye', i: 'imtithal', q: 'quality_quantity' } as const;
export type Priority = keyof typeof PRIORITY;
export type Program = keyof typeof PROGRAM;

const refusedAs = (e: unknown, code: string) => e instanceof AuthApiError && e.serverCode === code;

/** A time limit is a profile of its own in the backend. The first task with a limit makes it: a warning after three quarters of the time. */
async function limitId(hours: number): Promise<string> {
  const name = `${hours} h`, find = async () => (await read('/api/v1/sla-profiles', { limit: 200 })).items.find((p) => p.name === name)?.id, there = await find();
  if (there) return there;
  try { return (await create('/api/v1/sla-profiles', { name, warn_after_minutes: hours * 45, breach_after_minutes: hours * 60, escalation_ladder: [] })).id; } catch (e) {
    // Somebody else has just made it.
    const now = refusedAs(e, 'sla_profile_name_taken') ? await find() : undefined;
    if (now) return now;
    throw e;
  }
}

/** The deepest place that is given. */
async function scopeOf(at: Post): Promise<{ scope_kind: 'sector' | 'region' | 'camp' | 'tent'; scope_id: string }> {
  if (at.tent) return { scope_kind: 'tent', scope_id: await placeId('am', at) };
  if (at.camp) return { scope_kind: 'camp', scope_id: await placeId('cm', at) };
  if (at.region) return { scope_kind: 'region', scope_id: await placeId('sup', at) };
  return { scope_kind: 'sector', scope_id: await sectorId(at.sector) };
}

export interface TaskText { title: string; description: string; priority: Priority; program: Program; hours: number; who?: Parameters<typeof userId>[0] }
/** What can also be changed later. */
async function said(t: TaskText) {
  const [assignee_id, sla_profile_id] = await Promise.all([t.who ? userId(t.who) : null, limitId(t.hours)]);
  return { title: t.title, description: t.description, priority: PRIORITY[t.priority], program: PROGRAM[t.program], assignee_id, sla_profile_id };
}

/** `id` is chosen by the form and stays the same when it is sent again, so a lost answer never makes the task twice. */
export async function createTask(t: TaskText & { id: string; at: Post }): Promise<string> {
  const [scope, body] = await Promise.all([scopeOf(t.at), said(t)]);
  try { return (await create('/api/v1/tasks', { id: t.id, ...body, ...scope })).id; } catch (e) {
    if (refusedAs(e, 'task_exists')) return t.id;
    throw e;
  }
}

/** The sample tasks were taken out of the backend again, so there is nothing to look for. */
function kept(id: string) { if (!/^[\da-f]{8}-/.test(id)) throw new Refusal(['This is a sample task. It is not in the system.', 'هذه مهمة تجريبية وغير موجودة في النظام.']); }

/** The place stays: the work that is done there hangs on it. */
export async function changeTask(id: string, t: TaskText): Promise<void> {
  kept(id);
  await update('/api/v1/tasks/{id}', await said(t), { id });
}

/** It stays in the backend as cancelled. */
export async function cancelTask(id: string): Promise<void> {
  kept(id);
  try { await act('/api/v1/tasks/{id}/cancel', { id }); } catch (e) {
    // It may be cancelled already, by somebody else or by a first try whose answer got lost.
    if (!refusedAs(e, 'task_transition_invalid') || (await read('/api/v1/tasks/{id}', undefined, { id })).status !== 'cancelled') throw e;
  }
}
