/** The control panel behind the HAJJ 360 mark: four widgets, and in each of them the list, the form and the removal of its records. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CompanyLogo, hasLogo } from '../../screens/contractor/logos';
import { FLAG_URL } from '../../dashboard/assets';
import { explain } from '../../api/problems';
import { GpmIcon, type IconName } from '../icons';
import { Soft } from '../Soft';
import { Photo, PhotoButtons } from '../../components/Photo';
import { RadarLoader } from '../../components/RadarLoader';
import { BUILDERS, BUSES, CLASSES, GROUP_OPTS, LIMITS, NOTICES, PLAN_NUMBERS, PRIOS, ROLES, SECTORS, SIZES, STATES, TENT_KINDS, TYPES, byId, inside, pad, settle, type Kind, type Option, type Rec, type Sector, type Store, type Text } from './data';
import { Readers } from './Readers';
import { dayOf } from '../../api/announcements';
import { newPassword } from '../../api/users';
import { faceOf, logoOf, removeLogo, removePhoto, sendLogo, sendPhoto } from '../../api/photo';
import { loadStore } from './load';
import { CREATE, FIXED, REMOVE, UPDATE } from './remote';
import { PlaceWindow, type PlaceAsk, type Stored } from '../../screens/place/PlaceWindow';
import { onAsked, takeAsked, tellChanged } from './ask';
import './controlPanel.css';

export interface View { at: 'home' | 'list' | 'form' | 'added'; kind: Kind; /** Record shown; none for a new one. */ id?: string; /** The person was there before: the password is a new one. */ again?: boolean }
type Draft = Record<string, string>;
const HOME: View = { at: 'home', kind: 'user' };
const tint = (c?: string) => ({ '--c': c }) as CSSProperties;
const EMPTY: Store = { user: [], task: [], region: [], camp: [], tent: [], contractor: [], notice: [] };
/** The place that the lists show: the same as before, or the first one that there is. */
function placeIn(s: Store, f: Draft): Draft {
  const region = s.region.find((r) => r.id === f.region) ?? s.region.find((r) => r.sector === f.sector), camp = s.camp.find((c) => c.id === f.camp && c.region === region?.id) ?? s.camp.find((c) => c.region === region?.id);
  return { sector: f.sector, region: region?.id ?? '', camp: camp?.id ?? '' };
}
/** What a removal means, before it is confirmed. */
const GONE: Record<Kind, Text> = {
  region: ['Its QR code stops working. This cannot be undone.', 'سيتوقف رمز QR الخاص بها. لا يمكن التراجع عن ذلك.'],
  camp: ['Its QR code stops working. This cannot be undone.', 'سيتوقف رمز QR الخاص به. لا يمكن التراجع عن ذلك.'],
  tent: ['The things in it and all its QR codes go with it. This cannot be undone.', 'ستُحذف معها محتوياتها وجميع رموز QR الخاصة بها. لا يمكن التراجع عن ذلك.'],
  contractor: ['Its agreements and papers go with it. This cannot be undone.', 'ستُحذف معه عقوده ومستنداته. لا يمكن التراجع عن ذلك.'],
  user: ['This person can no longer sign in.', 'لن يتمكن هذا الشخص من تسجيل الدخول بعد ذلك.'],
  task: ['', ''],
  notice: ['Nobody sees it any more. This cannot be undone.', 'لن يراه أحد بعد ذلك. لا يمكن التراجع عن ذلك.'],
};
const TO: Option[] = [{ k: 'all', n: ['Everyone', 'الجميع'] }, { k: 'place', n: ['One place', 'مكان واحد'] }];
const URGENT: Option[] = [{ k: '0', n: ['Normal', 'عادية'] }, { k: '1', n: ['Urgent', 'عاجلة'], c: '#FB7185' }];
/** Every screen mounts its own header, and this panel with it: what was changed or half filled in is kept here meanwhile. */
const kept: { store: Store; trail: View[]; draft: Draft; filter: Draft; /** Read from the backend at least once. */ read: boolean; /** Counts what was stored here, so that an older answer does not undo it on the screen. */ turn: number; /** The picture chosen in the form for a new record. */ picked?: Blob } = { store: EMPTY, trail: [HOME], draft: {}, filter: { sector: 'Arafat', region: '', camp: '' }, read: false, turn: 0 };
const enDigits = (s: string) => s.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x)));
const arDigits = (s: string) => s.replace(/,/g, '٬').replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]);

const NAMES: Record<Kind, { one: Text; many: Text; add: Text }> = {
  user: { one: ['User', 'المستخدم'], many: ['Users', 'المستخدمون'], add: ['New user', 'مستخدم جديد'] },
  task: { one: ['Task', 'المهمة'], many: ['Tasks', 'المهام'], add: ['New task', 'مهمة جديدة'] },
  region: { one: ['Region', 'المنطقة'], many: ['Regions', 'المناطق'], add: ['New region', 'منطقة جديدة'] },
  camp: { one: ['Camp', 'المخيم'], many: ['Camps', 'المخيمات'], add: ['New camp', 'مخيم جديد'] },
  tent: { one: ['Tent', 'الخيمة'], many: ['Tents', 'الخيام'], add: ['New tent', 'خيمة جديدة'] },
  contractor: { one: ['Contractor', 'المقاول'], many: ['Contractors', 'المقاولون'], add: ['New contractor', 'مقاول جديد'] },
  notice: { one: ['Announcement', 'الإعلان'], many: ['Announcements', 'الإعلانات'], add: ['New announcement', 'إعلان جديد'] },
};
const PAPER: Option[] = [{ k: '1', n: ['Found', 'موجود'] }, { k: '', n: ['Not found', 'غير موجود'] }];
const PLACES: { kind: 'region' | 'camp' | 'tent'; icon: IconName }[] = [{ kind: 'region', icon: 'region' }, { kind: 'camp', icon: 'mina' }, { kind: 'tent', icon: 'camp' }];

/** The insignia of a role, as in the personnel tree. */
export function Rank({ k, size = 26 }: { k: string; size?: number }) {
  const star = (cx: number, r: number) => 'M' + Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.42 : r; return `${(cx + q * Math.cos(a)).toFixed(1)} ${(13 + q * Math.sin(a)).toFixed(1)}`; }).join('L') + 'z';
  const d = k === 'gm' ? star(9, 7) + star(22, 7) + star(35, 7) : k === 'sup' ? star(14, 8) + star(30, 8) : star(22, 10);
  return <svg width={size} height={(size * 26) / 44} viewBox="0 0 44 26" aria-hidden="true">{k === 'am' ? <path d="M9 5l13 7 13-7M9 14l13 7 13-7" fill="none" stroke="currentColor" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round" /> : <path d={d} fill="currentColor" />}</svg>;
}
const Mark = ({ o, size = 24 }: { o: Option; size?: number }) => (o.rank ? <Rank k={o.rank} size={size + 6} /> : o.icon ? <GpmIcon name={o.icon} size={size} /> : o.flag ? <Flag code={o.flag} /> : o.c ? <i className="cp-dot" /> : null);
const Flag = ({ code }: { code: string }) => { const src = FLAG_URL[code.toLowerCase()]; return <span className="cp-flag">{src ? <img src={src} alt="" /> : code}</span>; };

export interface ControlPanelProps { open: boolean; lang: 'en' | 'ar'; onClose: () => void }

export function ControlPanel({ open, lang, onClose }: ControlPanelProps) {
  const ar = lang === 'ar', t = (x: Text) => x[ar ? 1 : 0], T = (en: string, a: string) => (ar ? a : en), D = (s: string | number) => (ar ? arDigits(String(s)) : String(s));
  const [store, setStore] = useState(kept.store);
  const [trail, setTrail] = useState(kept.trail);
  const [draft, setDraft] = useState(kept.draft);
  const [pick, setPick] = useState('');
  const [missing, setMissing] = useState(false);
  const [ask, setAsk] = useState(false);
  /** An announcement goes out only after a second press. */
  const [launch, setLaunch] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(kept.filter);
  const [toast, setToast] = useState('');
  /** The backend is storing a new record; `fault` is why it did not. */
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<Text | null>(null);
  /** The first password of the person just added, until "Done". It is nowhere else. */
  const [secret, setSecret] = useState('');
  const [back, setBack] = useState(false);
  const [state, setState] = useState<'ready' | 'loading' | Text>(kept.read ? 'ready' : 'loading');
  /** The place editor over the screen. `then` makes a camp in the region that is stored first. */
  const [desk, setDesk] = useState<(PlaceAsk & { then?: boolean }) | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const view = trail[trail.length - 1], { kind } = view;
  useEffect(() => { Object.assign(kept, { store, trail, draft, filter }); }, [store, trail, draft, filter]);
  const trailNow = useRef(trail);
  useEffect(() => { trailNow.current = trail; }, [trail]);

  // An unfinished form is still there when the panel opens again; anything else starts from the widgets.
  const was = useRef(false);
  useEffect(() => {
    if (open && !was.current && view.at !== 'form' && !secret) { setTrail([HOME]); setBack(false); }
    was.current = open;
  }, [open, view.at, secret]);
  useEffect(() => { if (open) box.current?.focus({ preventScroll: true }); }, [open, trail]);
  /** A screen may ask for an empty form. One that is half filled in stays. */
  const answer = useRef(() => {});
  useEffect(() => { answer.current = () => { const k = takeAsked(); if (!k || secret || (view.at === 'form' && !view.id && kind === k)) return; setTrail([HOME, { at: 'list', kind: k }]); add(k); }; });
  useEffect(() => { if (open) { answer.current(); return onAsked(() => answer.current()); } }, [open]);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 7000);
    return () => window.clearTimeout(id);
  }, [toast]);

  /** What others have changed meanwhile is there each time the panel opens. The records of the last time are shown until it comes. */
  const load = useRef(async () => {
    if (!kept.read) setState('loading');
    try {
      let turn: number, next: Store;
      do { turn = kept.turn; next = await loadStore(); } while (turn !== kept.turn);
      const { trail: open } = kept, at = open[open.length - 1];
      kept.store = next; kept.read = true; setStore(next); setFilter((f) => placeIn(next, f)); setState('ready');
      if (open.some((v) => v.id && !byId(next[v.kind], v.id)) && at.at !== 'added') { setTrail([HOME]); setDraft({}); }
    } catch (e) { if (!kept.read) setState(explain(e, ['The data did not load. Try again.', 'لم يتم تحميل البيانات. حاول مرة أخرى.'])); }
  });
  useEffect(() => { if (open) void load.current(); }, [open]);
  const clear = () => { setPick(''); setMissing(false); setAsk(false); setLaunch(false); setQuery(''); setFault(null); };
  const go = (v: View, d: Draft = {}) => { clear(); setBack(false); setToast(''); setDraft(v.id ? { ...byId(store[v.kind], v.id), ...d } : d); setTrail((x) => [...x, v]); };
  const leave = () => {
    clear(); setSecret(''); setBack(true);
    const next = trail.slice(0, -1), to = next[next.length - 1];
    // From the new password it goes back to the form as it was left.
    if (to.at === 'form' && to.id && !view.again) setDraft({ ...byId(store[to.kind], to.id) });
    setTrail(next);
  };
  const add = (k: Kind, d: Draft = {}) => {
    if (k === 'region' || k === 'camp') { setToast(''); setDesk({ kind: k, sector: filter.sector, region: k === 'camp' ? filter.region : undefined }); return; }
    const place = k === 'tent' ? tentIn(filter.camp) : {};
    go({ at: 'form', kind: k }, { ...place, ...(k === 'task' ? { prio: 'Medium', limit: '24', key: crypto.randomUUID() } : {}), ...(k === 'notice' ? { to: 'all', urgent: '0', state: 'draft' } : {}), ...d });
  };
  /** The place editor has closed. What it stored is read again. */
  const landed = async (stored?: Stored) => {
    const from = desk; setDesk(null);
    if (!stored || !from) return;
    kept.turn++; tellChanged(); await load.current();
    const r = byId(kept.store[from.kind], stored.id);
    if (r) setFilter((f) => (from.kind === 'region' ? { ...f, sector: r.sector, region: r.id, camp: '' } : { ...f, sector: r.sector, region: r.region, camp: r.id }));
    if (r && view.at === 'form' && view.kind === from.kind && view.id === r.id) setDraft((d) => ({ ...d, ...(from.kind === 'region' ? { name: r.name, at: r.at } : { placed: r.placed, src: r.src }) }));
    setToast(t(stored.text));
    if (from.then && r) { setDesk({ kind: 'camp', sector: r.sector, region: r.id }); return; }
    if (!from.id) { clear(); setBack(false); setTrail([HOME, { at: 'list', kind: from.kind }]); }
  };
  const stepBack = () => {
    // The editor listens for itself.
    if (desk) return;
    if (ask) setAsk(false); else if (launch) setLaunch(false); else if (pick) setPick(''); else if (trail.length > 1) leave(); else onClose();
  };
  // On the document, because a pressed button that disappears takes the focus with it.
  const escape = useRef(stepBack);
  useEffect(() => { escape.current = stepBack; });
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') escape.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Names of records
  const name = (r?: Rec) => (r ? (ar && r.ar) || r.name : '');
  const opt = (l: Option[], k?: string) => l.find((o) => o.k === k);
  const regionName = (id: string) => name(byId(store.region, id));
  const campName = (id: string) => { const c = byId(store.camp, id); return c ? T(`Camp ${c.name}`, `مخيم ${D(c.name)}`) : ''; };
  const tentName = (r?: Rec) => (r ? T(`Tent ${r.name}`, `خيمة ${D(r.name)}`) : '');
  const sectorName = (s: string) => t(opt(SECTORS, s)?.n ?? ['', '']);
  const placeOf = (r: Rec) => [r.tent && tentName(byId(store.tent, r.tent)), r.camp ? campName(r.camp) : r.region ? regionName(r.region) : '', sectorName(r.sector)].filter(Boolean).join(' · ');
  const label = (k: Kind, r: Rec) => (k === 'camp' ? T(`Camp ${r.name}`, `مخيم ${D(r.name)}`) : k === 'tent' ? tentName(r) : name(r));
  /** The next free number in a camp, with the tent that is most common there. */
  function tentIn(id: string): Draft {
    const c = byId(store.camp, id), l = store.tent.filter((x) => x.camp === id), like = l.find((x) => x.kind === 'pilgrim');
    if (!c) return {};
    return { sector: c.sector, region: c.region, camp: id, name: pad(Math.max(0, ...l.map((x) => +x.name)) + 1), kind: 'pilgrim', size: like?.size ?? SIZES[c.sector as Sector][0].k, cap: like?.cap ?? '', state: 'planned', count: '1' };
  }

  const noticeFor = (r: Rec) => (r.to === 'place' ? placeOf(r) : T('Everyone', 'الجميع'));
  const day = (iso: string) => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString(ar ? 'ar-u-nu-arab-ca-gregory' : 'en-GB', { day: 'numeric', month: 'short' }) : '');

  // Changing a value also clears what depended on it.
  const set = (k: string, v: string) => { setFault(null); setDraft((d) => {
    const n: Draft = { ...d, [k]: v };
    if (k === 'sector' && d.sector !== v) { n.region = n.camp = n.tent = n.who = ''; if (kind === 'tent') n.size = SIZES[v as Sector][0].k; }
    if (k === 'region' && d.region !== v) n.camp = n.tent = '';
    if (k === 'camp' && d.camp !== v) { n.tent = ''; if (kind === 'tent') return { ...n, ...tentIn(v) }; }
    return n;
  }); };
  /** How many tents are added at once. */
  const many = kind === 'tent' && !view.id ? Math.max(1, +draft.count || 1) : 1;
  const deep = draft.role === 'gm' ? 0 : draft.role === 'sup' ? 1 : 2;
  /** An Amir leads one tent. */
  const leads = kind === 'user' && draft.role === 'am';
  const NEEDS: Record<Kind, string[]> = {
    user: ['name', 'phone', 'role', ...(draft.role ? ['sector', 'region', 'camp'].slice(0, deep + 1) : []), ...(leads ? ['tent'] : [])],
    task: ['name', 'type', 'sector'], region: ['name', 'code', 'sector'], camp: ['name', 'region'], tent: ['camp', 'name', 'kind'], contractor: ['name', 'group', 'contact', 'phone'],
    notice: ['name', 'desc', ...(draft.to === 'place' ? ['sector'] : [])],
  };
  /** What is wrong with a value, once the person has tried to save. */
  const wrong = (k: string): Text | null => {
    const v = draft[k]?.trim() ?? '', others = store[kind].filter((r) => r.id !== view.id);
    if (!v) return !NEEDS[kind].includes(k) ? null : k === 'role' ? ['Choose a role', 'اختر دورًا'] : k === 'type' ? ['Choose a type', 'اختر نوعًا'] : k === 'group' ? ['Choose a group', 'اختر مجموعة'] : ['Fill this in', 'هذا الحقل مطلوب'];
    if (k === 'phone' && !/^\+?[\d ()-]*$/.test(v)) return ['Digits only', 'أرقام فقط'];
    if (k === 'phone' && v.replace(/\D/g, '').length < 7) return ['This number is too short', 'هذا الرقم قصير جدًا'];
    if (kind === 'user' && k === 'phone' && !/^(\+|00)[1-9]/.test(v)) return ['Start with the country code, such as +966', 'ابدأ برمز الدولة، مثل ‎+966'];
    if (k === 'email' && !/^\S+@\S+\.\S+$/.test(v)) return ['This is not an email address', 'هذا ليس بريدًا إلكترونيًا'];
    if (k === 'until' && v < dayOf(new Date().toISOString())) return ['This day is over', 'هذا اليوم انتهى'];
    if (k === 'code' && !/^[A-Z]{2}$/.test(v)) return ['Two letters, such as TR', 'حرفان لاتينيان مثل TR'];
    if (k === 'code' && others.some((r) => r.sector === draft.sector && r.code === v)) return ['This sector already has this country', 'هذه الدولة موجودة في هذا القطاع'];
    if (kind === 'camp' && k === 'name') {
      if (!/^\d+(\/\d+)?$/.test(v)) return ['A number such as 7 or 7/56', 'رقم مثل 7 أو 7/56'];
      if (others.some((r) => r.sector === draft.sector && r.name === v)) return ['This number is already taken', 'هذا الرقم مستخدم'];
      const was = byId(store.camp, view.id ?? '')?.name;
      if (was && was.replace('/', '') !== v.replace('/', '')) return ['The digits are on the printed QR codes, so they cannot change', 'الأرقام مطبوعة على رموز QR، لذلك لا يمكن تغييرها'];
    }
    if (kind === 'tent' && k === 'name') {
      const from = Number(v), to = from + many - 1;
      if (!/^\d+$/.test(v) || from < 1 || to > 9999) return ['A number from 1 to 9999', 'رقم من ١ إلى ٩٩٩٩'];
      const hit = others.find((r) => r.camp === draft.camp && +r.name >= from && +r.name <= to);
      if (hit) return [`Number ${hit.name} is already taken`, `الرقم ${arDigits(hit.name)} مستخدم`];
    }
    return null;
  };
  const lacks = (k: string) => missing && !!wrong(k);
  const Need = (k: string) => lacks(k) && <p className="cp-need">{t(wrong(k)!)}</p>;

  const bad = () => [...NEEDS[kind], 'email', ...(kind === 'notice' ? ['until'] : [])].some(wrong);
  const save = async (more: Draft = {}) => {
    if (busy) return;
    if (bad()) { setMissing(true); return; }
    const old = byId(store[kind], view.id ?? '');
    const d: Draft = { ...draft, name: draft.name.trim(), ...more };
    if (kind === 'notice' && d.to !== 'place') d.sector = d.region = d.camp = '';
    const out = kind === 'notice' && d.state === 'published';
    // The Arabic text belongs to the old wording.
    if (d.name !== old?.name) d.ar = '';
    if (d.work !== old?.work) d.workAr = '';
    // A role reaches down to its own level only.
    if (kind === 'user' && deep < 2) { d.camp = ''; if (deep < 1) d.region = ''; }
    if (kind === 'user' && !leads) d.tent = '';
    if (old) {
      const r = { ...d, ...(kind === 'tent' ? { name: pad(+d.name) } : {}), id: old.id, ...(old.photo !== undefined ? { photo: old.photo } : {}) } as Rec, put = (s: Store): Store => ({ ...s, [kind]: s[kind].map((x) => (x.id === r.id ? r : x)) });
      const said = () => out ? T('The announcement is published', 'نُشر الإعلان') : T(`${label(kind, r)} saved`, `تم حفظ ${label(kind, r)}`);
      const form = trailNow.current;
      if (Object.keys(r).some((k) => (r[k] ?? '') !== (old[k] ?? ''))) {
        setFault(null); setBusy(true);
        try { Object.assign(r, await UPDATE[kind](r, old)); } catch (e) { setFault(explain(e)); return; } finally { setBusy(false); }
        kept.turn++; tellChanged(); kept.store = settle(put(kept.store)); setStore(kept.store);
      }
      setToast(said());
      if (trailNow.current !== form) return;
      leave();
      return;
    }
    const n = many, stamp = Date.now();
    const recs = Array.from({ length: n }, (_, i) => ({ on: '1', ...d, ...(kind === 'tent' ? { name: pad(+d.name + i) } : {}), id: `new-${stamp}-${i}` }) as Rec);
    const text = kind === 'notice' ? (out ? T('The announcement is published', 'نُشر الإعلان') : T('The draft is saved', 'حُفظت المسودة')) : n > 1 ? T(`${n} tents added`, `تمت إضافة ${D(n)} خيمة`) : T(`${label(kind, recs[0])} added`, `تمت إضافة ${label(kind, recs[0])}`);
    const form = trailNow.current; let first = '';
    setFault(null); setBusy(true);
    let lost: Text | null = null;
    try { (await CREATE[kind as keyof typeof CREATE](recs)).forEach(({ password, ...made }, i) => { Object.assign(recs[i], made); first = password ?? ''; }); } catch (e) { setFault(explain(e)); return; } finally { setBusy(false); }
    // The record is there, so a picture that got lost is no reason to start again.
    if (d.photo) {
      const [r] = recs; r.photo = '';
      setBusy(true);
      try { if (kept.picked) r.photo = await (kind === 'contractor' ? sendLogo : sendPhoto)(kept.picked, r.id); } catch { lost = kind === 'contractor' ? ['The contractor is added, but the logo is not saved. Open the contractor and add it again.', 'أُضيف المقاول، لكن الشعار لم يُحفظ. افتح المقاول وأضفه مجددًا.'] : ['The person is added, but the photo is not saved. Open the person and add it again.', 'أُضيف الشخص، لكن الصورة لم تُحفظ. افتح بيانات الشخص وأضفها مجددًا.']; } finally { setBusy(false); URL.revokeObjectURL(d.photo); kept.picked = undefined; }
    }
    // The panel may have been closed or used for something else meanwhile; the record is stored all the same.
    kept.turn++; tellChanged(); kept.store = settle({ ...kept.store, [kind]: [...recs, ...kept.store[kind]] });
    setStore(kept.store); setToast(lost ? t(lost) : text);
    setSecret(first);
    if (trailNow.current !== form && !first) return;
    if (kind === 'tent') setFilter({ sector: d.sector, region: d.region, camp: d.camp });
    clear(); setBack(false);
    setTrail(kind === 'user' ? [HOME, { at: 'list', kind }, { at: 'added', kind, id: recs[0].id }] : [HOME, { at: 'list', kind }]);
    if (kind === 'user') setFault(lost);
    // They are stored; now they get their place inside the camp.
    if (kind === 'tent') setDesk({ kind: 'camp', id: d.camp, tent: recs[0].id });
  };
  const remove = async () => {
    const r = byId(store[kind], view.id ?? ''), form = trailNow.current;
    if (!r || busy) return;
    setFault(null); setBusy(true);
    try { await REMOVE[kind](r.id); } catch (e) { setFault(explain(e, ['It did not work. Try again.', 'لم تنجح العملية. حاول مرة أخرى.'])); return; } finally { setBusy(false); }
    kept.turn++; tellChanged(); kept.store = settle({ ...kept.store, [kind]: kept.store[kind].filter((x) => x.id !== r.id) }); setStore(kept.store);
    setToast(kind === 'notice' ? T('The announcement is deleted', 'حُذف الإعلان') : T(`${label(kind, r)} ${kind === 'task' ? 'cancelled' : 'deleted'}`, `${kind === 'task' ? 'تم إلغاء' : 'تم حذف'} ${label(kind, r)}`));
    if (trailNow.current === form) leave();
  };

  /** A new password for somebody who has none any more. */
  const renew = async () => {
    const id = view.id ?? '', form = trailNow.current;
    if (busy) return;
    setFault(null); setBusy(true);
    try { const password = await newPassword(id); if (trailNow.current !== form) return; clear(); setBack(false); setSecret(password); setTrail((x) => [...x, { at: 'added', kind: 'user', id, again: true }]); } catch (e) { setFault(explain(e, ['It did not work. Try again.', 'لم تنجح العملية. حاول مرة أخرى.'])); } finally { setBusy(false); }
  };

  // The photo of a person and the logo of a contractor
  const firmMark = (r: Rec) => <Photo src={r.photo}>{hasLogo(r.logo) ? <CompanyLogo id={r.logo} /> : <span className="cp-ini">{r.name?.[0]}</span>}</Photo>;
  const portrait = (r: Rec) => kind === 'contractor' ? <span className="cp-logo">{firmMark(r)}</span> : <span className="cp-ini"><Photo src={r.photo}>{name(r).split(' ').map((w) => w.replace(/^(Al-|ال)/, '')[0]).slice(0, 2).join(ar ? ' ' : '')}</Photo></span>;
  /** For a record that exists it counts at once, without "Save"; the picture itself shows that it worked. For a new one it waits until the record is there. */
  const Picture = () => {
    const cur = byId(store[kind], view.id ?? ''), firm = kind === 'contractor', shown = cur ?? ({ id: '', name: '', ...draft } as Rec);
    const done = (photo: string) => {
      if (!cur) { set('photo', photo); return; }
      kept.turn++; tellChanged(); kept.store = { ...kept.store, [kind]: kept.store[kind].map((x) => (x.id === cur.id ? { ...x, photo } : x)) }; setStore(kept.store);
    };
    const pick = async (f: File) => { const small = await (firm ? logoOf : faceOf)(f); if (cur) return (firm ? sendLogo : sendPhoto)(small, cur.id); kept.picked = small; return URL.createObjectURL(small); };
    return <div className={`cp-tile cp-photo${firm ? ' firm' : ''}`}>{!cur && !draft.photo ? <span className="cp-ini"><GpmIcon name={firm ? 'contractor' : 'people'} size={28} /></span> : portrait(shown)}<PhotoButtons key={cur?.id ?? 'new'} ar={ar} of={firm ? 'logo' : 'photo'} has={!!shown.photo} onPick={pick} onDrop={async () => { if (cur) await (firm ? removeLogo : removePhoto)(cur.id); }} onDone={done} onFault={(why) => setFault(why ? [why, why] : null)} /></div>;
  };

  // Form pieces
  /** An announcement that has gone out stays as it is. */
  const sent = kind === 'notice' && !!view.id && draft.state !== 'draft';
  const held = (k: string) => sent || (!!view.id && !!FIXED[kind]?.includes(k));
  const Line = (k: string, lb: Text, body: ReactNode, more?: ReactNode) => (
    <div key={k} className={`cp-line${lacks(k) ? ' bad' : ''}`}><div className="cp-lr"><span className="cp-lb">{t(lb)}</span>{body}</div>{more}{Need(k)}</div>
  );
  /** Numbers and codes are always kept in Latin digits and capitals, however they are typed. */
  const typed = (k: string, v: string) => (k === 'code' ? v.toUpperCase().slice(0, 2) : k === 'cap' ? enDigits(v).replace(/\D/g, '').slice(0, 4) : PLAN_NUMBERS.includes(k) ? enDigits(v).replace(/\D/g, '').slice(0, k === 'ground_m2' ? 7 : 6) : k === 'square' ? enDigits(v).slice(0, 20) : k === 'phone' || (k === 'name' && (kind === 'camp' || kind === 'tent')) ? enDigits(v) : v);
  const Input = (k: string, lb: Text, hint = '', type = 'text') => held(k) ? Line(k, lb, <span className="cp-fix">{D(draft[k])}</span>) : (
    <div key={k} className={`cp-line${lacks(k) ? ' bad' : ''}`}><label className="cp-lr"><span className="cp-lb">{t(lb)}</span><input type={type} inputMode={k === 'cap' || PLAN_NUMBERS.includes(k) ? 'numeric' : undefined} dir={type === 'tel' || type === 'email' ? 'ltr' : undefined} value={draft[k] ?? ''} placeholder={hint} aria-invalid={lacks(k)} onChange={(e) => set(k, typed(k, e.target.value))} /></label>{Need(k)}</div>
  );
  const Area = (k: string, lb: Text, hint: string, rows = 2) => held(k) ? Line(k, lb, <span className="cp-fix long">{draft[k]}</span>) : (
    <div key={k} className={`cp-line${lacks(k) ? ' bad' : ''}`}><label className="cp-lr top"><span className="cp-lb">{t(lb)}</span><textarea rows={rows} style={rows > 2 ? { height: rows * 22 } : undefined} value={draft[k] ?? ''} placeholder={hint} aria-invalid={lacks(k)} onChange={(e) => set(k, e.target.value)} /></label>{Need(k)}</div>
  );
  const Choice = (k: string, l: Option[], val = draft[k], on = (v: string) => set(k, v)) => (
    <span className="cp-seg">{l.map((o) => <button key={o.k} type="button" aria-pressed={val === o.k} style={tint(o.c)} className={o.c ? 'tone' : ''} onClick={() => on(o.k)}>{t(o.n)}</button>)}</span>
  );
  /** The same for what may stay open: a second press takes the choice back. */
  const Once = (k: string, l: Option[]) => Choice(k, l, draft[k], (v) => set(k, draft[k] === v ? '' : v));
  /** A line that opens its choices under itself. */
  const Pick = (k: string, lb: Text, l: Option[], o: { empty?: Text; val?: string; on?: (v: string) => void; off?: boolean } = {}) => {
    const val = o.val ?? draft[k], cur = opt(l, val), opened = pick === k && !o.off;
    if (held(k)) return Line(k, lb, <span className="cp-fix">{cur ? t(cur.n) : o.empty && t(o.empty)}</span>);
    return Line(k, lb, (
      <button type="button" className="cp-val" aria-expanded={opened} disabled={o.off} style={tint(cur?.c)} onClick={() => setPick(opened ? '' : k)}>
        {cur && <Mark o={cur} size={18} />}<span className={cur ? '' : 'none'}>{cur ? t(cur.n) : t(o.empty ?? ['Choose', 'اختر'])}</span><GpmIcon name="down" size={16} />
      </button>
    ), <div className={`cp-fold${opened ? ' open' : ''}`} inert={!opened}><div><ul>{opened && l.map((x) => (
      <li key={x.k}><button type="button" aria-pressed={x.k === val} style={tint(x.c)} onClick={() => { (o.on ?? ((v: string) => set(k, v)))(x.k); setPick(''); }}><Mark o={x} size={18} /><span>{t(x.n)}</span>{x.sub && <small>{t(x.sub)}</small>}{x.k === val && <GpmIcon name="check" size={18} />}</button></li>
    ))}</ul></div></div>);
  };
  const regionsIn = (s: string): Option[] => store.region.filter((r) => r.sector === s).map((r) => ({ k: r.id, n: [r.name, r.ar || r.name], flag: r.code }));
  const campsIn = (r: string): Option[] => store.camp.filter((c) => c.region === r).map((c) => ({ k: c.id, n: [`Camp ${c.name}`, `مخيم ${arDigits(c.name)}`], sub: [`${inside(store, 'camp', c.id)} tents`, `${arDigits(String(inside(store, 'camp', c.id)))} خيمة`] }));
  const tentsIn = (c: string): Option[] => store.tent.filter((x) => x.camp === c).map((x) => ({ k: x.id, n: [`Tent ${x.name}`, `خيمة ${arDigits(x.name)}`], sub: opt(TENT_KINDS, x.kind)?.n }));
  const SectorLine = () => Line('sector', ['Sector', 'القطاع'], held('sector') ? <span className="cp-fix">{sectorName(draft.sector)}</span> : Choice('sector', SECTORS));
  const Where = (levels: number, tentToo = false) => { const region = draft.region || byId(store.camp, draft.camp)?.region || ''; return [
    SectorLine(),
    levels > 0 && Pick('region', ['Region', 'المنطقة'], regionsIn(draft.sector), { off: !draft.sector, empty: tentToo ? ['All regions', 'كل المناطق'] : undefined, val: region }),
    levels > 1 && Pick('camp', ['Camp', 'المخيم'], campsIn(region), { off: !region, empty: tentToo ? ['All camps', 'كل المخيمات'] : undefined }),
    tentToo && Pick('tent', ['Tent', 'الخيمة'], tentsIn(draft.camp), { off: !draft.camp, empty: ['Whole camp', 'المخيم كله'] }),
  ]; };
  const people = (): Option[] => store.user.filter((u) => u.id === draft.who || (u.on === '1' && (!draft.sector || u.sector === draft.sector))).map((u) => { const r = opt(ROLES, u.role); return { k: u.id, n: [u.name, u.ar || u.name], rank: r?.k, c: r?.c, sub: r?.n }; });
  const Group = (...x: ReactNode[]) => <div className="cp-tile cp-group">{x}</div>;
  const Inside = (k: 'camp' | 'tent', n: number, f: Draft) => (
    <button key="in" type="button" className="cp-tile cp-into" onClick={() => { setFilter((x) => ({ ...x, ...f })); go({ at: 'list', kind: k }); }}><GpmIcon name={k === 'camp' ? 'mina' : 'camp'} size={20} /><span>{t(NAMES[k].many)}</span><b>{D(n)}</b><GpmIcon name="chevron" size={16} className="cp-turn" /></button>
  );

  /** Opens the editor at the place of the record. */
  const Ground = (ask: PlaceAsk, state: string, open = false) => <button key="at" type="button" className="cp-tile cp-into" onClick={() => { setToast(''); setDesk(ask); }}><GpmIcon name="region" size={20} /><span>{T('Place on the map', 'الموقع على الخريطة')}</span><small dir="ltr" className={open ? 'open' : ''}>{state}</small><GpmIcon name="chevron" size={16} className="cp-turn" /></button>;
  const FORM: Record<Kind, () => ReactNode> = {
    user: () => <>
      {Picture()}
      {Group(Input('name', ['Full name', 'الاسم الكامل']), Input('phone', ['Phone', 'الهاتف'], '+966', 'tel'), Input('email', ['Email', 'البريد'], T('Optional', 'اختياري'), 'email'))}
      <div className={`cp-tile cp-roles${lacks('role') ? ' bad' : ''}`} role="group" aria-label={T('Role', 'الدور')}>{ROLES.map((r) => <button key={r.k} type="button" aria-pressed={draft.role === r.k} style={tint(r.c)} onClick={() => set('role', r.k)}><span className="cp-disc"><Mark o={r} size={32} /></span>{t(r.n)}</button>)}{Need('role')}</div>
      {draft.role && Group(...Where(deep), leads && Pick('tent', ['Tent', 'الخيمة'], tentsIn(draft.camp), { off: !draft.camp }))}
      {view.id && Group(Line('on', ['Access', 'الدخول'], Choice('on', [{ k: '1', n: ['Allowed', 'مسموح'] }, { k: '0', n: ['Off', 'موقوف'] }])))}
      {view.id && byId(store.user, view.id)?.on === '1' && <button type="button" className="cp-tile cp-into" disabled={busy} onClick={() => { setFault(null); setLaunch(true); }}><GpmIcon name="key" size={20} /><span>{T('New password', 'كلمة مرور جديدة')}</span><GpmIcon name="chevron" size={16} className="cp-turn" /></button>}
    </>,
    task: () => <>
      {Group(Input('name', ['Task', 'المهمة'], T('What has to be done?', 'ما المطلوب؟')), Area('desc', ['Details', 'التفاصيل'], T('Optional', 'اختياري')))}
      <div className={`cp-tile cp-roles three${lacks('type') ? ' bad' : ''}`} role="group" aria-label={T('Type', 'النوع')}>{TYPES.map((r) => <button key={r.k} type="button" aria-pressed={draft.type === r.k} style={tint(r.c)} onClick={() => set('type', r.k)}><span className="cp-disc"><Mark o={r} size={32} /></span>{t(r.n)}</button>)}{Need('type')}</div>
      {Group(...Where(2, true))}
      {Group(Pick('who', ['Assign to', 'إسناد إلى'], people(), { empty: ['Nobody yet', 'لا أحد بعد'] }), Pick('prio', ['Priority', 'الأولوية'], PRIOS), Line('limit', ['Time limit', 'المهلة'], Choice('limit', LIMITS)))}
    </>,
    region: () => <>
      {Group(Input('name', ['Name', 'الاسم'], T('Country or area', 'الدولة أو المنطقة')), Input('code', ['Country code', 'رمز الدولة'], T('Two letters', 'حرفان')), SectorLine())}
      {view.id && Ground({ kind: 'region', id: view.id }, draft.at ? D(draft.at) : T('Not set yet', 'لم يُحدد بعد'), !draft.at)}
      {view.id && Inside('camp', inside(store, 'region', view.id), { sector: draft.sector, region: view.id })}
    </>,
    camp: () => <>
      {Group(Input('name', ['Camp number', 'رقم المخيم'], '7/56'), ...Where(1))}
      {Group(Input('pilgrims', ['Pilgrims', 'الحجاج'], '0'), Input('official_places', ['Official places', 'الأماكن الرسمية'], '0'), Line('package_class', ['Class', 'الفئة'], Once('package_class', CLASSES)))}
      {Group(Input('ground_m2', ['Ground, m²', 'الأرض، م²'], '0'), Input('square', ['Square', 'المربع'], '48'), Line('built_by', ['Built by', 'التطوير'], Once('built_by', BUILDERS)), Line('transport', ['Transport', 'النقل'], Once('transport', BUSES)), Line('handover_paper', ['Handover paper', 'محضر التسليم'], Choice('handover_paper', PAPER, draft.handover_paper || '')))}
      {view.id && Ground({ kind: 'camp', id: view.id }, draft.placed ? T('Boundary, gate, tents', 'الحدود والبوابة والخيام') : T('Not set yet', 'لم يُحدد بعد'), !draft.placed)}
      {view.id && Inside('tent', inside(store, 'camp', view.id), { sector: draft.sector, region: draft.region, camp: view.id })}
    </>,
    tent: () => <>
      {Group(...Where(2))}
      {Group(Input('name', ['Number', 'الرقم']), !view.id && Line('count', ['How many', 'العدد'], <span className="cp-step"><button type="button" aria-label={T('Fewer', 'أقل')} disabled={many < 2} onClick={() => set('count', String(many - 1))}>−</button><b>{D(many)}</b><button type="button" aria-label={T('More', 'أكثر')} disabled={many > 98} onClick={() => set('count', String(many + 1))}>+</button>{many > 1 && +draft.name > 0 && <small>{D(`${pad(+draft.name)} – ${pad(+draft.name + many - 1)}`)}</small>}</span>))}
      {Group(Pick('kind', ['Use', 'الاستخدام'], TENT_KINDS), Line('size', ['Size', 'المقاس'], Choice('size', SIZES[(draft.sector || 'Arafat') as Sector])), Input('cap', ['Pilgrims', 'الحجاج'], '0'), Pick('state', ['Status', 'الحالة'], STATES))}
      {view.id && Ground({ kind: 'camp', id: draft.camp, tent: view.id }, '')}
    </>,
    notice: () => <>
      {Group(Input('name', ['Title', 'العنوان'], T('In a few words', 'بكلمات قليلة')), Area('desc', ['Text', 'النص'], T('What should people know?', 'ما الذي ينبغي أن يعرفه الناس؟'), 6))}
      {Group(Line('to', ['For', 'إلى'], held('to') ? <span className="cp-fix">{noticeFor(draft as Rec)}</span> : Choice('to', TO)), ...(draft.to === 'place' && !held('to') ? Where(2, true).slice(0, 3) : []))}
      {Group(Line('urgent', ['Priority', 'الأولوية'], held('urgent') ? <span className="cp-fix">{t(opt(URGENT, draft.urgent)?.n ?? ['', ''])}</span> : Choice('urgent', URGENT)), held('until') ? Line('until', ['Last day', 'آخر يوم'], <span className="cp-fix">{draft.until ? day(draft.until) : T('No end', 'بلا نهاية')}</span>) : Input('until', ['Last day', 'آخر يوم'], '', 'date'))}
      {sent && <Readers key={view.id} id={view.id!} ar={ar} />}
    </>,
    contractor: () => <>
      {Picture()}
      {Group(Input('name', ['Company', 'الشركة']), Input('work', ['Work', 'العمل'], T('What they do', 'مجال العمل')), Input('lic', ['Licence', 'الترخيص'], 'LIC-SA'))}
      <div className={`cp-tile cp-roles${lacks('group') ? ' bad' : ''}`} role="group" aria-label={T('Group', 'المجموعة')}>{GROUP_OPTS.map((r) => <button key={r.k} type="button" aria-pressed={draft.group === r.k} style={tint(r.c)} onClick={() => set('group', r.k)}><span className="cp-disc"><Mark o={r} size={32} /></span>{t(r.n)}</button>)}{Need('group')}</div>
      {Group(Input('contact', ['Contact', 'المسؤول'], T('Full name', 'الاسم الكامل')), Input('phone', ['Phone', 'الهاتف'], '+966', 'tel'), Input('email', ['Email', 'البريد'], T('Optional', 'اختياري'), 'email'))}
      {view.id && Group(Line('on', ['Status', 'الحالة'], Choice('on', [{ k: '1', n: ['Active', 'نشط'] }, { k: '0', n: ['Inactive', 'غير نشط'] }])))}
    </>,
  };

  // Lists
  /** Without the head office, whose accounts are not managed here. */
  const staff = store.user.filter((u) => u.role);
  const row = ({ r, k, lead, sub, end }: { r: Rec; k: Kind; lead: ReactNode; sub?: ReactNode; end?: ReactNode }) => (
    <li key={r.id} className={r.on === '0' ? 'off' : ''}><button type="button" className="cp-row" onClick={() => go({ at: 'form', kind: k, id: r.id })}>{lead}<span className="cp-rx"><b>{label(k, r)}</b>{sub && <small>{sub}</small>}</span>{end && <span className="cp-re">{end}</span>}<GpmIcon name="chevron" size={16} className="cp-turn" /></button></li>
  );
  const find = (l: Rec[], ...f: ((r: Rec) => string)[]) => { const q = query.trim().toLowerCase(); return q ? l.filter((r) => [r.name, r.ar, ...f.map((x) => x(r))].join(' ').toLowerCase().includes(q)) : l; };
  const sections = ({ by, l, k, each }: { by: Option[]; l: Rec[]; k: string; each: (r: Rec) => ReactNode }) => <>{by.map((o) => { const x = l.filter((r) => r[k] === o.k); return x.length > 0 && <section key={o.k} style={tint(o.c)}><h3>{t(o.n)}<span>{D(x.length)}</span></h3><ul>{x.map(each)}</ul></section>; })}</>;
  const rows = (): { n: number; body: ReactNode } => {
    if (kind === 'user') { const l = find(staff, placeOf); return { n: l.length, body: sections({ by: ROLES, l: l, k: 'role', each: (r) => row({ k: 'user', r: r, lead: portrait(r), sub: r.role === 'gm' ? sectorName(r.sector) : placeOf(r), end: r.on === '0' ? T('Off', 'موقوف') : null }) }) }; }
    if (kind === 'task') { const l = find(store.task, placeOf, (r) => name(byId(store.user, r.who))); return { n: l.length, body: sections({ by: TYPES, l: l, k: 'type', each: (r) => row({ k: 'task', r: r, lead: <i className="cp-dot" style={tint(opt(PRIOS, r.prio)?.c)} title={t(opt(PRIOS, r.prio)?.n ?? ['', ''])} />, sub: [name(byId(store.user, r.who)) || T('Nobody yet', 'لا أحد بعد'), r.camp ? campName(r.camp) : sectorName(r.sector)].join(' · '), end: t(opt(LIMITS, r.limit)?.n ?? ['', '']) }) }) }; }
    if (kind === 'contractor') { const l = find(store.contractor, (r) => r.work, (r) => r.contact); return { n: l.length, body: sections({ by: [...GROUP_OPTS, { k: '', n: ['No group yet', 'بلا مجموعة'], c: '#94A3B8' }], l: l, k: 'group', each: (r) => row({ k: 'contractor', r: r, lead: portrait(r), sub: (ar && r.workAr) || r.work, end: r.on === '0' ? T('Inactive', 'غير نشط') : null }) }) }; }
    if (kind === 'notice') { const l = find(store.notice, (r) => r.desc, noticeFor); return { n: l.length, body: sections({ by: NOTICES, l: l, k: 'state', each: (r) => row({ k: 'notice', r: { ...r, on: '' }, lead: <i className="cp-dot" style={tint(r.urgent === '1' ? '#FB7185' : opt(NOTICES, r.state)?.c)} title={t(opt(URGENT, r.urgent)?.n ?? ['', ''])} />, sub: noticeFor(r), end: day(r.on) }) }) }; }
    if (kind === 'region') { const l = find(store.region.filter((r) => r.sector === filter.sector)); return { n: l.length, body: <ul>{l.map((r) => row({ k: 'region', r: r, lead: <Flag code={r.code} />, end: T(`${inside(store, 'region', r.id)} camps`, `${D(inside(store, 'region', r.id))} مخيم`) }))}</ul> }; }
    if (kind === 'camp') { const l = find(store.camp.filter((r) => r.region === filter.region)); return { n: l.length, body: <ul>{l.map((r) => row({ k: 'camp', r: r, lead: <span className="cp-ini"><GpmIcon name="mina" size={20} /></span>, end: T(`${inside(store, 'camp', r.id)} tents`, `${D(inside(store, 'camp', r.id))} خيمة`) }))}</ul> }; }
    const l = find(store.tent.filter((r) => r.camp === filter.camp), (r) => r.kind).sort((a, b) => +a.name - +b.name);
    return { n: l.length, body: <ul>{l.map((r) => { const o = opt(TENT_KINDS, r.kind); return row({ k: 'tent', r: r, lead: <i className="cp-dot" style={tint(o?.c)} />, sub: [o && t(o.n), D(r.size)].filter(Boolean).join(' · '), end: +r.cap ? T(`${r.cap} pilgrims`, `${D(r.cap)} حاجًا`) : null }); })}</ul> };
  };
  const sift = (k: string) => (v: string) => setFilter((f) => {
    const n: Draft = { ...f, [k]: v };
    if (k === 'sector') {
      // The same country and camp in the other sector; new ones may stand in one sector only.
      const like = (l: Rec[], id: string) => l.find((r) => r.name === byId(l === regions ? store.region : store.camp, id)?.name) ?? l[0];
      const regions = store.region.filter((r) => r.sector === v);
      n.region = like(regions, f.region)?.id ?? '';
      n.camp = like(store.camp.filter((c) => c.region === n.region), f.camp)?.id ?? '';
    }
    if (k === 'region') n.camp = store.camp.find((c) => c.region === v)?.id ?? '';
    return n;
  });

  const place = kind === 'region' || kind === 'camp' || kind === 'tent';
  const top = ({ title, end }: { title: string; end?: ReactNode }) => <div className="cp-top"><button type="button" className="cp-round" aria-label={T('Back', 'رجوع')} onClick={leave}><GpmIcon name="back" size={20} className="cp-turn" /></button><h2>{title}</h2>{end}</div>;
  const fresh = ({ k }: { k: Kind }) => <button type="button" className="cp-new" onClick={() => add(k)}><GpmIcon name="plus" size={18} />{t(NAMES[k].add)}</button>;

  const widget = ({ k, icon, quick, field }: { k: 'user' | 'task' | 'contractor'; icon: IconName; quick: Option[]; field: string }) => (
    <section className="cp-tile cp-w">
      <div className="cp-wh"><button type="button" className="cp-open" onClick={() => go({ at: 'list', kind: k })}><b>{D((k === 'user' ? staff : store[k]).length)}</b><span><GpmIcon name={icon} size={20} />{t(NAMES[k].many)}<GpmIcon name="chevron" size={15} className="cp-turn" /></span></button>{fresh({ k: k })}</div>
      <div className="cp-spec" aria-hidden="true">{quick.map((o) => ({ o, n: store[k].filter((r) => r[field] === o.k).length })).filter((x) => x.n > 0).map(({ o, n }) => <i key={o.k} style={{ ...tint(o.c), flexGrow: n }} />)}</div>
      <div className="cp-roles" style={{ '--n': quick.length } as CSSProperties}>{quick.map((o) => <button key={o.k} type="button" style={tint(o.c)} aria-label={`${t(NAMES[k].add)}, ${t(o.n)}`} onClick={() => add(k, { [field]: o.k })}><span className="cp-disc"><Mark o={o} size={32} /></span>{t(o.n)}</button>)}</div>
    </section>
  );
  const count = (k: Kind) => (k === 'tent' ? store.tent.length : new Set(store[k].map((r) => (k === 'region' ? r.code : r.name))).size).toLocaleString('en');

  const body = () => {
    if (state === 'loading') return <div className="cp-wait"><RadarLoader label={T('Loading', 'جارٍ التحميل')} /></div>;
    if (state !== 'ready') return <div className="cp-wait"><p role="alert">{t(state)}</p><button type="button" className="cp-go" onClick={() => void load.current()}>{T('Try again', 'حاول مرة أخرى')}</button></div>;
    if (view.at === 'home') return (
      <div className="cp-home">
        {widget({ k: 'user', icon: 'people', quick: ROLES, field: 'role' })}
        {widget({ k: 'task', icon: 'tasks', quick: TYPES, field: 'type' })}
        <section className="cp-tile cp-pl">{PLACES.map((p) => <div key={p.kind}>
          <button type="button" className="cp-open" onClick={() => go({ at: 'list', kind: p.kind })}><b>{D(count(p.kind))}</b><span><GpmIcon name={p.icon} size={20} />{t(NAMES[p.kind].many)}<GpmIcon name="chevron" size={15} className="cp-turn" /></span></button>
          <button type="button" className="cp-new" onClick={() => add(p.kind)}><GpmIcon name="plus" size={18} />{t(NAMES[p.kind].add)}</button>
        </div>)}</section>
        {widget({ k: 'contractor', icon: 'contractor', quick: GROUP_OPTS, field: 'group' })}
        <section className="cp-tile cp-one"><button type="button" className="cp-open" onClick={() => go({ at: 'list', kind: 'notice' })}><b>{D(store.notice.length)}</b><span><GpmIcon name="bell" size={20} />{t(NAMES.notice.many)}<GpmIcon name="chevron" size={15} className="cp-turn" /></span></button>{fresh({ k: 'notice' })}</section>
      </div>
    );
    if (view.at === 'list') {
      const r = rows();
      return <>
        {top({ title: t(NAMES[kind].many), end: fresh({ k: kind }) })}
        {place && <>
          <div className="cp-tabs">{PLACES.map((p) => <button key={p.kind} type="button" aria-pressed={p.kind === kind} onClick={() => { clear(); setTrail((x) => [...x.slice(0, -1), { at: 'list', kind: p.kind }]); }}>{t(NAMES[p.kind].many)}</button>)}</div>
          <div className="cp-tile cp-group cp-sift">{Line('fs', ['Sector', 'القطاع'], Choice('fs', SECTORS, filter.sector, sift('sector')))}{kind !== 'region' && Pick('fr', ['Region', 'المنطقة'], regionsIn(filter.sector), { val: filter.region, on: sift('region') })}{kind === 'tent' && Pick('fc', ['Camp', 'المخيم'], campsIn(filter.region), { val: filter.camp, on: sift('camp') })}</div>
        </>}
        <label className="cp-find"><GpmIcon name="search" size={18} /><input type="search" value={query} aria-label={T('Search', 'بحث')} placeholder={T('Search', 'بحث')} onChange={(e) => setQuery(e.target.value)} /></label>
        <div className="cp-scroll cp-list">{r.n ? r.body : <p className="cp-none">{T('Nothing found', 'لا توجد نتائج')}</p>}</div>
      </>;
    }
    if (view.at === 'added') { const u = byId(store.user, view.id ?? ''), role = opt(ROLES, u?.role); return <>
      {top({ title: view.again ? T('New password', 'كلمة مرور جديدة') : t(NAMES.user.add) })}
      <div className="cp-added"><span className="cp-disc big" style={tint(role?.c)}>{role && <Mark o={role} size={38} />}</span><h3>{name(u)}</h3><p>{role && t(role.n)}{u && ` · ${u.role === 'gm' ? sectorName(u.sector) : placeOf(u)}`}</p>
        <div className="cp-tile cp-pass"><span>{view.again ? T('New password', 'كلمة المرور الجديدة') : T('First password', 'كلمة المرور الأولى')}</span><b dir="ltr">{secret}</b><button type="button" className="cp-round" aria-label={T('Copy the password', 'نسخ كلمة المرور')} onClick={() => void navigator.clipboard?.writeText(secret).catch(() => undefined)}><GpmIcon name="copy" size={20} /></button></div>
        <p>{T('Write it down now: it is shown only this once. It has to be changed at the next sign-in.', 'دوّنها الآن، فهي تظهر هذه المرة فقط. ويجب تغييرها عند الدخول التالي.')}</p></div>
      <div className="cp-foot">{fault && <p className="cp-fault" role="alert">{t(fault)}</p>}<button type="button" className="cp-go" onClick={leave}>{T('Done', 'تم')}</button></div>
    </>; }
    const hold = view.id ? inside(store, kind, view.id) : 0, cur = byId(store[kind], view.id ?? '');
    return <>
      {top({ title: cur ? label(kind, cur) : t(NAMES[kind].add), end: view.id && !ask && !launch ? <button type="button" className="cp-del" onClick={() => { setFault(null); setAsk(true); }}>{kind === 'task' ? T('Cancel task', 'إلغاء المهمة') : T('Delete', 'حذف')}</button> : undefined })}
      <form id="cp-form" noValidate className="cp-scroll" onSubmit={(e) => { e.preventDefault(); void save(); }}>{FORM[kind]()}</form>
      <div className="cp-foot">{ask && cur ? <div className="cp-ask" role="alertdialog" aria-label={T('Confirm', 'تأكيد')}>
        <p>{hold ? (kind === 'region' ? T(`${label(kind, cur)} still has ${hold} camps. Move or delete them first.`, `ما زال في ${label(kind, cur)} ${D(hold)} مخيم. انقلها أو احذفها أولًا.`) : T(`${label(kind, cur)} still has ${hold} tents. Move or delete them first.`, `ما زال في ${label(kind, cur)} ${D(hold)} خيمة. انقلها أو احذفها أولًا.`)) : kind === 'task' ? T('Cancel this task? The people on it will no longer see it.', 'إلغاء هذه المهمة؟ لن تظهر بعد ذلك للمكلفين بها.') : `${T(`Delete ${label(kind, cur)}?`, `حذف ${label(kind, cur)}؟`)} ${t(GONE[kind])}`}</p>
        {fault && <p className="cp-fault" role="alert">{t(fault)}</p>}
        <button type="button" className="cp-quiet" onClick={() => { setFault(null); setAsk(false); }}>{T('Keep', 'إبقاء')}</button>
        {hold ? <button type="button" className="cp-go" onClick={() => { setFilter((f) => ({ ...f, sector: cur.sector, region: kind === 'region' ? cur.id : cur.region, camp: kind === 'camp' ? cur.id : f.camp })); go({ at: 'list', kind: kind === 'region' ? 'camp' : 'tent' }); }}>{kind === 'region' ? T('Show camps', 'عرض المخيمات') : T('Show tents', 'عرض الخيام')}</button> : <button type="button" className="cp-go red" disabled={busy} aria-busy={busy} onClick={() => void remove()}>{busy ? T('One moment…', 'لحظة…') : kind === 'task' ? T('Cancel task', 'إلغاء المهمة') : T('Delete', 'حذف')}</button>}
      </div> : <>{fault && <p className="cp-fault" role="alert">{t(fault)}</p>}{kind === 'user' && launch && cur ? <div className="cp-ask" role="alertdialog" aria-label={T('New password', 'كلمة مرور جديدة')}>
        <p>{T(`A new password for ${name(cur)}? The old one stops working and every device is signed out.`, `كلمة مرور جديدة لـ ${name(cur)}؟ تتوقف القديمة عن العمل ويُسجَّل الخروج من كل الأجهزة.`)}</p>
        <button type="button" className="cp-quiet" disabled={busy} onClick={() => { setFault(null); setLaunch(false); }}>{T('Not now', 'ليس الآن')}</button>
        <button type="button" className="cp-go" disabled={busy} aria-busy={busy} onClick={() => void renew()}>{busy ? T('One moment…', 'لحظة…') : T('Make it', 'إنشاء')}</button>
      </div> : sent ? null : kind === 'notice' ? <div className="cp-ask">
        {launch && <p>{T(`Publish for ${draft.to === 'place' ? placeOf(draft as Rec) : 'everyone'}? It can no longer be changed afterwards.`, `نشر الإعلان إلى ${draft.to === 'place' ? placeOf(draft as Rec) : 'الجميع'}؟ لا يمكن تغييره بعد ذلك.`)}</p>}
        <button type="button" className="cp-quiet" disabled={busy} onClick={() => { if (launch) setLaunch(false); else void save(); }}>{launch ? T('Not yet', 'ليس بعد') : T('Save as draft', 'حفظ كمسودة')}</button>
        <button type="button" className="cp-go" disabled={busy} aria-busy={busy} onClick={() => { if (launch) void save({ state: 'published' }); else if (bad()) setMissing(true); else { setFault(null); setLaunch(true); } }}>{busy ? T('One moment…', 'لحظة…') : T('Publish', 'نشر')}</button>
      </div> : <button type="submit" form="cp-form" className="cp-go" disabled={busy} aria-busy={busy}>{busy ? T('Saving…', 'جارٍ الحفظ…') : view.id ? T('Save', 'حفظ') : many > 1 ? T(`Add ${many} tents`, `إضافة ${D(many)} خيمة`) : T(`Add ${NAMES[kind].one[0].toLowerCase()}`, `إضافة ${NAMES[kind].one[1].replace(/^ال/, '')}`)}</button>}</>}</div>
    </>;
  };

  return (
    <>{desk && <PlaceWindow key={`${desk.kind}${desk.id ?? 'new'}`} lang={lang} ask={desk} regions={store.region} camps={store.camp} onClose={(s) => void landed(s)} onNewRegion={(sector) => setDesk({ kind: 'region', sector, then: true })} />}
    <Soft>{open && <>
      <i className="cp-shade" aria-hidden="true" />
      <div ref={box} className="cp" role="dialog" aria-label={T('Control panel', 'لوحة التحكم')} dir={ar ? 'rtl' : 'ltr'} tabIndex={-1}>
        <div key={`${trail.length}${view.at}${place && view.at === 'list' ? 'place' : kind}${view.id ?? ''}`} className={`cp-view${back ? ' back' : ''}`}>{body()}</div>
        <Soft>{toast && view.at !== 'added' && <div className="cp-toast" role="status"><GpmIcon name="check" size={18} /><span>{toast}</span></div>}</Soft>
      </div>
    </>}</Soft></>
  );
}
