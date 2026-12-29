/** Which records of the control panel the backend keeps. A kind that is not listed here is still MOCK and lasts until a reload. */
import { createRegion } from '../../api/places';
import type { Kind, Rec } from './data';

/** Stores the record and returns what the backend decided, first of all its id. */
export const CREATE: Partial<Record<Kind, (r: Rec) => Promise<Rec>>> = {
  region: async (r) => { const made = await createRegion({ sector: r.sector, name: r.name, country: r.code }); return { id: made.id, name: made.name, code: made.country_code }; },
};
