/** Contractors in the backend: a name in the directory and a profile with the rest. */
import { create } from './client';

/** The four groups, in the order of the contractors screen. */
const GROUP = ['structures_hvac', 'textiles_interiors', 'catering_disposables', 'safety_hygiene'] as const;

/** Name and profile go in one call, so that no contractor is left without its contact. */
export const createContractor = (c: { name: string; group: number; work: string; licence: string; contact: string; phone: string; email: string }) =>
  create('/api/v1/contractors', { name: c.name, status: 'active', profile: { trade_group: GROUP[c.group], work: c.work, licence_no: c.licence, contact_name: c.contact, contact_phone: c.phone, contact_email: c.email } });
