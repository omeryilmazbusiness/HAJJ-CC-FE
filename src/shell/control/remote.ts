/** How the backend keeps the records of the control panel. */
import { changeContractor, createContractor, removeContractor, type Firm } from '../../api/contractors';
import { changeTent, createCamp, createRegion, createTents, removeCamp, removeRegion, removeTent, renameCamp, renameRegion, type NewTent } from '../../api/places';
import { cancelTask, changeTask, createTask, type Priority, type Program, type TaskText } from '../../api/tasks';
import { changeUser, createUser, removeUser, type Post, type RoleKey } from '../../api/users';
import { byId, type Kind, type Rec, type Store } from './data';

/** Where a person works or a task stands, as deep as it was chosen. */
function postOf(r: Rec, store: Store): Post {
  const region = byId(store.region, r.region), camp = byId(store.camp, r.camp), tent = byId(store.tent, r.tent);
  return { sector: r.sector, region: region && { country: region.code, name: region.name }, camp: camp?.name, tent: tent && Number(tent.name) };
}

/** A camp and the region around it, as the backend is asked for them. */
function campOf(id: string, store: Store) { const camp = byId(store.camp, id)!, region = byId(store.region, camp.region)!; return { sector: camp.sector, region: { country: region.code, name: region.name }, number: camp.name }; }
function tentOf(r: Rec): NewTent { const [width, length] = r.size.split('×').map(Number.parseFloat); return { number: Number(r.name), name: r.name, use: r.kind as NewTent['use'], places: Number(r.cap), status: r.state as NewTent['status'], width, length }; }
const firmOf = (r: Rec): Firm => ({ name: r.name, group: Number(r.group), work: r.work ?? '', licence: r.lic ?? '', contact: r.contact, phone: r.phone, email: r.email ?? '' });
function taskOf(r: Rec, store: Store): TaskText {
  const who = byId(store.user, r.who);
  return { title: r.name, description: r.desc?.trim() ?? '', priority: r.prio as Priority, program: r.type as Program, hours: Number(r.limit), who: who && { id: who.id, name: who.name, email: who.email } };
}
const differ = (a: Rec, b: Rec, ...keys: string[]) => keys.some((k) => (a[k] ?? '') !== (b[k] ?? ''));

/** Stores the records of one form, all or none, and returns what the backend decided, first of all their ids. Only tents come several at once. Beside the fields of the record, `password` is the first password of a new person: to be shown once, never kept in the store. */
export const CREATE: Record<Kind, (recs: Rec[], store: Store) => Promise<Rec[]>> = {
  user: async ([r], store) => {
    const made = await createUser({ name: r.name, phone: r.phone, email: r.email ?? '', role: r.role as RoleKey, at: postOf(r, store) });
    return [{ id: made.user.id, name: made.user.full_name, phone: made.user.phone ?? '', email: made.user.email ?? '', password: made.temporary_password }];
  },
  task: async ([r], store) => [{ id: await createTask({ id: r.key, at: postOf(r, store), ...taskOf(r, store) }) }],
  region: async ([r]) => { const made = await createRegion({ sector: r.sector, name: r.name, country: r.code }); return [{ id: made.id, name: made.name, code: made.country_code }]; },
  camp: async ([r], store) => { const region = byId(store.region, r.region)!, made = await createCamp({ sector: r.sector, region: { country: region.code, name: region.name }, number: r.name }); return [{ id: made.id, name: made.name }]; },
  tent: async (recs, store) => {
    const ids = await createTents(campOf(recs[0].camp, store), recs.map(tentOf));
    return recs.map((r) => ({ ...r, id: ids.get(Number(r.name)) ?? r.id }));
  },
  contractor: async ([r]) => { const made = await createContractor(firmOf(r)); return [{ id: made.id, name: made.name }]; },
};

/** Changes a record. `old` is what the form was opened with; what the backend decided comes back. */
export const UPDATE: Record<Kind, (r: Rec, old: Rec, store: Store) => Promise<Partial<Rec>>> = {
  region: async (r, old) => ({ name: (await renameRegion({ sector: old.sector, country: old.code, was: old.name, name: r.name })).name }),
  camp: async (r, old, store) => ({ name: (await renameCamp(campOf(old.id, store), r.name)).name }),
  tent: async (r, old, store) => { await changeTent(campOf(old.camp, store), old.kind as NewTent['use'], tentOf(r)); return {}; },
  task: async (r, old, store) => { await changeTask(old.id, taskOf(r, store)); return {}; },
  contractor: async (r, old) => ({ name: await changeContractor({ id: old.id, name: old.name }, firmOf(r), r.on !== '0') }),
  user: (r, old, store) => changeUser({ id: old.id, name: old.name, email: old.email }, {
    ...(differ(r, old, 'name', 'phone', 'email') && { about: { name: r.name, phone: r.phone, email: r.email ?? '' } }),
    ...(differ(r, old, 'role', 'sector', 'region', 'camp', 'tent') && { work: { role: r.role as RoleKey, at: postOf(r, store) } }),
    ...(differ(r, old, 'on') && { active: r.on !== '0' }),
  }),
};
/** Takes a record away for good. A task is cancelled and an account closed, because other records still name them. */
export const REMOVE: Record<Kind, (r: Rec, store: Store) => Promise<void>> = {
  region: (r) => removeRegion({ id: r.id, sector: r.sector, country: r.code, name: r.name }),
  camp: (r, store) => removeCamp({ id: r.id, ...campOf(r.id, store) }),
  tent: (r, store) => removeTent({ id: r.id, camp: campOf(r.camp, store), number: Number(r.name) }),
  task: (r) => cancelTask(r.id),
  contractor: (r) => removeContractor({ id: r.id, name: r.name }),
  user: (r) => removeUser({ id: r.id, name: r.name, email: r.email }),
};
/** What stays as it was when the record was made: it is on the printed QR stickers, or work hangs on it. */
export const FIXED: Partial<Record<Kind, readonly string[]>> = { region: ['sector', 'code'], camp: ['sector', 'region'], tent: ['sector', 'region', 'camp', 'name'], task: ['sector', 'region', 'camp', 'tent'] };
