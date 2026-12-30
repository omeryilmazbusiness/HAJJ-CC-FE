/** How the backend keeps the records of the control panel. */
import { changeAnnouncement, createAnnouncement, dayOf, publishAnnouncement, takeDown, type Notice, type Reach } from '../../api/announcements';
import { changeContractor, createContractor, removeContractor, type Firm } from '../../api/contractors';
import { changeTent, createCamp, createRegion, createTents, removeCamp, removeRegion, removeTent, renameCamp, renameRegion, sectorId, setPlan, type CampPlan, type NewTent } from '../../api/places';
import { cancelTask, changeTask, createTask, type Priority, type Program, type TaskText } from '../../api/tasks';
import { changeUser, createUser, removeUser, type RoleKey, type Work } from '../../api/users';
import { PLAN, planFields, type Kind, type Rec } from './data';

/** The deepest place that was chosen. */
async function placeOf(r: Rec) {
  for (const scope_kind of ['tent', 'camp', 'region'] as const) if (r[scope_kind]) return { scope_kind, scope_id: r[scope_kind] };
  return { scope_kind: 'sector' as const, scope_id: await sectorId(r.sector) };
}
/** Only an Amir leads a tent. */
const workOf = async (r: Rec): Promise<Work> => ({ role: r.role as RoleKey, at: (await placeOf(r)).scope_id });
function tentOf(r: Rec): NewTent { const [width, length] = r.size.split('×').map(Number.parseFloat); return { number: Number(r.name), name: r.name, use: r.kind as NewTent['use'], places: Number(r.cap), status: r.state as NewTent['status'], width, length }; }
const firmOf = (r: Rec): Firm => ({ name: r.name, group: Number(r.group), work: r.work ?? '', licence: r.lic ?? '', contact: r.contact, phone: r.phone, email: r.email ?? '' });
const taskOf = (r: Rec): TaskText => ({ title: r.name, description: r.desc?.trim() ?? '', priority: r.prio as Priority, program: r.type as Program, hours: Number(r.limit), who: r.who || undefined });
const noticeOf = (r: Rec): Notice => ({ title: r.name, body: r.desc.trim(), urgent: r.urgent === '1', until: r.until ?? '' });
async function reachOf(r: Rec): Promise<Reach> {
  if (r.to !== 'place') return { scope_kind: 'company' };
  const scope_kind = r.camp ? 'camp' as const : r.region ? 'region' as const : 'sector' as const;
  return { scope_kind, sector_id: await sectorId(r.sector), ...(r.region && { region_id: r.region }), ...(r.camp && { camp_id: r.camp }) };
}
const planOf = (r: Rec): CampPlan => ({
  pilgrims: +(r.pilgrims || 0), official_places: +(r.official_places || 0), package_class: +(r.package_class || 0), ground_m2: +(r.ground_m2 || 0), square: r.square ?? '',
  transport: (r.transport ?? '') as CampPlan['transport'], built_by: (r.built_by ?? '') as CampPlan['built_by'], handover_paper: r.handover_paper === '1',
});
const today = () => dayOf(new Date().toISOString());
const differ = (a: Rec, b: Rec, ...keys: string[]) => keys.some((k) => (a[k] ?? '') !== (b[k] ?? ''));

/** Stores the records of one form, all or none, and returns what the backend decided, first of all their ids. Only tents come several at once. Beside the fields of the record, `password` is the first password of a new person: to be shown once, never kept in the store. */
export const CREATE: Record<Kind, (recs: Rec[]) => Promise<Rec[]>> = {
  user: async ([r]) => {
    const made = await createUser({ name: r.name, phone: r.phone, email: r.email ?? '', work: await workOf(r) });
    return [{ id: made.user.id, name: made.user.full_name, phone: made.user.phone ?? '', email: made.user.email ?? '', password: made.temporary_password }];
  },
  task: async ([r]) => [{ id: await createTask({ id: r.key, at: await placeOf(r), ...taskOf(r) }) }],
  region: async ([r]) => { const made = await createRegion({ sector: r.sector, name: r.name, country: r.code }); return [{ id: made.id, name: made.name, code: made.country_code }]; },
  camp: async ([r]) => { const made = await createCamp(r.region, r.name, planOf(r)); return [{ id: made.id, name: made.name }]; },
  tent: async (recs) => {
    const ids = await createTents(recs[0].camp, recs.map(tentOf));
    return recs.map((r) => ({ ...r, id: ids.get(Number(r.name)) ?? r.id }));
  },
  notice: async ([r]) => [{ id: (await createAnnouncement(noticeOf(r), await reachOf(r), r.state === 'published')).id, on: today() }],
  contractor: async ([r]) => { const made = await createContractor(firmOf(r)); return [{ id: made.id, name: made.name }]; },
};

/** Changes a record. `old` is what the form was opened with; what the backend decided comes back. */
export const UPDATE: Record<Kind, (r: Rec, old: Rec) => Promise<Partial<Rec>>> = {
  region: async (r) => ({ name: (await renameRegion(r.id, r.name)).name }),
  camp: async (r, old) => {
    const name = differ(r, old, 'name') ? (await renameCamp(r.id, r.name)).name : r.name;
    return differ(r, old, ...PLAN) ? { name, ...planFields((await setPlan(r.id, planOf(r))).plan) } : { name };
  },
  tent: async (r, old) => { await changeTent(r.id, old.kind as NewTent['use'], tentOf(r)); return {}; },
  task: async (r) => { await changeTask(r.id, taskOf(r)); return {}; },
  // Changed first, then published: what has gone out can no longer be changed.
  notice: async (r, old) => {
    if (differ(r, old, 'name', 'desc', 'urgent', 'until')) await changeAnnouncement(r.id, noticeOf(r));
    if (r.state === 'published' && old.state === 'draft') { await publishAnnouncement(r.id); return { on: today() }; }
    return {};
  },
  contractor: async (r) => ({ name: await changeContractor(r.id, firmOf(r), r.on !== '0') }),
  user: async (r, old) => changeUser({ id: r.id, name: old.name }, {
    ...(differ(r, old, 'name', 'phone', 'email') && { about: { name: r.name, phone: r.phone, email: r.email ?? '' } }),
    ...(differ(r, old, 'role', 'sector', 'region', 'camp', 'tent') && { work: await workOf(r) }),
    ...(differ(r, old, 'on') && { active: r.on !== '0' }),
  }),
};
/** Takes a record away for good. A task is cancelled and an account closed, because other records still name them. */
export const REMOVE: Record<Kind, (id: string) => Promise<void>> = { region: removeRegion, camp: removeCamp, tent: removeTent, task: cancelTask, contractor: removeContractor, user: removeUser, notice: takeDown };
/** What stays as it was when the record was made: it is on the printed QR stickers, or work hangs on it. */
export const FIXED: Partial<Record<Kind, readonly string[]>> = { region: ['sector', 'code'], camp: ['sector', 'region'], tent: ['sector', 'region', 'camp', 'name'], task: ['sector', 'region', 'camp', 'tent'], notice: ['to', 'sector', 'region', 'camp'] };
