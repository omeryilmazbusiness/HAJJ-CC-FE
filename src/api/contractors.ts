/** Contractors in the backend: a name in the directory and a profile with the rest. */
import { create, read, remove, update } from './client';
import { Refusal, unlessGone } from './problems';

/** The four groups, in the order of the contractors screen. */
const GROUP = ['structures_hvac', 'textiles_interiors', 'catering_disposables', 'safety_hygiene'] as const;

export interface Firm { name: string; group: number; work: string; licence: string; contact: string; phone: string; email: string }
const profileOf = (c: Firm) => ({ trade_group: GROUP[c.group], work: c.work, licence_no: c.licence, contact_name: c.contact, contact_phone: c.phone, contact_email: c.email });

/** Name and profile go in one call, so that no contractor is left without its contact. */
export const createContractor = (c: Firm) => create('/api/v1/contractors', { name: c.name, status: 'active', profile: profileOf(c) });

/** A sample contractor has a short name of the screens instead of an id, so it is found by its company name. */
async function contractorId(id: string, name: string): Promise<string> {
  if (/^[\da-f]{8}-/.test(id)) return id;
  for (let after: string | undefined; ;) {
    const page = await read('/api/v1/contractors', { limit: 200, ...(after ? { after } : {}) }), found = page.items.find((x) => x.name === name);
    if (found) return found.id;
    if (!page.next_cursor) throw new Refusal([`${name} is not set up in the system yet.`, `لم يتم إعداد هذه الشركة في النظام بعد: ${name}.`]);
    after = page.next_cursor;
  }
}

/** The name can be refused, so it goes first. If the second call gets lost, saving again completes it. */
export async function changeContractor(was: { id: string; name: string }, c: Firm, active: boolean): Promise<string> {
  const id = await contractorId(was.id, was.name), { name } = await update('/api/v1/contractors/{id}', { name: c.name, status: active ? 'active' : 'inactive' }, { id });
  // What the form does not show, such as the tax number, stays.
  const { legal_name, registration_no, tax_id, address, notes } = await read('/api/v1/contractors/{id}/profile', undefined, { id });
  await update('/api/v1/contractors/{id}/profile', { legal_name, registration_no, tax_id, address, notes, ...profileOf(c) }, { id });
  return name;
}

export async function removeContractor(c: { id: string; name: string }): Promise<void> { const id = await contractorId(c.id, c.name); await unlessGone(remove('/api/v1/contractors/{id}', { id })); }
