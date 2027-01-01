/** Tasks in the backend. */
import { AuthApiError } from '../auth/types';
import { act, create, read, update } from './client';

export const PRIORITY = { Critical: 'urgent', High: 'high', Medium: 'normal', Low: 'low' } as const;
export const PROGRAM = { c: 'cahiziye', i: 'imtithal', q: 'quality_quantity' } as const;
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

export interface TaskText { title: string; description: string; priority: Priority; program: Program; /** 0 for none. */ hours: number; /** Id of the person. */ who?: string }
/** What can also be changed later. */
async function said(t: TaskText) {
  return { title: t.title, description: t.description, priority: PRIORITY[t.priority], program: PROGRAM[t.program], assignee_id: t.who ?? null, sla_profile_id: t.hours ? await limitId(t.hours) : null };
}

/** `id` is chosen by the form and stays the same when it is sent again, so a lost answer never makes the task twice. */
export async function createTask(t: TaskText & { id: string; at: { scope_kind: 'sector' | 'region' | 'camp' | 'tent'; scope_id: string } }): Promise<string> {
  try { return (await create('/api/v1/tasks', { id: t.id, ...await said(t), ...t.at })).id; } catch (e) {
    if (refusedAs(e, 'task_exists')) return t.id;
    throw e;
  }
}

/** The place stays: the work that is done there hangs on it. */
export async function changeTask(id: string, t: TaskText): Promise<void> {
  await update('/api/v1/tasks/{id}', await said(t), { id });
}

/** A decision about the work at one place. Sent back, it needs a word about what is missing and new proof. */
export async function decidePlace(id: string, unitId: string, back?: string): Promise<void> {
  try {
    if (back) await create('/api/v1/tasks/{id}/units/{unitId}/return', { note: back }, { id, unitId });
    else await act('/api/v1/tasks/{id}/units/{unitId}/verify', { id, unitId });
  } catch (e) {
    // Somebody may have decided the same already, or a first try whose answer got lost.
    if (!refusedAs(e, 'task_transition_invalid')) throw e;
    const now = (await read('/api/v1/tasks/{id}/units', undefined, { id })).items.find((u) => u.id === unitId);
    if (back ? now?.return_note !== back : now?.status !== 'done') throw e;
  }
}

/** It stays in the backend as cancelled. */
export async function cancelTask(id: string): Promise<void> {
  try { await act('/api/v1/tasks/{id}/cancel', { id }); } catch (e) {
    // It may be cancelled already, by somebody else or by a first try whose answer got lost.
    if (!refusedAs(e, 'task_transition_invalid') || (await read('/api/v1/tasks/{id}', undefined, { id })).status !== 'cancelled') throw e;
  }
}
