/** The quick start: what the command center needs before it opens, one question at a time. */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { AiSetup, connected } from './AiSetup';
import { Core, END, STRIKE } from './core';
import { Dates } from './Dates';
import { Dial } from './Dial';
import { yearsFrom, type Draft, type Person } from './draft';
import { useGround, type Region } from './ground';
import { logoOf } from './logo';
import { modelName } from './models';
import type { Fx } from './sound';
import { FLAG_URL } from '../dashboard/assets';
import { explain } from '../api/problems';
import { createUser, removeUser, type RoleKey } from '../api/users';
import { refresh as refreshFirms, useFirms } from '../screens/contractor/firms';
import { FirmLogo } from '../screens/contractor/logos';
import { CTR, GROUPS } from '../screens/contractor/roster';
import { CAMPS, CATALOGUE, COUNTRIES, TENTS, countryOf, type Words } from '../screens/site/data';
import { middle } from '../screens/site/drone';
import { VIEW, type SiteMap } from '../screens/site/field';
import { PART } from '../screens/site/tents';
import { put } from '../screens/site/ui';
import { ROLES } from '../shell/control/data';
import { Rank } from '../shell/control/ControlPanel';
import { GpmIcon } from '../shell/icons';
import { refresh, season, useCompany, wrongs, type Known } from '../shell/settings/company';
import { HERO } from './film';
import type { Scenes, View } from './scenes';
import { daysTo, hijriDay, type Text } from './words';

const tint = (c?: string) => ({ '--c': c }) as CSSProperties;
const Flag = ({ code }: { code: string }) => { const src = FLAG_URL[code.toLowerCase()]; return <span className="qs-flag">{src ? <img src={src} alt="" /> : code}</span>; };
/** Leads of a tent are left to HAJJ 360, where the tents can be chosen. */
const TEAM = ROLES.filter((r) => r.k !== 'am');
const ARABIC = new Map(CTR.map((c) => [c.n[0], c.n[1]]));
const SECTOR: Text[] = [['Arafat', 'عرفات'], ['Mina', 'منى']];
export const STEPS: { id: string; name: Text; must: boolean }[] = [
  { id: 'company', name: ['Company', 'الشركة'], must: true }, { id: 'team', name: ['Team', 'الفريق'], must: false }, { id: 'season', name: ['Season', 'الموسم'], must: true }, { id: 'camps', name: ['Camps', 'المخيمات'], must: true },
  { id: 'firms', name: ['Contractors', 'المقاولون'], must: true }, { id: 'times', name: ['Response times', 'أوقات الاستجابة'], must: false }, { id: 'ai', name: ['AI setup', 'إعداد الذكاء الاصطناعي'], must: false }, { id: 'ready', name: ['Ready', 'جاهز'], must: true },
];
const PRIO: { k: string; n: Text; c: string }[] = [{ k: 'Critical', n: ['Critical', 'حرجة'], c: '#FB7185' }, { k: 'High', n: ['High', 'عالية'], c: '#F59E0B' }, { k: 'Medium', n: ['Medium', 'متوسطة'], c: '#7DD3FC' }, { k: 'Low', n: ['Low', 'منخفضة'], c: '#A9BBCD' }];
const HOURS = [2, 6, 24, 48, 72];
const KITCHEN = CATALOGUE.findIndex((t) => t.kind === 'kitchen' && !!t.tpl);
/** What each group of contractors delivers, shown on a tent: the tent and the thing in it. */
const DELIVERS: { tent: number; part: string; c: string }[] = [{ tent: HERO, part: CATALOGUE[HERO].eq.ac_split_24000btu ? 'ac_split_24000btu' : 'ac', c: '#38BDF8' }, { tent: HERO, part: CATALOGUE[HERO].eq.bunk_beds ? 'bunk_beds' : 'sofa_beds', c: '#A78BFA' }, { tent: KITCHEN, part: 'cook', c: '#FBBF24' }, { tent: HERO, part: 'fire_extinguishers', c: '#34D399' }];
const linear = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
/** The tent on which a response time is explained. */
const ALARM = CATALOGUE.findIndex((t) => t.sector === 1 && t.number === 23 && t.camp >= 0 && CAMPS[t.camp].code === '10/62');

function Line({ id, label, err, ok, children }: { id?: string; label: string; err?: string; ok?: boolean; children: ReactNode }) {
  return <><div className="qs-line">{id ? <label htmlFor={id}>{label}</label> : <span className="lb">{label}</span>}{children}{ok && <GpmIcon name="check" size={22} className="ok" />}</div>{err && <p className="qs-err" role="alert">{err}</p>}</>;
}

export interface QuickStartProps { w: Words; emblem: string; scenes: Scenes; still: boolean; /** Whether the company is loaded. */ known: Known['state']; /** The season exists already. */ planned: boolean; draft: Draft; set: (p: Partial<Draft>) => void; onAdd: (p: Person) => void; step: number; setStep: (n: number) => void; /** Saves everything and leaves. */ onDone: () => Promise<void>; /** Back to the end of the film, where the welcome waits. */ onHome: () => void; /** The way to the dashboard and the switch of the sound. */ next: ReactNode; speaker: ReactNode; langs: ReactNode; say: (k: Fx) => void; onReplay: () => void }
export function QuickStart({ w, emblem, scenes, still, known, planned, draft: d, set, onAdd, step, setStep, onDone, onHome, next: leave, speaker, langs, say, onReplay }: QuickStartProps) {
  const { T, X, N, n, ar } = w, ground = useGround(), { state: heard, firms } = useFirms();
  const [back, setBack] = useState(false), [tried, setTried] = useState(false), [sector, setSector] = useState(0), [group, setGroup] = useState(1), [prio, setPrio] = useState(0), [land, setLand] = useState<Region | null>(null), [busy, setBusy] = useState(''), [trouble, setTrouble] = useState<Text | ''>(''), [note, setNote] = useState('');
  const [who, setWho] = useState({ name: '', iso: 'SA', code: '+966', phone: '', role: 'gm' as RoleKey, place: '' }), [open, setOpen] = useState(false), [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const id = STEPS[step].id, over = useRef<HTMLDivElement>(null), core = useRef<HTMLCanvasElement>(null);
  const last = d.people[d.people.length - 1], mapSector = id === 'team' ? last?.spot.sector ?? 0 : id === 'times' ? 1 : sector;
  const camps = useMemo(() => ground.camps.filter((c) => c.sector === sector), [ground.camps, sector]), lands = ground.regions.filter((r) => r.sector === sector);
  const seen = useMemo(() => new Set((id === 'camps' && land ? land.camps : camps).map((c) => c.spot).filter((i) => i >= 0)), [id, land, camps]), power = connected(d.ai);
  const day = useMemo(() => hijriDay(d.year, 12, 9), [d.year]), days = daysTo(day);
  const date = (s: string | Date) => new Date(s).toLocaleDateString(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const spotOf = ({ spot }: Person): [number, number, number] => { const V = VIEW[spot.sector]; return spot.camp < 0 ? [spot.sector, V.x, V.z] : [spot.sector, ...middle(spot.camp, spot.sector)]; };

  // The picture follows the question.
  const view: View = useMemo(() => id === 'company' ? { at: 'company', name: (ar && d.ar) || d.en, logo } : id === 'season' ? { at: 'season', days: n(days) }
    : id === 'firms' ? { at: 'tent', tent: DELIVERS[group].tent, part: PART[DELIVERS[group].part], tint: linear(DELIVERS[group].c) }
      : id === 'times' ? { at: 'map', sector: 1, chosen: null, hot: ALARM } : { at: 'map', sector: id === 'ai' ? 1 : mapSector, chosen: id === 'team' || id === 'ai' ? null : seen, ai: id === 'ai' }, [id, ar, d.en, d.ar, logo, n, days, group, mapSector, seen]);
  useEffect(() => { scenes.set(view, ar); }, [scenes, view, ar]);
  useEffect(() => { if (!d.logo) return setLogo(null); const i = new Image(); i.onload = () => setLogo(i); i.src = d.logo; }, [d.logo]);
  useEffect(() => { if (!note) return; const t = window.setTimeout(() => setNote(''), 3200); return () => window.clearTimeout(t); }, [note]);

  // Names over the map: people, camps, and the clock of an issue.
  const live = useRef({ id, d, chosen: seen, w }); useEffect(() => { live.current = { id, d, chosen: seen, w }; });
  useEffect(() => {
    const light = new Core(core.current!);
    scenes.onMap = (m: SiteMap) => {
      const L = live.current, box = over.current; if (!box) return;
      light.draw(m, L.id === 'ai' ? scenes.since : -1, scenes.kick, still);
      const state = box.querySelector<HTMLElement>('.qs-power'); if (state) { const t = scenes.since, k = Math.min(1, Math.max(0, (t - .2) / (END - 1.6))), { T: say, n: num } = L.w; state.style.visibility = t < 0 ? 'hidden' : 'visible'; state.classList.toggle('done', k >= 1); state.style.setProperty('--k', k.toFixed(3)); const [big, small] = state.children, to = k < 1 ? num(Math.round(k * 100), 0) + say('%', '٪') : modelName(L.d.ai.provider, L.d.ai.model), sub = t < STRIKE ? say('Gathering power', 'جمع الطاقة') : k < 1 ? say('Linking the AI to every camp', 'ربط الذكاء الاصطناعي بكل مخيم') : say('Upgraded: AI is linked to every camp', 'اكتملت الترقية: الذكاء الاصطناعي مرتبط بكل مخيم'); if (big.textContent !== to) big.textContent = to; if (small.textContent !== sub) small.textContent = sub; } const taken: number[][] = [], inside = (p: readonly number[] | null) => (p && (ar ? 1920 - p[0] : p[0]) > 1150 && (ar ? 1920 - p[0] : p[0]) < 1860 && p[1] > 110 && p[1] < 1010 ? p : null);
      box.querySelectorAll<HTMLElement>('.cl').forEach((el) => { const c = +el.dataset.c!; if (!L.chosen.has(c)) return put(el, null); const [x, z] = middle(c, m.sector), p = inside(m.project(x, m.ground(x, z) + 6, z)); if (!p || m.boot < 2 || taken.some((q) => Math.abs(q[0] - p[0]) < 86 && Math.abs(q[1] - p[1]) < 32)) return put(el, null); taken.push([p[0], p[1]]); put(el, p); });
      box.querySelectorAll<HTMLElement>('.who').forEach((el) => { const p = L.d.people.find((q) => q.id === el.dataset.p); if (!p) return; const [s, x, z] = spotOf(p); put(el, s === m.sector ? m.project(x, m.ground(x, z) + 4, z) : null); if (s === m.sector) { const q = m.project(x, m.ground(x, z) + 4, z); if (q) el.style.transform = `translate(${q[0].toFixed(1)}px,${(q[1] - 74).toFixed(1)}px)`; } });
      const c = box.querySelector<HTMLElement>('.qs-clock'); if (c) { const t = TENTS[ALARM]; put(c, m.project(t.x, m.ground(t.x, t.z) + 2, t.z)); }
    };
    return () => { scenes.onMap = () => {}; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes, ar]);

  const wrong = wrongs(d), bad = { en: wrong.en ? T('Write the company name.', 'اكتب اسم الشركة.') : '', cr: wrong.cr ? T('The registration number has 10 digits.', 'رقم السجل التجاري من ١٠ أرقام.') : '', vat: wrong.vat ? T('A VAT number has 15 digits and starts and ends with 3.', 'الرقم الضريبي من ١٥ رقمًا يبدأ وينتهي بالرقم ٣.') : '' };
  const { first } = useCompany();
  const blocked = id === 'company' ? known !== 'ready' || !!(bad.en || bad.cr || bad.vat) : id === 'season' && wrong.to;
  const go = (to: number) => { say(to < step ? 'back' : 'next'); setBack(to < step); setTried(false); setOpen(false); setLand(null); setTrouble(''); setStep(to); };
  const prev = () => { if (step) go(step - 1); else onHome(); };
  /** One thing at a time goes to the backend; what it refuses is said on the page. */
  const send = async (what: string, job: () => Promise<void>, failed?: Text) => { if (busy) return; setBusy(what); setTrouble(''); try { await job(); } catch (e) { say('error'); setTrouble(explain(e, failed)); } finally { setBusy(''); } };
  const next = () => { if (blocked) { say('error'); setTried(true); if (known === 'failed') void refresh(); return; } if (id === 'ready') void send('done', onDone); else go(step + 1); };
  const digits = (s: string) => s.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x)));
  // Where somebody can work, by the role.
  const spots = who.role === 'gm' ? ground.sectors.flatMap((at, i) => (at ? [{ at, name: X(SECTOR[i]), code: '', spot: { sector: i, camp: -1 } }] : []))
    : who.role === 'sup' ? ground.regions.map((r) => ({ at: r.id, name: `${X(r.name)}${T(', ', '، ')}${X(SECTOR[r.sector])}`, code: r.code, spot: { sector: r.sector, camp: r.camps.find((c) => c.spot >= 0)?.spot ?? -1 } }))
      : ground.regions.flatMap((r) => r.camps.map((c) => ({ at: c.id, name: `${T('Camp', 'مخيم')} ${N(c.name)}${T(', ', '، ')}${X(SECTOR[c.sector])}`, code: r.code, spot: { sector: c.sector, camp: c.spot } })));
  const spot = spots.find((x) => x.at === who.place) ?? spots[0], number = digits(who.phone).replace(/\D/g, '').replace(who.iso === 'IT' ? /^$/ : /^0+/, '');
  const missing = !who.name.trim() ? '' : number.length < 7 ? T('The phone number is too short. It is used to sign in.', 'رقم الهاتف قصير جدًا، وهو يُستخدم لتسجيل الدخول.') : '';
  const add = () => {
    if (!who.name.trim() || !spot) return; if (missing) { say('error'); setTried(true); return; }
    void send('add', async () => {
      const made = await createUser({ name: who.name.trim(), phone: `${who.code} ${number}`, email: '', work: { role: who.role, at: spot.at } });
      onAdd({ id: made.user.id, name: made.user.full_name, role: who.role, place: spot.name, password: made.temporary_password, spot: spot.spot }); setWho((q) => ({ ...q, name: '', phone: '' })); setTried(false);
    });
  };
  const drop = (p: Person) => void send(p.id, async () => { await removeUser(p.id); set({ people: d.people.filter((q) => q.id !== p.id) }); }, ['The person was not removed. Try again.', 'لم تتم إزالة الشخص. حاول مرة أخرى.']);
  const copy = (p: Person) => void navigator.clipboard?.writeText(p.password).then(() => setNote(T('The password was copied.', 'تم نسخ كلمة المرور.')), () => undefined);
  const hours = (h: number) => `${n(h, 1)} ${T('h', 'س')}`;
  const total = (list: typeof camps) => list.reduce((a, c) => ({ tents: a.tents + c.tents, people: a.people + c.pilgrims }), { tents: 0, people: 0 });
  /** While something is loaded, or when it could not be. */
  const wait = (state: string, retry: () => void) => (state === 'failed' ? <p className="qs-wait" role="alert">{T('This could not be loaded.', 'تعذّر التحميل.')} <button type="button" className="qs-link" onClick={retry}>{T('Try again', 'حاول مرة أخرى')}</button></p> : <p className="qs-wait" role="status">{T('Loading…', 'جارٍ التحميل…')}</p>);

  // Every key and every choice in the form has its sound; the steps have their own.
  const typed = (e: FormEvent) => { const t = e.target as HTMLInputElement; if (t.type === 'file') return say('pick'); const how = e.nativeEvent as InputEvent; if (t.id === 'qs-key' && connected(d.ai) !== connected({ ...d.ai, key: t.value })) return; say(how.inputType?.startsWith('delete') ? 'erase' : /[\d٠-٩]/.test(how.data ?? '') ? 'digit' : 'type'); };
  const picked = (e: MouseEvent) => { const b = (e.target as HTMLElement).closest('button'); if (b && !b.closest('.qs-foot')) say('pick'); };
  const page = () => {
    if (id === 'company') return <>
      <h1>{T('Is this your company?', 'هل هذه شركتك؟')}</h1>
      <p className="sub">{T('You signed in with this company. Check what is filled in and add what is missing.', 'سجّلت الدخول بهذه الشركة. راجع المكتوب وأضف الناقص.')}</p>
      <div className="qs-body">
        <Line id="qs-en" label={T('Company name', 'اسم الشركة')} err={tried ? bad.en : ''}><input id="qs-en" dir="auto" autoComplete="organization" value={d.en} maxLength={40} placeholder={T('In English', 'بالإنجليزية')} onChange={(e) => set({ en: e.target.value })} /></Line>
        <Line id="qs-ar" label={T('Arabic name', 'الاسم بالعربية')}><input id="qs-ar" dir="auto" value={d.ar} placeholder={T('Optional', 'اختياري')} onChange={(e) => set({ ar: e.target.value })} /></Line>
        <Line id="qs-cr" label={T('Registration no.', 'السجل التجاري')} err={tried ? bad.cr : ''} ok={!!d.cr && !bad.cr}><input id="qs-cr" dir="ltr" inputMode="numeric" value={d.cr} maxLength={10} placeholder={T('Optional, 10 digits', 'اختياري، ١٠ أرقام')} onChange={(e) => set({ cr: digits(e.target.value).replace(/\D/g, '') })} /></Line>
        <Line id="qs-vat" label={T('VAT number', 'الرقم الضريبي')} err={tried ? bad.vat : ''} ok={!!d.vat && !bad.vat}><input id="qs-vat" dir="ltr" inputMode="numeric" value={d.vat} maxLength={15} placeholder={T('Optional', 'اختياري')} onChange={(e) => set({ vat: digits(e.target.value).replace(/\D/g, '') })} /></Line>
        <Line id="qs-city" label={T('City', 'المدينة')}><input id="qs-city" dir="auto" value={d.city} placeholder={T('Optional', 'اختياري')} onChange={(e) => set({ city: e.target.value })} /></Line>
        <Line id="qs-tel" label={T('Phone', 'الهاتف')}><Dial id="qs-tel" w={w} iso={d.iso} number={d.phone} onIso={(iso) => set({ iso })} onNumber={(phone) => set({ phone })} /></Line>
        <button type="button" className="qs-logo" onClick={() => document.getElementById('qs-file')!.click()}><span>{d.logo ? <img src={d.logo} alt="" className={d.logo === emblem ? 'plain' : ''} /> : <GpmIcon name="plus" size={26} />}</span><div>{d.logo ? T('Change the logo', 'تغيير الشعار') : T('Add the company logo', 'إضافة شعار الشركة')}<small>{T('PNG or SVG with a clear background', 'PNG أو SVG بخلفية شفافة')}</small></div></button>
        <input id="qs-file" type="file" accept="image/png,image/svg+xml" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) logoOf(f).then((logo) => set({ logo }), () => setNote(T('This picture cannot be used. Choose a smaller PNG or SVG.', 'لا يمكن استخدام هذه الصورة. اختر ملف PNG أو SVG أصغر.'))); }} />
        {known === 'failed' && <p className="qs-err" role="alert">{T('The company could not be loaded. Continue tries again.', 'تعذّر تحميل بيانات الشركة. زر المتابعة يحاول مجددًا.')}</p>}
      </div></>;
    if (id === 'team') return <>
      <h1>{T('Who works with you?', 'من يعمل معك؟')}</h1>
      <p className="sub">{T('Everybody you add gets an account at once. Write down the password: it is shown only here.', 'كل من تضيفه يحصل على حساب فورًا. دوّن كلمة المرور، فهي تظهر هنا فقط.')}</p>
      <div className="qs-body">
        <div className="qs-roles" role="group" aria-label={T('Role', 'الدور')}>{TEAM.map((r) => <button type="button" key={r.k} style={tint(r.c)} aria-pressed={who.role === r.k} onClick={() => { setOpen(false); setWho({ ...who, role: r.k as RoleKey, place: '' }); }}><span className="qs-disc"><Rank k={r.k} size={34} /></span>{X(r.n)}</button>)}</div>
        <Line id="qs-name" label={T('Full name', 'الاسم الكامل')}><input id="qs-name" dir="auto" value={who.name} autoComplete="off" onChange={(e) => setWho({ ...who, name: e.target.value })} /></Line>
        <Line id="qs-mob" label={T('Phone', 'الهاتف')} err={tried ? missing : ''}><Dial id="qs-mob" w={w} iso={who.iso} number={who.phone} onIso={(iso, code) => setWho({ ...who, iso, code })} onNumber={(phone) => setWho({ ...who, phone })} /></Line>
        <div className="qs-has"><Line label={who.role === 'gm' ? T('Sector', 'القطاع') : who.role === 'sup' ? T('Region', 'المنطقة') : T('Camp', 'المخيم')}>
          {!spot ? ground.state === 'ready' ? <span className="qs-wait">{T('None yet. Add them in HAJJ 360.', 'لا يوجد بعد. أضفها من HAJJ 360.')}</span> : wait(ground.state, ground.retry)
            : who.role === 'gm' ? <div className="qs-seg">{spots.map((x) => <button type="button" key={x.at} aria-pressed={spot.at === x.at} onClick={() => setWho({ ...who, place: x.at })}>{x.name}</button>)}</div>
              : <button type="button" className="qs-pick" aria-expanded={open} onClick={() => setOpen(!open)}><Flag code={spot.code} /><span>{spot.name}</span><GpmIcon name="down" size={20} /></button>}</Line>
          {open && <div className="qs-drop">{spots.map((x) => <button type="button" key={x.at} aria-pressed={spot?.at === x.at} onClick={() => { setWho({ ...who, place: x.at }); setOpen(false); }}><Flag code={x.code} /><span>{x.name}</span></button>)}</div>}</div>
        <div className="qs-acts"><button type="button" className="qs-link" disabled={!who.name.trim() || !spot || !!busy} onClick={add}><GpmIcon name="plus" size={22} />{busy === 'add' ? T('Adding…', 'جارٍ الإضافة…') : T('Add person', 'إضافة شخص')}</button></div>
        <ul className="qs-crew">{[...d.people].reverse().map((p) => { const r = ROLES.find((q) => q.k === p.role)!; return <li key={p.id} style={tint(r.c)}><i><Rank k={p.role} size={34} /></i><span><b dir="auto">{p.name}</b><small>{X(r.n)}{T(', ', '، ')}{p.place}</small></span><code dir="ltr" title={T('First password', 'كلمة المرور الأولى')}>{p.password}</code><button type="button" className="qs-x" aria-label={T(`Copy the password of ${p.name}`, `نسخ كلمة مرور ${p.name}`)} onClick={() => copy(p)}><GpmIcon name="copy" size={20} /></button><button type="button" className="qs-x" disabled={!!busy} aria-label={T(`Remove ${p.name}`, `إزالة ${p.name}`)} onClick={() => drop(p)}><GpmIcon name="close" size={20} /></button></li>; })}</ul>
      </div></>;
    if (id === 'season') return <>
      <h1>{T('Which season are you preparing?', 'أي موسم تستعد له؟')}</h1>
      <p className="sub">{T('The countdown and every deadline are worked out from these dates.', 'يُحسب العد التنازلي وكل المواعيد النهائية من هذه التواريخ.')}</p>
      <div className="qs-body">
        <Line label={T('Hajj', 'الحج')}>{planned ? <div className="qs-date"><span className="qs-day">{N(d.year)} {T('AH', 'هـ')}{T(', ', '، ')}{N(d.year + 579)}</span></div> : <div className="qs-seg">{yearsFrom(first).map((y) => <button type="button" key={y} aria-pressed={d.year === y} onClick={() => set({ year: y, ...season(y) })}>{N(y)} {T('AH', 'هـ')}{T(', ', '، ')}{N(y === 1448 ? 2027 : 2028)}</button>)}</div>}</Line>
        <Dates w={w} from={d.from} to={d.to} arafat={day} onChange={set} />
        {wrong.to && <p className="qs-err" role="alert">{T('The last day is before the first day.', 'آخر يوم يسبق أول يوم.')}</p>}
        <Line label={T('Day of Arafat', 'يوم عرفة')}><div className="qs-date"><span className="qs-day">{date(day)}</span></div></Line>
      </div>
      <p className="sub">{T('Expected date by the Umm al-Qura calendar. The moon sighting confirms it.', 'التاريخ المتوقع حسب تقويم أم القرى، وتؤكده رؤية الهلال.')}</p></>;
    if (id === 'camps') return <>
      <h1>{T('These are your camps', 'هذه مخيماتك')}</h1>
      <p className="sub">{T('For your information. You can add and change them in HAJJ 360.', 'للاطلاع فقط. يمكنك إضافتها وتعديلها من HAJJ 360.')}</p>
      <div className="qs-body">{ground.state !== 'ready' ? wait(ground.state, ground.retry) : <>
        {lands.length ? <ul className="qs-lands" onPointerLeave={() => setLand(null)}>{lands.map((r) => <li className={`qs-land${land?.id === r.id ? ' on' : ''}`} key={r.id} onPointerEnter={() => setLand(r)}><Flag code={r.code} /><b>{X(r.name)}</b><small>{n(r.camps.length)} {r.camps.length === 1 ? T('camp', 'مخيم') : T('camps', 'مخيمات')}</small><em>{n(total(r.camps).people)}</em></li>)}</ul> : <p className="qs-wait">{T('No regions in this sector yet.', 'لا توجد مناطق في هذا القطاع بعد.')}</p>}
        <dl className="qs-sum">{([[camps.length, T('camps', 'مخيمات')], [total(camps).tents, T('tents', 'خيام')], [total(camps).people, T('pilgrims', 'حجاج')]] as const).map(([v, l]) => <div key={l}><dt>{l}</dt><dd>{n(v)}</dd></div>)}</dl></>}
      </div></>;
    if (id === 'firms') { const column = (gs: number[]) => <div>{gs.map((g) => <section key={g} className={group === g ? 'on' : ''} style={tint(GROUPS[g][2])} onPointerEnter={() => setGroup(g)}><h2><button type="button" aria-pressed={group === g} onClick={() => setGroup(g)}>{T(GROUPS[g][0], GROUPS[g][1])}</button></h2><ul>{firms.filter((c) => c.group === g || (g === 3 && c.group < 0)).map((c) => <li key={c.id}><span className="lg"><FirmLogo name={c.name} /></span>{(ar && ARABIC.get(c.name)) || c.name}</li>)}</ul></section>)}</div>; return <>
      <h1>{T('These are your contractors', 'هؤلاء مقاولوك')}</h1>
      <p className="sub">{T('For your information. You can add and change them in HAJJ 360.', 'للاطلاع فقط. يمكنك إضافتهم وتعديلهم من HAJJ 360.')}</p>
      <div className="qs-body">{heard !== 'ready' ? wait(heard, () => void refreshFirms()) : firms.length ? <div className="qs-firms">{column([0])}{column([1, 2, 3])}</div> : <p className="qs-wait">{T('No contractors yet.', 'لا يوجد مقاولون بعد.')}</p>}</div></>; }
    if (id === 'ai') return <>
      <h1>{T('Which AI powers your command center?', 'أي ذكاء اصطناعي يشغّل مركز قيادتك؟')}</h1>
      <p className="sub">{T('Paste your own API key and choose the model. You can change both at any time.', 'الصق مفتاح API الخاص بك واختر النموذج. يمكنك تغييرهما في أي وقت.')}</p>
      <div className="qs-body"><AiSetup w={w} ai={d.ai} onChange={(ai) => set({ ai })} onPower={(on) => { scenes.power(on); if (on) say('upgrade'); }} onKick={() => { scenes.kick = 1; }} />
        <p className="qs-hint">{T('Sample for now: the key is not checked, stored or sent anywhere.', 'تجريبي حاليًا: لا يُتحقق من المفتاح ولا يُحفظ ولا يُرسل إلى أي جهة.')}</p></div></>;
    if (id === 'times') return <>
      <h1>{T('How fast must an issue be solved?', 'ما المدة المسموحة لحل المشكلة؟')}</h1>
      <p className="sub">{T('When the time is up, the issue turns up on your quality board.', 'عند انتهاء المدة تظهر المشكلة على لوحة الجودة لديك.')}</p>
      <div className="qs-body">{PRIO.map((p, i) => <div key={p.k} style={tint(p.c)}><Line label={X(p.n)}><div className="qs-seg">{HOURS.map((h) => <button type="button" key={h} aria-pressed={d.limits[p.k] === h} onClick={() => { setPrio(i); set({ limits: { ...d.limits, [p.k]: h } }); }}>{hours(h)}</button>)}</div></Line></div>)}
        <Line label={T('Warn me after', 'نبّهني بعد')}><div className="qs-seg">{[50, 75, 90].map((v) => <button type="button" key={v} aria-pressed={d.warn === v} onClick={() => set({ warn: v })}>{N(`${v}%`)}</button>)}</div></Line></div></>;
    const all = total(ground.camps), crew = new Set([...ground.people, ...d.people.map((p) => p.id)]).size, rows: [string, string, number][] = [[T('Company', 'الشركة'), (ar && d.ar) || d.en, 0], [T('Team', 'الفريق'), crew ? `${n(crew)} ${crew === 1 ? T('person', 'شخص') : T('people', 'أشخاص')}` : '', 1], [T('Season', 'الموسم'), `${T('Hajj', 'حج')} ${N(d.year)}${T(', ', '، ')}${n(days)} ${T('days to Arafat', 'يومًا إلى عرفة')}`, 2], [T('Camps', 'المخيمات'), ground.state === 'ready' && ground.camps.length ? `${n(ground.camps.length)} ${T('camps', 'مخيمًا')}${T(', ', '، ')}${n(all.tents)} ${T('tents', 'خيمة')}` : '', 3], [T('Contractors', 'المقاولون'), firms.length ? `${n(firms.length)} ${firms.length === 1 ? T('company', 'شركة') : T('companies', 'شركة')}` : '', 4], [T('Response times', 'أوقات الاستجابة'), `${T('Critical in', 'الحرجة خلال')} ${hours(d.limits.Critical)}`, 5], [T('AI', 'الذكاء الاصطناعي'), power ? modelName(d.ai.provider, d.ai.model) : '', 6]];
    return <>
      <h1>{T('Everything is in place.', 'كل شيء في مكانه.')}</h1>
      <p className="sub">{d.people.length ? T('Your new people can sign in now, with their phone number and the password you wrote down.', 'يمكن لمن أضفتهم الدخول الآن برقم الهاتف وكلمة المرور التي دوّنتها.') : T('You can change all of this later from HAJJ 360.', 'يمكنك تغيير كل ذلك لاحقًا من HAJJ 360.')}</p>
      <dl className="qs-body qs-rows">{rows.map(([l, v, s]) => <div className="qs-line" key={l}><dt>{l}</dt><dd className={v ? '' : 'no'}>{v || T('Later', 'لاحقًا')}</dd><button type="button" className="qs-link" onClick={() => go(s)} aria-label={`${s === 3 || s === 4 ? T('View', 'عرض') : T('Edit', 'تعديل')} ${l}`}>{s === 3 || s === 4 ? T('View', 'عرض') : T('Edit', 'تعديل')}</button></div>)}</dl></>;
  };

  const p = PRIO[prio], limit = d.limits[p.k], ring = 2 * Math.PI * 150;
  const caption = id === 'season' ? T('days to the Day of Arafat', 'يومًا إلى يوم عرفة') : id === 'firms' ? [T('Structure and cooling', 'الهيكل والتبريد'), T('Beds and furnishing', 'الأسرّة والتجهيز'), T('Kitchen and meals', 'المطبخ والوجبات'), T('Fire safety', 'السلامة من الحريق')][group] : '';
  return (
    <div className="qs">
      <div className="qs-over" ref={over}>
        <canvas ref={core} aria-hidden="true" />
        {id === 'ai' && <div className="qs-power" role="status"><b /><span /></div>}
        {id === 'camps' || id === 'ready' ? CAMPS.map((c, i) => <span className="cl" data-c={i} key={c.code} style={tint(COUNTRIES[countryOf(i)]?.color)}><b>{N(c.code)}</b></span>) : null}
        {id === 'team' ? d.people.map((q) => <span className="who" data-p={q.id} key={q.id} style={tint(ROLES.find((r) => r.k === q.role)!.c)}><span dir={ar ? 'rtl' : 'ltr'}><Rank k={q.role} size={28} />{q.name}</span></span>) : null}
        {id === 'times' ? <div className="qs-clock"><svg viewBox="0 0 340 340" aria-hidden="true"><circle cx="170" cy="170" r="150" stroke="rgba(160,208,245,.16)" /><circle cx="170" cy="170" r="150" stroke="#7DD3FC" strokeDasharray={ring} strokeDashoffset={ring * (1 - d.warn / 100)} transform="rotate(-90 170 170)" /><circle cx="170" cy="170" r="150" stroke="#FB7185" strokeDasharray={`${ring * (1 - d.warn / 100)} ${ring}`} transform={`rotate(${-90 + 3.6 * d.warn} 170 170)`} /></svg><p dir={ar ? 'rtl' : 'ltr'}>{X(p.n)}{T(': solved within ', ': الحل خلال ')}{hours(limit)}<br />{T('Warning after ', 'تنبيه بعد ')}{hours(Math.round(limit * d.warn / 10) / 10)}</p></div> : null}
      </div>
      <div className="qs-veil" />
      {(id === 'camps' || id === 'ready') && <div className="qs-3d seg" role="group" aria-label={T('Sector', 'القطاع')}><div className="qs-seg">{[0, 1].map((s) => <button type="button" key={s} aria-pressed={sector === s} onClick={() => setSector(s)}>{X(SECTOR[s])}</button>)}</div></div>}
      {caption && <p className="qs-3d" key={caption}>{caption}</p>}
      <div className="qs-top"><span className="qs-brand">HAJJ<b>360</b></span><div>{speaker}<button type="button" onClick={onReplay}>{T('Watch intro again', 'مشاهدة المقدمة مجددًا')}</button>{langs}{leave}</div></div>
      <nav className="qs-dial" aria-label={T('Steps', 'الخطوات')}>
        <svg viewBox="0 0 1360 1360" aria-hidden="true" fill="none">
          <defs><linearGradient id="qs-g" x1="0" x2="1"><stop offset=".5" stopColor="#38BDF8" stopOpacity="0" /><stop offset="1" stopColor="#7FE3FF" /></linearGradient></defs>
          <circle cx="680" cy="680" r="632" stroke="rgba(127,200,240,.28)" /><circle cx="680" cy="680" r="560" stroke="rgba(127,200,240,.12)" /><circle cx="680" cy="680" r="480" stroke="rgba(127,200,240,.08)" />
          <g className="turn" style={{ transform: `rotate(${-step * 12 * (ar ? -1 : 1)}deg)` }}>{Array.from({ length: 180 }, (_, i) => <path key={i} d={`M${i % 6 ? 1302 : 1292} 680H1312`} stroke={i % 6 ? 'rgba(127,200,240,.3)' : '#7FE3FF'} strokeWidth="1.5" transform={`rotate(${i * 2} 680 680)`} />)}</g>
          {!still && <path className="beam" d="M680 680L1312 680" stroke="url(#qs-g)" strokeWidth="2" />}
        </svg>
        {STEPS.map((s, i) => <button type="button" key={s.id} className={`qs-stop${i === step ? ' on' : i < step ? ' done' : ''}`} aria-current={i === step ? 'step' : undefined} disabled={i > step} style={{ '--a': (i - step) * 12, opacity: Math.max(0, 1 - Math.max(0, Math.abs(i - step) - 1) * .3) } as CSSProperties} onClick={() => go(i)}><i>{i < step ? <GpmIcon name="check" size={22} /> : s.id === 'ready' ? <GpmIcon name="spark" size={22} /> : n(i + 1)}</i>{X(s.name)}</button>)}
      </nav>
      <form className="qs-form" noValidate onInput={typed} onClick={picked} onSubmit={(e) => { e.preventDefault(); if (id === 'team' && who.name.trim()) add(); else next(); }}>
        <div className={`qs-page${back ? ' back' : ''}`} key={id}>{page()}
        </div>
        {trouble && <p className="qs-trouble" role="alert">{X(trouble)}</p>}
        <div className="qs-foot"><button type="submit" className="wc-cta" disabled={!!busy}>{busy === 'done' ? T('Saving…', 'جارٍ الحفظ…') : id === 'ready' ? T('Open the command center', 'افتح مركز القيادة') : id === 'team' && who.name.trim() ? busy === 'add' ? T('Adding…', 'جارٍ الإضافة…') : T('Add person', 'إضافة شخص') : T('Continue', 'متابعة')}<GpmIcon name="chevron" size={24} /></button><button type="button" className="qs-quiet" onClick={prev}>{T('Back', 'رجوع')}</button>{!STEPS[step].must && !(id === 'ai' && power) && <button type="button" className="qs-quiet" onClick={() => go(step + 1)}>{T('Skip for now', 'تخطَّ الآن')}</button>}</div>
      </form>
      {note && <p className="qs-note" role="status">{note}</p>}
    </div>
  );
}
