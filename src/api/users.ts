/** People in the backend: an account and the place where the person works. */
import { act, create, read, remove, update } from './client';
import { campId, regionId, sectorId, tentId } from './places';
import { Refusal, unlessGone } from './problems';

/** The roles of the screens, by the names that every company starts with. */
const ROLE = { gm: 'Sector GM', sup: 'Region Supervisor', cm: 'Camp Manager', am: 'Amir' } as const;
export type RoleKey = keyof typeof ROLE;
/** As deep as the role reaches: a sector, a region, a camp or a tent. */
export interface Post { sector: string; region?: { country: string; name: string }; camp?: string; tent?: number }

export function placeId(role: RoleKey, { sector, region, camp, tent }: Post): Promise<string> {
  if (role === 'gm') return sectorId(sector);
  if (role === 'sup') return regionId(sector, region!.country, region!.name);
  const at = { sector, region: region!, number: camp! };
  return role === 'cm' ? campId(at) : tentId(at, tent!);
}

async function workOf(key: RoleKey, at: Post) {
  const [roles, scope_id] = await Promise.all([read('/api/v1/roles'), placeId(key, at)]), role = roles.items.find((r) => r.name === ROLE[key]);
  if (!role) throw new Refusal([`The role ${ROLE[key]} does not exist in the system.`, `هذا الدور غير موجود في النظام: ${ROLE[key]}.`]);
  return { role_id: role.id, scope_id };
}

/** The answer holds the first password. The backend shows it this once only, and the person has to change it. */
export async function createUser(u: { name: string; phone: string; email: string; role: RoleKey; at: Post }) {
  return create('/api/v1/users', { full_name: u.name, phone: u.phone, ...(u.email ? { email: u.email } : {}), assignments: [await workOf(u.role, u.at)] });
}

/** The account of a person. Sample people have a number of the screens instead of an id, so they are found by their email address. */
export async function userId(u: { id: string; name: string; email: string }): Promise<string> {
  if (/^[\da-f]{8}-/.test(u.id)) return u.id;
  const found = u.email ? (await read('/api/v1/users', { q: u.email })).items.find((x) => x.email === u.email.toLowerCase()) : undefined;
  if (!found) throw new Refusal([`${u.name} has no account in the system yet.`, `لا يوجد حساب في النظام بعد باسم ${u.name}.`]);
  return found.id;
}

/** What the form has changed of a person. Each part can be sent again, so after a lost connection saving once more completes it. */
export async function changeUser(was: Parameters<typeof userId>[0], c: { about?: { name: string; phone: string; email: string }; work?: { role: RoleKey; at: Post }; active?: boolean }): Promise<Partial<{ name: string; phone: string; email: string }>> {
  const id = await userId(was);
  let said = {};
  if (c.about) {
    const u = await update('/api/v1/users/{id}', { full_name: c.about.name, phone: c.about.phone, ...(c.about.email ? { email: c.about.email } : {}) }, { id });
    said = { name: u.full_name, phone: u.phone ?? '', email: u.email ?? '' };
  }
  if (c.work) {
    // The new place first: nobody is left without one in between.
    const next = await workOf(c.work.role, c.work.at), now = (await read('/api/v1/users/{id}', undefined, { id })).assignments, is = (a: { role_id: string; scope_id?: string | null }) => a.role_id === next.role_id && a.scope_id === next.scope_id;
    const old = now.filter((a) => !is(a));
    if (old.length > 1) throw new Refusal([`${was.name} works in several places, so the place cannot be changed here.`, `يعمل ${was.name} في أكثر من مكان، لذلك لا يمكن تغيير المكان هنا.`]);
    if (!now.some(is)) await create('/api/v1/users/{id}/assignments', next, { id });
    if (old.length) await remove('/api/v1/users/{id}/assignments/{assignmentId}', { id, assignmentId: old[0].id });
  }
  if (c.active !== undefined) await act(c.active ? '/api/v1/users/{id}/enable' : '/api/v1/users/{id}/disable', { id });
  return said;
}

/** Nobody is erased: tasks and reports keep the name. The person can no longer sign in and no longer works anywhere, which also frees the place. */
export async function removeUser(u: Parameters<typeof userId>[0]): Promise<void> {
  const id = await userId(u);
  await act('/api/v1/users/{id}/disable', { id });
  for (const a of (await read('/api/v1/users/{id}', undefined, { id })).assignments) await unlessGone(remove('/api/v1/users/{id}/assignments/{assignmentId}', { id, assignmentId: a.id }));
}
