/** People in the backend: an account and the place where the person works. */
import { create, read } from './client';
import { campId, regionId, sectorId, tentId } from './places';
import { Refusal } from './problems';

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

/** The answer holds the first password. The backend shows it this once only, and the person has to change it. */
export async function createUser(u: { name: string; phone: string; email: string; role: RoleKey; at: Post }) {
  const [roles, scope_id] = await Promise.all([read('/api/v1/roles'), placeId(u.role, u.at)]), role = roles.items.find((r) => r.name === ROLE[u.role]);
  if (!role) throw new Refusal([`The role ${ROLE[u.role]} does not exist in the system.`, `هذا الدور غير موجود في النظام: ${ROLE[u.role]}.`]);
  return create('/api/v1/users', { full_name: u.name, phone: u.phone, ...(u.email ? { email: u.email } : {}), assignments: [{ role_id: role.id, scope_id }] });
}

/** The account of a person. Sample people have a number of the screens instead of an id, so they are found by their email address. */
export async function userId(u: { id: string; name: string; email: string }): Promise<string> {
  if (/^[\da-f]{8}-/.test(u.id)) return u.id;
  const found = u.email ? (await read('/api/v1/users', { q: u.email })).items.find((x) => x.email === u.email.toLowerCase()) : undefined;
  if (!found) throw new Refusal([`${u.name} has no account in the system yet.`, `لا يوجد حساب في النظام بعد باسم ${u.name}.`]);
  return found.id;
}
