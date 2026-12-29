/** Which records of the control panel the backend keeps. A kind that is not listed here is still MOCK and lasts until a reload. */
import { createContractor } from '../../api/contractors';
import { createCamp, createRegion, createTents, type NewTent } from '../../api/places';
import { createTask, type Priority, type Program } from '../../api/tasks';
import { createUser, type Post, type RoleKey } from '../../api/users';
import { byId, type Kind, type Rec, type Store } from './data';

/** Where a person works or a task stands, as deep as it was chosen. */
function postOf(r: Rec, store: Store): Post {
  const region = byId(store.region, r.region), camp = byId(store.camp, r.camp), tent = byId(store.tent, r.tent);
  return { sector: r.sector, region: region && { country: region.code, name: region.name }, camp: camp?.name, tent: tent && Number(tent.name) };
}

/** Stores the records of one form, all or none, and returns what the backend decided, first of all their ids. Only tents come several at once. Beside the fields of the record, `password` is the first password of a new person: to be shown once, never kept in the store. */
export const CREATE: Partial<Record<Kind, (recs: Rec[], store: Store) => Promise<Rec[]>>> = {
  user: async ([r], store) => {
    const made = await createUser({ name: r.name, phone: r.phone, email: r.email ?? '', role: r.role as RoleKey, at: postOf(r, store) });
    return [{ id: made.user.id, name: made.user.full_name, phone: made.user.phone ?? '', email: made.user.email ?? '', password: made.temporary_password }];
  },
  task: async ([r], store) => {
    const who = byId(store.user, r.who);
    return [{ id: await createTask({ id: r.key, title: r.name, description: r.desc?.trim() ?? '', priority: r.prio as Priority, program: r.type as Program, hours: Number(r.limit), at: postOf(r, store), who: who && { id: who.id, name: who.name, email: who.email } }) }];
  },
  region: async ([r]) => { const made = await createRegion({ sector: r.sector, name: r.name, country: r.code }); return [{ id: made.id, name: made.name, code: made.country_code }]; },
  camp: async ([r], store) => { const region = byId(store.region, r.region)!, made = await createCamp({ sector: r.sector, region: { country: region.code, name: region.name }, number: r.name }); return [{ id: made.id, name: made.name }]; },
  tent: async (recs, store) => {
    const camp = byId(store.camp, recs[0].camp)!, region = byId(store.region, camp.region)!, [width, length] = recs[0].size.split('×').map(Number.parseFloat);
    const ids = await createTents({ sector: camp.sector, region: { country: region.code, name: region.name }, number: camp.name }, recs.map((r) => ({ number: Number(r.name), name: r.name, use: r.kind as NewTent['use'], places: Number(r.cap), status: r.state as NewTent['status'], width, length })));
    return recs.map((r) => ({ ...r, id: ids.get(Number(r.name)) ?? r.id }));
  },
  contractor: async ([r]) => { const made = await createContractor({ name: r.name, group: Number(r.group), work: r.work ?? '', licence: r.lic ?? '', contact: r.contact, phone: r.phone, email: r.email ?? '' }); return [{ id: made.id, name: made.name }]; },
};
