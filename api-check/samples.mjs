/**
 * npm run samples:load: what the screens show as sample data, added to a backend where it is missing: contractors with their
 * agreements and papers, tents and people; with --work also tasks, QMS issues and announcements. The data comes from the modules of the screens
 * themselves. The regions and camps have to be there first (places:load). Nothing that exists is changed or removed, and
 * every record made is written to a list as it is made, so that they can be told apart later.
 *
 * People get a first password that is thrown away unread: nobody can sign in with these accounts.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { call, signIn } from './people.mjs';

const ROOT = join(import.meta.dirname, '..');
const PLACE = { iq: 'IRQ', my: 'MYS', sy: 'SYR', ru: 'RUS', eg: 'EGY', kg: 'KGZ', kz: 'KAZ', xk: 'XKX' };
const ROLE = { gpm: 'GPM', gm: 'Sector GM', sup: 'Region Supervisor', cm: 'Camp Manager', am: 'Amir' };
const PRIORITY = { Critical: 'urgent', High: 'high', Medium: 'normal', Low: 'low', crit: 'urgent', high: 'high', med: 'normal', low: 'low' };
const PROGRAM = { c: 'cahiziye', i: 'imtithal', q: 'quality_quantity' };
/** What a contractor looks after, in the words of the backend. One firm for each part of a tent. */
const TRADE = ['structures_hvac', 'textiles_interiors', 'catering_disposables', 'safety_hygiene'];
const PART = { as: 'tent_structure_and_insulation', ab: 'hvac', he: 'electrical_and_lighting', mw: 'water_and_sanitation', rf: 'furniture_and_fitout', ns: 'fire_and_safety', zd: 'cleaning_and_catering_support', lg: 'other' };
const PAPER = { INS: 'insurance', LIC: 'license', CR: 'commercial_registration', HSE: 'safety_cert', AGR: 'contract_pdf', SLA: 'contract_pdf' };

/** The announcements on the board of the dashboard. */
const ANNOUNCEMENTS = [
  ['Hydration stations active in all Arafat camps', 'محطات الإرواء تعمل في جميع مخيمات عرفات', 'sector'],
  ['Ministry inspection window opens in 48 h · finalize all checklists', 'تفتح نافذة تفتيش الوزارة بعد ٤٨ ساعة · أكملوا جميع القوائم', 'company'],
  ['Shift handover moved to 18:30 for the Iraq camps', 'تقديم تسليم الورديات إلى ١٨:٣٠ لمخيمات العراق', 'region'],
  ['Heat advisory · peak temperature expected 13:00–16:00', 'تنبيه حرارة · ذروة الحرارة المتوقعة ١٣:٠٠–١٦:٠٠', 'company'],
];
/** The approved issue is on no map, so it has no tent of its own: it goes to a tent of the same sector and country. */
const EXTRA_ISSUE = { 'QMS-0344': [1, '21/56', 2] };

/** The sample data, read from the modules of the screens. */
async function screens() {
  globalThis.window ??= { localStorage: { getItem: () => null, setItem: () => undefined }, addEventListener: () => undefined };
  const vite = await createServer({ root: ROOT, server: { middlewareMode: true, watch: null, ws: false }, logLevel: 'error', appType: 'custom' });
  try {
    const load = (path) => vite.ssrLoadModule(`/src/${path}`);
    const site = await load('screens/site/data.ts'), { firmsOf } = await load('screens/site/contractors.ts'), { CTR, GROUPS } = await load('screens/contractor/roster.ts');
    const { buildCompany } = await load('screens/contractor/company.ts'), { toPdf } = await load('screens/contractor/pdf.ts'), { SAMPLES } = await load('shell/control/data.ts');
    const engine = new (await load('screens/tasks/engine.ts')).TasksBoardEngine({}), { SAMPLE } = await load('screens/qms/issues.ts');
    return {
      tents: site.TENTS.filter((t) => t.camp >= 0).map((t) => ({ ...t, code: site.CAMPS[t.camp].code, grade: 'ABC'[site.CAMPS[t.camp].class - 1], eq: Object.fromEntries(site.rowsOf(t).map((r) => [r.key, r.count])), firms: firmsOf(t).map((f) => f.firm.k) })),
      contractors: await Promise.all(CTR.map(async (c, i) => {
        const group = GROUPS[c.g][0], { docs, company } = buildCompany(c, i, { grp: group, ar: false, T: (en) => en, N: (x) => x[0], D: String });
        return { ...c, group, about: company.about, services: company.services, facts: Object.fromEntries(company.facts), papers: await Promise.all(Object.values(docs).map(async (d) => ({ ...d.model, id: d.id, pdf: Buffer.from(await toPdf(d.model).arrayBuffer()) }))) };
      })),
      users: SAMPLES.user, tasks: SAMPLES.task, board: engine.state.tasks, people: engine.spData(),
      issues: SAMPLE.map((x) => ({ ...x, at: site.ISSUE_AT[x.id] ?? EXTRA_ISSUE[x.id] })),
    };
  } finally { await vite.close(); }
}

/** "31 Aug 2027" to "2027-08-31". */
const isoDay = (text) => { const t = Date.parse(`${text} UTC`); return Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10); };
const hours = (text) => Number.parseInt(text, 10);

function tentBody(t, firm) {
  const eq = t.eq, own = { number: t.number, name: String(t.number).padStart(3, '0'), status: 'planned' }, { tpl } = t;
  const bed = eq.bunk_beds ? 'Bunk beds' : eq.sofa_beds ? 'Sofa beds' : '';
  const use = {
    pilgrim: { audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: t.grade, max_capacity: t.pilgrims || undefined },
    // The catalogue has no capacity for kitchens and service tents, and the backend asks for one: 1 stands for "not known".
    kitchen: { category: 'food', public_kind: 'food', max_capacity: 1 }, dining: { category: 'food', public_kind: 'food', max_capacity: eq.seats || 1 }, service: { category: 'other', public_kind: 'other', max_capacity: 1 },
    wc: { category: 'toilet', public_kind: 'toilet', max_capacity: (eq.wc_cabins ?? 0) + (eq.wc_accessible ?? 0) || 1, accessible_slots: eq.wc_accessible },
  }[t.kind];
  const cooling = ['ac_split_24000btu', 'ac_package_60000btu', 'ac', 'hvac'].find((k) => eq[k]);
  return {
    ...own, ...(t.kind !== 'pilgrim' && { audience: 'public', service_hours: { opens_at: '00:00', closes_at: '00:00' } }), ...use,
    dimensions: { width_m: t.w, length_m: t.l, area_sqm: t.w * t.l, peak_height_m: tpl?.ridge_h ?? tpl?.wall_h ?? 0 },
    // Metres in the 3D map of the sector, not a position on the globe.
    scene_3d: { model_ref: tpl?.id ?? '', node_id: t.id, position: [t.x, 0, t.z], rotation_y_deg: Math.round(t.rot * 18000 / Math.PI) / 100 },
    structure: { fabric_spec: '', thermal_insulation_rating: '', fire_retardant_standard: '', flooring_type: eq.carpet_m2 ? 'Carpet' : '', seating_or_sleeping_type: bed },
    utilities: { hvac_system_type: { ac_split_24000btu: 'Split 24000 BTU', ac_package_60000btu: 'Package 60000 BTU' }[cooling] ?? '', hvac_unit_count: cooling && eq[cooling], electrical_outlets_count: eq.sockets_220v_usb, adjacent_restroom_block_id: '' },
    safety: { smoke_detectors_count: eq.smoke_detectors ?? 0, fire_extinguishers_count: eq.fire_extinguishers ?? 0, emergency_exits_count: eq.door },
    components: t.firms.filter((k) => PART[k]).map((k) => ({ component: PART[k], contractor_id: firm(k).id, contractor_name: firm(k).name, handover_status: 'pending' })),
  };
}

/** `session` gives a fresh token when the old one has run out. Without a storage behind the backend, photos and papers are only named; with `files` off, the papers and the issues, which need a photo, are left for later. `work` adds tasks, issues and announcements. */
export async function loadSamples(api, session, write, say = () => undefined, { files = true, work = false, note = () => undefined } = {}) {
  const data = await screens(), tally = {};
  let who = await session();
  const ask = async (method, path, body) => {
    for (let turn = 0; ; turn++) {
      const r = await call(api, method, `/api/v1/${path}`, { token: who.token, tenant: who.tenant, body }).catch((e) => ({ status: 0, body: String(e) }));
      if (r.status === 401 && turn < 3) { who = await session(); continue; }
      if (r.status === 429 && turn < 8) { await new Promise((done) => setTimeout(done, 10_000)); continue; }
      if (r.status < 200 || r.status >= 300) throw Object.assign(new Error(`${method} ${path}: ${r.status} ${JSON.stringify(r.body)}\n${JSON.stringify(body ?? '').slice(0, 600)}`), { code: r.body?.code });
      return r.body;
    }
  };
  const all = async (path) => { const out = []; for (let after = ''; ;) { const p = await ask('GET', `${path}${path.includes('?') ? '&' : '?'}limit=200${after && `&after=${after}`}`); out.push(...p.items); if (!p.next_cursor) return out; after = p.next_cursor; } };
  /** One record: left alone when it is there, otherwise made (or only counted). */
  const ensure = async (kind, key, there, make) => {
    const n = (tally[kind] ??= { there: 0, made: 0 });
    if (there) { n.there++; return there; }
    n.made++;
    if (!write) return { id: null, name: key };
    const r = await make();
    note({ kind, key, id: r.id });
    return r;
  };
  let storage = true;
  const upload = async (purpose, content_type, bytes) => {
    if (!storage) return `check/${purpose}`;
    let to;
    try { to = await ask('POST', 'media/uploads', { purpose, content_type }); } catch (e) { if (e.code !== 'media_store_disabled') throw e; storage = false; say('No storage here: files are only named.'); return `check/${purpose}`; }
    // The storage fails now and then; the same address may be used again.
    for (let turn = 0; ; turn++) {
      const r = await fetch(to.upload_url, { method: 'PUT', headers: to.headers, body: bytes }), said = await r.text();
      if (r.ok) break;
      if (r.status < 500 || turn === 4) throw new Error(`Upload to the storage: ${r.status} ${said.slice(0, 300)}`);
      await new Promise((done) => setTimeout(done, 1000 * (turn + 1)));
    }
    return to.object_key;
  };

  const seasons = await all('seasons'), season = seasons.find((s) => s.status === 'active') ?? seasons.filter((s) => s.status === 'planned').sort((a, b) => a.year - b.year)[0];
  const sectors = await all('sectors'), regions = await all('regions'), camps = await all(`camps?season_id=${season.id}`);
  const sector = ['ARF', 'MNA'].map((code) => sectors.find((s) => s.code === code));
  const regionOf = (s, land) => regions.find((r) => r.sector_id === sector[s].id && r.code === PLACE[land]);
  const campOf = (s, code) => { const c = camps.find((x) => x.sector_id === sector[s]?.id && x.number === Number(code.replace('/', ''))); if (!c) throw new Error(`Camp ${code} is missing: run places:load first.`); return c; };

  /* contractors, before the tents that name them */
  const firms = new Map(), known = await all('contractors');
  for (const c of data.contractors) {
    const no = c.code.slice(4), f = await ensure('contractors', c.n[0], known.find((x) => x.name === c.n[0]), async () => {
      const r = await ask('POST', 'contractors', { name: c.n[0], status: 'active' });
      await ask('PUT', `contractors/${r.id}/profile`, {
        legal_name: c.co[0], registration_no: `4030${no}27`, tax_id: `3000${no}1700003`, contact_name: c.lead[0], contact_email: `info@${c.k}-contracting.example`, contact_phone: c.ph, address: c.facts.Address,
        trade_group: TRADE[c.g], work: c.spec[0], licence_no: c.lic,
        notes: [`${c.co[1]} (${c.n[1]})`, c.about, `Group: ${c.group}. Work: ${c.spec[0]} (${c.spec[1]}). Services: ${c.services.join(', ')}.`, `Code ${c.code}, licence ${c.lic}, founded ${c.facts.Founded}. Lead: ${c.lead[0]} (${c.lead[1]}), ${c.title[0]}.`].join('\n'),
      });
      return r;
    });
    firms.set(c.k, f);
    const contracts = f.id ? await all(`contractors/${f.id}/contracts`) : [], papers = f.id ? await all(`contractors/${f.id}/documents`) : [];
    for (const p of c.papers) {
      const field = Object.fromEntries(p.fields), [type, year] = p.id.split('-');
      if (type === 'AGR' || type === 'SLA') await ensure('contracts', p.id, contracts.find((x) => x.contract_no === p.id), () => ask('POST', `contractors/${f.id}/contracts`, {
        season_id: Number(year) === season.year ? season.id : null, contract_no: p.id, title: p.title, status: field.Status === 'Active' ? 'active' : 'expired',
        starts_on: `${year - 1}-${type === 'AGR' ? '09' : '10'}-01`, ends_on: isoDay(field['Valid until']), value_amount: Number(field['Agreement value'].replace(/\D/g, '')), currency: 'SAR', scope_summary: p.notes.join(' '),
      }));
      if (!files) continue;
      const title = `${p.title} (${p.id})`;
      await ensure('papers', p.id, papers.find((x) => x.title === title), async () => ask('POST', `contractors/${f.id}/documents`, { kind: PAPER[type] ?? 'other', title, object_key: await upload('document', 'application/pdf', p.pdf), content_type: 'application/pdf', expires_on: isoDay(field['Valid until']) }));
    }
  }
  say('contractors');

  /* tents, camp by camp */
  const tentsIn = new Map(), groups = Map.groupBy(data.tents, (t) => `${t.sector}:${t.code}`);
  for (const [key, list] of groups) {
    const camp = campOf(list[0].sector, list[0].code), there = await all(`tents?camp_id=${camp.id}`), numbers = new Set(there.map((t) => t.number)), missing = list.filter((t) => !numbers.has(t.number)), n = (tally.tents ??= { there: 0, made: 0 });
    n.there += list.length - missing.length; n.made += missing.length;
    if (write && missing.length) {
      await ask('POST', `camps/${camp.id}/tents/import`, { tents: missing.map((t) => tentBody(t, (k) => firms.get(k))) });
      const now = await all(`tents?camp_id=${camp.id}`);
      for (const t of now) if (!numbers.has(t.number)) note({ kind: 'tents', key: t.code, id: t.id });
      there.splice(0, there.length, ...now);
    }
    tentsIn.set(key, there);
    if (tentsIn.size % 10 === 0) say(`tents of ${tentsIn.size} camps`);
  }
  const tentOf = (s, code, number) => tentsIn.get(`${s}:${code}`)?.find((t) => t.number === number);

  /* people */
  const roles = await all('roles'), accounts = await all('users'), people = new Map();
  const sectorOf = (r) => (r.sector === 'Mina' ? 1 : 0), codeOf = (id) => id.split(':')[1];
  const place = (u) => {
    const s = sectorOf(u);
    if (u.role === 'gpm') return [null, null];
    if (u.role === 'gm') return ['sector', sector[s].id];
    if (u.role === 'sup') return ['region', regionOf(s, codeOf(u.region))?.id];
    return ['camp', campOf(s, codeOf(u.camp)).id];
  };
  const boss = data.people.find((p) => p.g === 'gpm');
  for (const u of [{ id: boss.id, name: boss.name, role: 'gpm', on: '1', phone: null, email: 'abdulaziz.alrashidi@example.com' }, ...data.users]) {
    // An amir leads tents; the panel only knows the camp, so it is the first pilgrim tent of it.
    const scope_id = u.role === 'am' ? tentsIn.get(`${sectorOf(u)}:${codeOf(u.camp)}`).filter((t) => t.audience === 'private').sort((a, b) => a.number - b.number)[0]?.id ?? null : place(u)[1];
    const r = await ensure('people', u.id, accounts.find((x) => x.email === u.email), async () => {
      const { user } = await ask('POST', 'users', { full_name: u.name, email: u.email, phone: u.phone?.replace(/ /g, '') ?? null, assignments: [{ role_id: roles.find((x) => x.name === ROLE[u.role]).id, scope_id }] });
      if (u.on === '0') await ask('POST', `users/${user.id}/disable`);
      return user;
    });
    people.set(u.id, { ...u, account: r.id });
  }
  say('people');
  if (!work) return { season: season.name, tally };

  /* tasks: those of the control panel first, which stand on real places; the others stand where their person works */
  const profiles = await all('sla-profiles'), limits = new Map(), tasks = new Map((await all('tasks')).map((t) => [t.external_code, t]));
  const limit = async (h) => {
    if (!limits.has(h)) limits.set(h, await ensure('time limits', `${h} h`, profiles.find((p) => p.name === `${h} h`), () => ask('POST', 'sla-profiles', { name: `${h} h`, warn_after_minutes: h * 45, breach_after_minutes: h * 60, escalation_ladder: [] })));
    return limits.get(h).id;
  };
  const wanted = new Map(), onBoard = new Map(data.board.map((t) => [t.id, t])), status = new Map();
  for (const p of data.people) for (const t of p.tasks) if (!status.has(t.id)) status.set(t.id, t.status);
  for (const t of data.board) status.set(t.id, { D: 'Done', B: 'Blocked', N: 'Opened' }[/^(.)\1*$/.exec(t.spec)?.[1]] ?? 'In Progress');
  for (const t of data.tasks) {
    const s = sectorOf(t), number = Number(t.tent.split(':')[2]), code = codeOf(t.camp), tent = number && tentOf(s, code, number);
    wanted.set(t.id, { title: t.name, ar: t.ar, desc: t.desc || onBoard.get(t.id)?.desc, type: t.type, prio: t.prio, hours: Number(t.limit), who: t.who, at: tent ? ['tent', tent.id] : ['camp', campOf(s, code).id] });
  }
  for (const p of data.people) for (const t of p.tasks) {
    if (wanted.has(t.id)) continue;
    const u = people.get(p.id), number = Number(/Tent (\d+)/.exec(t.loc ?? '')?.[1]), tent = number && u.camp && tentOf(sectorOf(u), codeOf(u.camp), number);
    wanted.set(t.id, { title: t.title, desc: t.desc || onBoard.get(t.id)?.desc, type: t.trk, prio: t.pri ?? onBoard.get(t.id)?.prio ?? 'med', hours: hours(t.sla), who: p.id, at: tent ? ['tent', tent.id] : place(u) });
  }
  const names = new Map(data.users.map((u) => [u.name, u.id])), type = { 'T-2033': 'c', 'T-2030': 'i', 'T-2029': 'q', 'T-2027': 'q' };
  for (const t of data.board) if (!wanted.has(t.id)) { const who = names.get(t.who) ?? 'EMP-3021'; wanted.set(t.id, { title: t.title, desc: t.desc, type: type[t.id], prio: t.prio, hours: hours(t.sla), who, at: place(people.get(who)) }); }
  for (const [code, t] of wanted) await ensure('tasks', code, tasks.get(code), async () => {
    const state = status.get(code), reason = onBoard.get(code)?.reason;
    const r = await ask('POST', 'tasks', {
      title: t.title, description: [t.desc, t.ar, state === 'Blocked' && `Blocked: ${reason ?? 'waiting for a decision.'}`, state === 'Done' && 'Reported as done, not yet verified.'].filter(Boolean).join('\n'),
      priority: PRIORITY[t.prio], program: PROGRAM[t.type], external_code: code, scope_kind: t.at[0] ?? undefined, scope_id: t.at[1], sla_profile_id: await limit(t.hours), assignee_id: people.get(t.who).account,
    });
    if (state !== 'Opened') await ask('POST', `tasks/${r.id}/start`);
    return r;
  });
  say('tasks');

  /* QMS issues, on the tents where the maps show them */
  const issues = await all('qms/issues');
  for (const x of files ? data.issues : []) await ensure('issues', x.id, issues.find((i) => i.description.startsWith(`${x.id}\n`)), async () => {
    const photos = [];
    for (const file of [x.before, x.after].filter(Boolean)) photos.push({ object_key: await upload('photo', 'image/webp', readFileSync(join(ROOT, 'public', file))), content_type: 'image/webp' });
    const r = await ask('POST', 'qms/issues', {
      title: x.title[0], severity: x.priority === 'medium' ? 'normal' : x.priority, scope_kind: 'tent', scope_id: tentOf(...x.at).id, photos,
      description: [x.id, x.report[0], `${x.title[1]}: ${x.report[1]}`, `Category: ${x.category[0]}. Contractor: ${x.contractor[0]}.`, ...x.log.filter((e) => e.note).map((e) => `${e.by[0]}, ${e.action}: ${e.note[0]}`)].join('\n'),
    });
    // "In review" is resolved and waiting to be closed. The backend has no "blocked": such an issue stays acknowledged.
    for (const step of { awaiting: ['acknowledge', 'start', 'resolve'], approved: ['acknowledge', 'start', 'resolve', 'close'], returned: ['acknowledge', 'start'], blocked: ['acknowledge'] }[x.status]) await ask('POST', `qms/issues/${r.id}/${step}`);
    return r;
  });
  say('issues');

  /* announcements stay drafts: publishing one reaches people */
  const notices = await all('announcements');
  for (const [title, ar, scope_kind] of ANNOUNCEMENTS) await ensure('announcements', title, notices.find((a) => a.title === title), () => ask('POST', 'announcements', { title, body: `${title}\n${ar}`, priority: 'normal', scope_kind, sector_id: scope_kind === 'company' ? null : sector[0].id, region_id: scope_kind === 'region' ? regionOf(0, 'iq').id : null, publish: false }));
  return { season: season.name, tally };
}

if (process.argv[1] === import.meta.filename) {
  const { HAJJ_API: api, HAJJ_USER: user, HAJJ_PASSWORD: password, HAJJ_TENANT: tenant = 'emaar', HAJJ_LIST: list = 'samples-made.jsonl' } = process.env, write = process.argv.includes('--write');
  if (!api || !user || !password) { console.error('Set HAJJ_API, HAJJ_USER and HAJJ_PASSWORD.'); process.exit(1); }
  const r = await loadSamples(api, async () => ({ tenant, token: await signIn(api, tenant, user, password) }), write, console.log, { files: !process.argv.includes('--no-files'), work: process.argv.includes('--work'), note: (x) => appendFileSync(list, `${JSON.stringify(x)}\n`) });
  console.log(r.season); console.table(r.tally);
  if (!write) console.log('"made" is what is missing. Nothing was written; add -- --write.');
}
