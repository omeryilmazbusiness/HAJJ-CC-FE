/** Tasks in the backend. */
import { AuthApiError } from '../auth/types';
import { create, read } from './client';
import { sectorId } from './places';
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

/** `id` is chosen by the form and stays the same when it is sent again, so a lost answer never makes the task twice. */
export async function createTask(t: { id: string; title: string; description: string; priority: Priority; program: Program; hours: number; at: Post; who?: Parameters<typeof userId>[0] }): Promise<string> {
  const [scope, assignee_id, sla_profile_id] = await Promise.all([scopeOf(t.at), t.who ? userId(t.who) : null, limitId(t.hours)]);
  try { return (await create('/api/v1/tasks', { id: t.id, title: t.title, description: t.description, priority: PRIORITY[t.priority], program: PROGRAM[t.program], ...scope, assignee_id, sla_profile_id })).id; } catch (e) {
    if (refusedAs(e, 'task_exists')) return t.id;
    throw e;
  }
}
