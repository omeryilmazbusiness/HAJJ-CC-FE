/** Contractors in the backend: a name in the directory and a profile with the rest. */
import { create, read, remove, update } from './client';
import { unlessGone } from './problems';

/** The four groups, in the order of the contractors screen. */
export const GROUP = ['structures_hvac', 'textiles_interiors', 'catering_disposables', 'safety_hygiene'] as const;

export interface Firm { name: string; group: number; work: string; licence: string; contact: string; phone: string; email: string }
const profileOf = (c: Firm) => ({ trade_group: GROUP[c.group], work: c.work, licence_no: c.licence, contact_name: c.contact, contact_phone: c.phone, contact_email: c.email });

/** Name and profile go in one call, so that no contractor is left without its contact. */
export const createContractor = (c: Firm) => create('/api/v1/contractors', { name: c.name, status: 'active', profile: profileOf(c) });

/** The name can be refused, so it goes first. If the second call gets lost, saving again completes it. */
export async function changeContractor(id: string, c: Firm, active: boolean): Promise<string> {
  const { name } = await update('/api/v1/contractors/{id}', { name: c.name, status: active ? 'active' : 'inactive' }, { id });
  // What the form does not show, such as the tax number, stays.
  const { legal_name, registration_no, tax_id, address, notes } = await read('/api/v1/contractors/{id}/profile', undefined, { id });
  await update('/api/v1/contractors/{id}/profile', { legal_name, registration_no, tax_id, address, notes, ...profileOf(c) }, { id });
  return name;
}

export const removeContractor = (id: string) => unlessGone(remove('/api/v1/contractors/{id}', { id }));
