/** Reads the records of the control panel from the backend. */
import { dayOf, readAnnouncements } from '../../api/announcements';
import { read, readAll } from '../../api/client';
import { GROUP } from '../../api/contractors';
import { SECTOR_CODE, useOf } from '../../api/places';
import { readPlaces } from '../../api/world';
import { PRIORITY, PROGRAM } from '../../api/tasks';
import { roleOf } from '../../api/users';
import { SAMPLES, pad, planFields, settle, type Rec, type Store } from './data';

/** The backend keeps one name. For the names that the screens have always known, the Arabic one comes from there. */
const known = (kind: 'region' | 'user' | 'contractor') => new Map(SAMPLES[kind].map((r) => [r.name, r]));
const KNOWN = { region: known('region'), user: known('user'), contractor: known('contractor') };
const keyOf = (o: object, v: string) => Object.entries(o).find((x) => x[1] === v)?.[0] ?? '';

export async function loadStore(): Promise<Store> {
  const [{ sectors, regions, camps, tents }, users, firms, tasks, limits, notices] = await Promise.all([
    readPlaces(), readAll('/api/v1/users'), readAll('/api/v1/contractors'), readAll('/api/v1/tasks'), readAll('/api/v1/sla-profiles'), readAnnouncements(),
  ]);
  const profiles = await Promise.all(firms.map((c) => read('/api/v1/contractors/{id}/profile', undefined, { id: c.id })));
  const sectorOf = new Map(sectors.map((s) => [s.id, keyOf(SECTOR_CODE, s.code)])), hours = new Map(limits.map((p) => [p.id, String(p.breach_after_minutes / 60)]));
  const region: Rec[] = regions.map((r) => ({ id: r.id, sector: sectorOf.get(r.sector_id)!, code: r.country_code, name: r.name, ar: KNOWN.region.get(r.name)?.ar ?? '', at: r.center ? `${r.center.lat.toFixed(6)}, ${r.center.lng.toFixed(6)}` : '' })).sort((a, b) => a.name.localeCompare(b.name));
  const camp: Rec[] = camps.map((c) => ({ id: c.id, sector: sectorOf.get(c.sector_id)!, region: c.region_id, name: c.name, placed: c.place ? '1' : '', src: c.place?.source ?? '', ...planFields(c.plan) })).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  const campAt = new Map(camp.map((c) => [c.id, c]));
  const tent: Rec[] = tents.map((x) => {
    const c = campAt.get(x.camp_id)!, kind = useOf(x);
    // A shared tent has at least 1 in the backend, which stands for "not known".
    return { id: x.id, sector: c.sector, region: c.region, camp: c.id, name: pad(x.number), kind, size: x.width_m ? `${x.width_m} × ${x.length_m} m` : '', cap: x.max_capacity > (kind === 'pilgrim' ? 0 : 1) ? String(x.max_capacity) : '', state: x.status };
  });
  const place = (x: { sector_id?: string | null; region_id?: string | null; camp_id?: string | null; tent_id?: string | null }) => ({ sector: sectorOf.get(x.sector_id ?? '') ?? '', region: x.region_id ?? '', camp: x.camp_id ?? '', tent: x.tent_id ?? '' });
  // Whoever was deleted is closed and works nowhere. People with a role of the head office stay without one here: they are not in the lists, but tasks may name them.
  const user: Rec[] = users.filter((u) => u.status !== 'disabled' || u.assignments.length).map((u) => {
    const work = u.assignments.find((a) => roleOf(a.role_name));
    return { id: u.id, name: u.full_name, ar: KNOWN.user.get(u.full_name)?.ar ?? '', phone: u.phone ?? '', email: u.email ?? '', photo: u.photo_url ?? '', on: u.status === 'disabled' ? '0' : '1', role: work ? roleOf(work.role_name)! : '', ...place(work ?? {}) };
  }).sort((a, b) => a.name.localeCompare(b.name));
  const contractor: Rec[] = firms.map((c, i) => {
    const p = profiles[i], old = KNOWN.contractor.get(c.name);
    return { id: c.id, name: c.name, ar: old?.ar ?? '', logo: old?.id ?? '', photo: c.logo_url ?? '', group: keyOf(GROUP, p.trade_group), work: p.work, workAr: old?.work === p.work ? old.workAr : '', contact: p.contact_name, phone: p.contact_phone, email: p.contact_email, lic: p.licence_no, on: c.status === 'active' ? '1' : '0' };
  }).sort((a, b) => a.name.localeCompare(b.name));
  // What is finished or cancelled is no longer managed here; announcements have a list of their own.
  const task: Rec[] = tasks.filter((x) => x.status !== 'done' && x.status !== 'cancelled' && keyOf(PROGRAM, x.program)).map((x) => ({
    id: x.id, name: x.title, desc: x.description, type: keyOf(PROGRAM, x.program), prio: keyOf(PRIORITY, x.priority), limit: hours.get(x.sla_profile_id ?? '') ?? '', ...place(x), who: x.assignee_id ?? '',
  }));
  const notice: Rec[] = notices.map((x) => ({
    id: x.id, name: x.title, desc: x.body, urgent: x.priority === 'urgent' ? '1' : '0', to: x.sector_id ? 'place' : 'all', ...place(x), until: dayOf(x.expires_at), on: dayOf(x.published_at ?? x.created_at),
    state: x.status === 'draft' ? 'draft' : x.expires_at && Date.parse(x.expires_at) < Date.now() ? 'over' : 'published',
  })).sort((a, b) => b.on.localeCompare(a.on));
  return settle({ region, camp, tent, user, contractor, task, notice });
}
