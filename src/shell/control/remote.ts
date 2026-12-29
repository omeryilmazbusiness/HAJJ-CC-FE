/** Which records of the control panel the backend keeps. A kind that is not listed here is still MOCK and lasts until a reload. */
import { createContractor } from '../../api/contractors';
import { createCamp, createRegion, createTents } from '../../api/places';
import type { NewTent } from '../../api/places';
import { byId, type Kind, type Rec, type Store } from './data';

/** Stores the records of one form, all or none, and returns what the backend decided, first of all their ids. Only tents come several at once. */
export const CREATE: Partial<Record<Kind, (recs: Rec[], store: Store) => Promise<Rec[]>>> = {
  region: async ([r]) => { const made = await createRegion({ sector: r.sector, name: r.name, country: r.code }); return [{ id: made.id, name: made.name, code: made.country_code }]; },
  camp: async ([r], store) => { const region = byId(store.region, r.region)!, made = await createCamp({ sector: r.sector, region: { country: region.code, name: region.name }, number: r.name }); return [{ id: made.id, name: made.name }]; },
  tent: async (recs, store) => {
    const camp = byId(store.camp, recs[0].camp)!, region = byId(store.region, camp.region)!, [width, length] = recs[0].size.split('×').map(Number.parseFloat);
    const ids = await createTents({ sector: camp.sector, region: { country: region.code, name: region.name }, number: camp.name }, recs.map((r) => ({ number: Number(r.name), name: r.name, use: r.kind as NewTent['use'], places: Number(r.cap), status: r.state as NewTent['status'], width, length })));
    return recs.map((r) => ({ ...r, id: ids.get(Number(r.name)) ?? r.id }));
  },
  contractor: async ([r]) => { const made = await createContractor({ name: r.name, group: Number(r.group), work: r.work ?? '', licence: r.lic ?? '', contact: r.contact, phone: r.phone, email: r.email ?? '' }); return [{ id: made.id, name: made.name }]; },
};
