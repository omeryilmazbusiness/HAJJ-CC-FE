/** Announcements in the backend: a draft can be changed, a published one can only be taken down. */
import { AuthApiError } from '../auth/types';
import { act, change, create, read } from './client';
import type { components } from './schema';

export type Announcement = components['schemas']['Announcement'];
export interface Notice { title: string; body: string; urgent: boolean; /** Last day on which it is shown, as 2027-05-20; empty for no end. */ until: string }
export interface Reach { scope_kind: 'company' | 'sector' | 'region' | 'camp'; sector_id?: string; region_id?: string; camp_id?: string }

/** The end of that day in Makkah, which has no summer time. */
const endOf = (day: string) => (day ? `${day}T23:59:59+03:00` : null);
export const dayOf = (at?: string) => (at ? new Date(Date.parse(at) + 3 * 3_600_000).toISOString().slice(0, 10) : '');
const sent = (n: Notice) => ({ title: n.title, body: n.body, priority: n.urgent ? 'urgent' as const : 'normal' as const, expires_at: endOf(n.until) });

/** Drafts and what is published. What was taken down is no longer managed. */
export const readAnnouncements = async (): Promise<Announcement[]> => (await Promise.all((['draft', 'published'] as const).map((status) => read('/api/v1/announcements', { status, limit: 200 })))).flatMap((x) => x.items ?? []);
export const createAnnouncement = (n: Notice, to: Reach, publish: boolean) => create('/api/v1/announcements', { ...sent(n), ...to, publish });
export const changeAnnouncement = (id: string, n: Notice) => change('/api/v1/announcements/{id}', sent(n), { id });
export const publishAnnouncement = (id: string) => act('/api/v1/announcements/{id}/publish', { id });
export async function takeDown(id: string): Promise<void> {
  // Somebody else may have done it already.
  try { await act('/api/v1/announcements/{id}/archive', { id }); } catch (e) { if (!(e instanceof AuthApiError && ['announcement_state_conflict', 'announcement_not_found'].includes(e.serverCode ?? ''))) throw e; }
}
/** Who gets it, and who has read it. */
export const readers = (id: string) => read('/api/v1/announcements/{id}/recipients', undefined, { id });
