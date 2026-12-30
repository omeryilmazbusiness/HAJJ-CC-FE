/** People in the backend: an account and the place where the person works. */
import { act, create, read, remove, update } from './client';
import { Refusal, unlessGone } from './problems';

/** The roles of the screens, by the names that every company starts with. */
const ROLE = { gm: 'Sector GM', sup: 'Region Supervisor', cm: 'Camp Manager', am: 'Amir' } as const;
export type RoleKey = keyof typeof ROLE;
/** The key of a role by its name in the backend. None for the roles that these screens do not give. */
export const roleOf = (name: string) => (Object.keys(ROLE) as RoleKey[]).find((k) => ROLE[k] === name);
/** `at` is the id of a sector, a region, a camp or a tent, as deep as the role reaches. */
export interface Work { role: RoleKey; at: string }

async function workOf({ role: key, at: scope_id }: Work) {
  const roles = await read('/api/v1/roles'), role = roles.items.find((r) => r.name === ROLE[key]);
  if (!role) throw new Refusal([`The role ${ROLE[key]} does not exist in the system.`, `هذا الدور غير موجود في النظام: ${ROLE[key]}.`]);
  return { role_id: role.id, scope_id };
}

/** The answer holds the first password. The backend shows it this once only, and the person has to change it. */
export async function createUser(u: { name: string; phone: string; email: string; work: Work }) {
  return create('/api/v1/users', { full_name: u.name, phone: u.phone, ...(u.email ? { email: u.email } : {}), assignments: [await workOf(u.work)] });
}

/** A new password in place of a forgotten one. It is shown this once, every device of the person is signed out, and it has to be changed at the next sign-in. */
export const newPassword = async (id: string) => (await act('/api/v1/users/{id}/password-reset', { id })).temporary_password;

/** What the form has changed of a person. Each part can be sent again, so after a lost connection saving once more completes it. */
export async function changeUser({ id, name }: { id: string; name: string }, c: { about?: { name: string; phone: string; email: string }; work?: Work; active?: boolean }): Promise<Partial<{ name: string; phone: string; email: string }>> {
  let said = {};
  if (c.about) {
    const u = await update('/api/v1/users/{id}', { full_name: c.about.name, phone: c.about.phone, ...(c.about.email ? { email: c.about.email } : {}) }, { id });
    said = { name: u.full_name, phone: u.phone ?? '', email: u.email ?? '' };
  }
  if (c.work) {
    // The new place first: nobody is left without one in between.
    const next = await workOf(c.work), now = (await read('/api/v1/users/{id}', undefined, { id })).assignments, is = (a: { role_id: string; scope_id?: string | null }) => a.role_id === next.role_id && a.scope_id === next.scope_id;
    const old = now.filter((a) => !is(a));
    if (old.length > 1) throw new Refusal([`${name} works in several places, so the place cannot be changed here.`, `يعمل ${name} في أكثر من مكان، لذلك لا يمكن تغيير المكان هنا.`]);
    if (!now.some(is)) await create('/api/v1/users/{id}/assignments', next, { id });
    if (old.length) await remove('/api/v1/users/{id}/assignments/{assignmentId}', { id, assignmentId: old[0].id });
  }
  if (c.active !== undefined) await act(c.active ? '/api/v1/users/{id}/enable' : '/api/v1/users/{id}/disable', { id });
  return said;
}

/** Nobody is erased: tasks and reports keep the name. The person can no longer sign in and no longer works anywhere, which also frees the place. */
export async function removeUser(id: string): Promise<void> {
  await act('/api/v1/users/{id}/disable', { id });
  for (const a of (await read('/api/v1/users/{id}', undefined, { id })).assignments) await unlessGone(remove('/api/v1/users/{id}/assignments/{assignmentId}', { id, assignmentId: a.id }));
}
