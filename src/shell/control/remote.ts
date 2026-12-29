/** Which records of the control panel the backend keeps. A kind that is not listed here is still MOCK and lasts until a reload. */
import { createCamp, createRegion } from '../../api/places';
import { byId, type Kind, type Rec, type Store } from './data';

/** Stores the record and returns what the backend decided, first of all its id. */
export const CREATE: Partial<Record<Kind, (r: Rec, store: Store) => Promise<Rec>>> = {
  region: async (r) => { const made = await createRegion({ sector: r.sector, name: r.name, country: r.code }); return { id: made.id, name: made.name, code: made.country_code }; },
  camp: async (r, store) => { const region = byId(store.region, r.region)!, made = await createCamp({ sector: r.sector, region: { country: region.code, name: region.name }, number: r.name }); return { id: made.id, name: made.name }; },
};
