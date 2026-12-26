/** The quick start: what the command center needs before it opens, one question at a time. */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { AiSetup, connected, type Ai } from './AiSetup';
import { Core, END, STRIKE } from './core';
import { Dates } from './Dates';
import { Dial } from './Dial';
import { PROVIDERS, modelName } from './models';
import type { Fx } from './sound';
import { FLAG_URL } from '../dashboard/assets';
import { CompanyLogo } from '../screens/contractor/logos';
import { CTR, GROUPS } from '../screens/contractor/roster';
import { CAMPS, COUNTRIES, TENTS, countryOf, type Words } from '../screens/site/data';
import { middle } from '../screens/site/drone';
import { VIEW, type SiteMap } from '../screens/site/field';
import { PART } from '../screens/site/tents';
import { put } from '../screens/site/ui';
import { ROLES } from '../shell/control/data';
import { Rank } from '../shell/control/ControlPanel';
import { GpmIcon } from '../shell/icons';
import { HERO } from './film';
import type { Scenes, View } from './scenes';
import { daysTo, hijriDay, iso, type Text } from './words';

const CODES = ['iq', 'my', 'sy', 'ru', 'eg', 'kg', 'kz', 'xk'];
const tint = (c?: string) => ({ '--c': c }) as CSSProperties;
const Flag = ({ i }: { i: number }) => <span className="qs-flag"><img src={FLAG_URL[CODES[i]]} alt="" /></span>;
export interface Person { id: number; name: string; phone: string; role: string; /** Sector, country or camp, as the role asks. */ place: string }
export interface Draft { en: string; ar: string; cr: string; vat: string; city: string; /** Country of the phone code. */ iso: string; phone: string; mail: string; logo: string; people: Person[]; year: number; from: string; to: string; lands: number[]; firms: string[]; limits: Record<string, number>; warn: number; ai: Ai }
export const YEARS = [1448, 1449];
const season = (y: number) => ({ from: iso(hijriDay(y, 11, 1)), to: iso(hijriDay(y, 12, 20)) });
export const EMPTY: Draft = { en: '', ar: '', cr: '', vat: '', city: '', iso: 'SA', phone: '', mail: '', logo: '', people: [], year: 1448, ...season(1448), lands: COUNTRIES.map((_, i) => i), firms: CTR.map((c) => c.k), limits: { Critical: 6, High: 24, Medium: 48, Low: 72 }, warn: 75, ai: { provider: PROVIDERS[0].id, model: PROVIDERS[0].models[0].id, key: '' } };
/** Stands in for the details that the account does not have yet; marked as a sample on the screen until the user writes over it. */
export const SAMPLE = { cr: '1010000000', vat: '300000000000003', city: 'Makkah', phone: '12 000 0000' };

export const STEPS: { id: string; name: Text; must: boolean }[] = [
  { id: 'company', name: ['Company', 'الشركة'], must: true }, { id: 'team', name: ['Team', 'الفريق'], must: false }, { id: 'season', name: ['Season', 'الموسم'], must: true }, { id: 'camps', name: ['Camps', 'المخيمات'], must: true },
  { id: 'firms', name: ['Contractors', 'المقاولون'], must: true }, { id: 'times', name: ['Response times', 'أوقات الاستجابة'], must: false }, { id: 'ai', name: ['AI setup', 'إعداد الذكاء الاصطناعي'], must: false }, { id: 'ready', name: ['Ready', 'جاهز'], must: true },
];
const PRIO: { k: string; n: Text; c: string }[] = [{ k: 'Critical', n: ['Critical', 'حرجة'], c: '#FB7185' }, { k: 'High', n: ['High', 'عالية'], c: '#F59E0B' }, { k: 'Medium', n: ['Medium', 'متوسطة'], c: '#7DD3FC' }, { k: 'Low', n: ['Low', 'منخفضة'], c: '#A9BBCD' }];
const HOURS = [2, 6, 24, 48, 72];
const KITCHEN = TENTS.findIndex((t) => t.kind === 'kitchen' && !!t.tpl);
/** What each group of contractors delivers, shown on a tent: the tent and the thing in it. */
const DELIVERS: { tent: number; part: string; c: string }[] = [{ tent: HERO, part: TENTS[HERO].eq.ac_split_24000btu ? 'ac_split_24000btu' : 'ac', c: '#38BDF8' }, { tent: HERO, part: TENTS[HERO].eq.bunk_beds ? 'bunk_beds' : 'sofa_beds', c: '#A78BFA' }, { tent: KITCHEN, part: 'cook', c: '#FBBF24' }, { tent: HERO, part: 'fire_extinguishers', c: '#34D399' }];
const linear = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
/** The tent on which a response time is explained. */
const ALARM = TENTS.findIndex((t) => t.sector === 1 && t.number === 23 && t.camp >= 0 && CAMPS[t.camp].code === '10/62');

function Line({ id, label, err, ok, tag, children }: { id?: string; label: string; err?: string; ok?: boolean; tag?: string | false; children: ReactNode }) {
  return <><div className="qs-line">{id ? <label htmlFor={id}>{label}</label> : <span className="lb">{label}</span>}{children}{tag ? <span className="qs-tag">{tag}</span> : ok && <GpmIcon name="check" size={22} className="ok" />}</div>{err && <p className="qs-err" role="alert">{err}</p>}</>;
}

export interface QuickStartProps { w: Words; emblem: string; scenes: Scenes; still: boolean; draft: Draft; setDraft: (f: (d: Draft) => Draft) => void; step: number; setStep: (n: number) => void; onDone: () => void; /** Back to the end of the film, where the welcome waits. */ onHome: () => void; /** The way to the dashboard and the switch of the sound. */ next: ReactNode; speaker: ReactNode; langs: ReactNode; say: (k: Fx) => void; onReplay: () => void }
export function QuickStart({ w, emblem, scenes, still, draft: d, setDraft, step, setStep, onDone, onHome, next: leave, speaker, langs, say, onReplay }: QuickStartProps) {
  const { T, X, N, n, ar } = w, set = (p: Partial<Draft>) => setDraft((q) => ({ ...q, ...p }));
  const [back, setBack] = useState(false), [tried, setTried] = useState(false), [sector, setSector] = useState(0), [group, setGroup] = useState(1), [prio, setPrio] = useState(0), [land, setLand] = useState<number | null>(null), [note, setNote] = useState('');
  const [who, setWho] = useState({ name: '', iso: 'SA', code: '+966', phone: '', role: 'gm', place: '0' }), [open, setOpen] = useState(false), [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const id = STEPS[step].id, over = useRef<HTMLDivElement>(null), core = useRef<HTMLCanvasElement>(null);
  const chosen = useMemo(() => new Set(d.lands.flatMap((i) => COUNTRIES[i].camps)), [d.lands]);
  const seen = useMemo(() => (id === 'camps' && land !== null ? new Set(COUNTRIES[land].camps) : chosen), [id, land, chosen]), power = connected(d.ai);
  const day = useMemo(() => hijriDay(d.year, 12, 9), [d.year]), days = daysTo(day);
  const date = (s: string | Date) => new Date(s).toLocaleDateString(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const last = d.people[d.people.length - 1], spotOf = (p: Person): [number, number, number] => { if (p.role === 'gm') { const s = +p.place, V = VIEW[s]; return [s, V.x, V.z]; } const c = p.role === 'sup' ? COUNTRIES[+p.place].camps[0] : +p.place; return [0, ...middle(c, 0)]; };
  const teamSector = last ? spotOf(last)[0] : 0, mapSector = id === 'team' ? teamSector : id === 'times' ? 1 : sector;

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
      box.querySelectorAll<HTMLElement>('.who').forEach((el) => { const p = L.d.people.find((q) => q.id === +el.dataset.p!); if (!p) return; const [s, x, z] = spotOf(p); put(el, s === m.sector ? m.project(x, m.ground(x, z) + 4, z) : null); if (s === m.sector) { const q = m.project(x, m.ground(x, z) + 4, z); if (q) el.style.transform = `translate(${q[0].toFixed(1)}px,${(q[1] - 74).toFixed(1)}px)`; } });
      const c = box.querySelector<HTMLElement>('.qs-clock'); if (c) { const t = TENTS[ALARM]; put(c, m.project(t.x, m.ground(t.x, t.z) + 2, t.z)); }
    };
    return () => { scenes.onMap = () => {}; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes, ar]);

  const bad = { en: d.en.trim() ? '' : T('Write the company name.', 'اكتب اسم الشركة.'), cr: /^\d{10}$/.test(d.cr) ? '' : T('The registration number has 10 digits.', 'رقم السجل التجاري من ١٠ أرقام.'), vat: !d.vat || /^3\d{13}3$/.test(d.vat) ? '' : T('A VAT number has 15 digits and starts and ends with 3.', 'الرقم الضريبي من ١٥ رقمًا يبدأ وينتهي بالرقم ٣.') };
  const blocked = id === 'company' ? !!(bad.en || bad.cr || bad.vat) : false;
  const go = (to: number) => { say(to < step ? 'back' : 'next'); setBack(to < step); setTried(false); setOpen(false); setLand(null); setStep(to); };
  const prev = () => { if (step) go(step - 1); else onHome(); };
  const next = () => { if (blocked) { say('error'); setTried(true); return; } if (id === 'ready') onDone(); else go(step + 1); };
  const add = () => { if (!who.name.trim()) return; setDraft((q) => ({ ...q, people: [...q.people, { id: Date.now(), name: who.name, role: who.role, place: who.place, phone: who.phone.trim() && `${who.code} ${who.phone.trim()}` }] })); setWho({ ...who, name: '', phone: '' }); };
  const place = (p: { role: string; place: string }) => (p.role === 'gm' ? T(['Arafat', 'Mina'][+p.place], ['عرفات', 'منى'][+p.place]) : p.role === 'sup' ? X(COUNTRIES[+p.place].name) : `${T('Camp', 'مخيم')} ${N(CAMPS[+p.place].code)}`);
  const digits = (s: string) => s.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x)));
  const hours = (h: number) => `${n(h, 1)} ${T('h', 'س')}`;
  const sum = { tents: TENTS.filter((t) => chosen.has(t.camp)).length, people: d.lands.reduce((a, i) => a + COUNTRIES[i].pilgrims, 0) };

  // Every key and every choice in the form has its sound; the steps have their own.
  const typed = (e: FormEvent) => { const t = e.target as HTMLInputElement; if (t.type === 'file') return say('pick'); const how = e.nativeEvent as InputEvent; if (t.id === 'qs-key' && connected(d.ai) !== connected({ ...d.ai, key: t.value })) return; say(how.inputType?.startsWith('delete') ? 'erase' : /[\d٠-٩]/.test(how.data ?? '') ? 'digit' : 'type'); };
  const picked = (e: MouseEvent) => { const b = (e.target as HTMLElement).closest('button'); if (b && !b.closest('.qs-foot')) say('pick'); };
  const sample = T('Sample', 'تجريبي');
  const page = () => {
    if (id === 'company') return <>
      <h1>{T('Is this your company?', 'هل هذه شركتك؟')}</h1>
      <p className="sub">{T('You signed in with this company, so it is already filled in. Check it and go on.', 'سجّلت الدخول بهذه الشركة، لذلك البيانات مكتوبة مسبقًا. راجعها وتابع.')}</p>
      <div className="qs-body">
        <Line id="qs-en" label={T('Company name', 'اسم الشركة')} err={tried ? bad.en : ''}><input id="qs-en" dir="auto" autoComplete="organization" value={d.en} maxLength={40} placeholder={T('In English', 'بالإنجليزية')} onChange={(e) => set({ en: e.target.value })} /></Line>
        <Line id="qs-ar" label={T('Arabic name', 'الاسم بالعربية')}><input id="qs-ar" dir="auto" value={d.ar} placeholder={T('Optional', 'اختياري')} onChange={(e) => set({ ar: e.target.value })} /></Line>
        <Line id="qs-cr" label={T('Registration no.', 'السجل التجاري')} err={tried ? bad.cr : ''} ok={!bad.cr} tag={d.cr === SAMPLE.cr && sample}><input id="qs-cr" dir="ltr" inputMode="numeric" value={d.cr} maxLength={10} placeholder={N('10') + T(' digits', ' أرقام')} onChange={(e) => set({ cr: digits(e.target.value).replace(/\D/g, '') })} /></Line>
        <Line id="qs-vat" label={T('VAT number', 'الرقم الضريبي')} err={tried ? bad.vat : ''} ok={!!d.vat && !bad.vat} tag={d.vat === SAMPLE.vat && sample}><input id="qs-vat" dir="ltr" inputMode="numeric" value={d.vat} maxLength={15} placeholder={T('Optional', 'اختياري')} onChange={(e) => set({ vat: digits(e.target.value).replace(/\D/g, '') })} /></Line>
        <Line id="qs-city" label={T('City', 'المدينة')} tag={d.city === SAMPLE.city && sample}><input id="qs-city" dir="auto" value={d.city} placeholder={T('Optional', 'اختياري')} onChange={(e) => set({ city: e.target.value })} /></Line>
        <Line id="qs-tel" label={T('Phone', 'الهاتف')} tag={d.phone === SAMPLE.phone && sample}><Dial id="qs-tel" w={w} iso={d.iso} number={d.phone} onIso={(iso) => set({ iso })} onNumber={(phone) => set({ phone })} /></Line>
        <button type="button" className="qs-logo" onClick={() => document.getElementById('qs-file')!.click()}><span>{d.logo ? <img src={d.logo} alt="" className={d.logo === emblem ? 'plain' : ''} /> : <GpmIcon name="plus" size={26} />}</span><div>{d.logo ? T('Change the logo', 'تغيير الشعار') : T('Add the company logo', 'إضافة شعار الشركة')}<small>{T('PNG or SVG with a clear background', 'PNG أو SVG بخلفية شفافة')}</small></div></button>
        <input id="qs-file" type="file" accept="image/png,image/svg+xml" hidden onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => set({ logo: String(r.result) }); r.readAsDataURL(f); }} />
      </div></>;
    if (id === 'team') return <>
      <h1>{T('Who works with you?', 'من يعمل معك؟')}</h1>
      <p className="sub">{T('Add the first people now, or skip this and do it later.', 'أضف أول الأشخاص الآن، أو تخطَّ هذه الخطوة وأكملها لاحقًا.')}</p>
      <div className="qs-body">
        <div className="qs-roles" role="group" aria-label={T('Role', 'الدور')}>{ROLES.map((r) => <button type="button" key={r.k} style={tint(r.c)} aria-pressed={who.role === r.k} onClick={() => { setOpen(false); setWho({ ...who, role: r.k, place: r.k === 'cm' || r.k === 'am' ? String(COUNTRIES[0].camps[0]) : '0' }); }}><span className="qs-disc"><Rank k={r.k} size={34} /></span>{X(r.n)}</button>)}</div>
        <Line id="qs-name" label={T('Full name', 'الاسم الكامل')}><input id="qs-name" dir="auto" value={who.name} autoComplete="off" onChange={(e) => setWho({ ...who, name: e.target.value })} /></Line>
        <Line id="qs-mob" label={T('Phone', 'الهاتف')}><Dial id="qs-mob" w={w} iso={who.iso} number={who.phone} onIso={(iso, code) => setWho({ ...who, iso, code })} onNumber={(phone) => setWho({ ...who, phone })} /></Line>
        <div className="qs-has"><Line label={who.role === 'gm' ? T('Sector', 'القطاع') : who.role === 'sup' ? T('Region', 'المنطقة') : T('Camp', 'المخيم')}>
          {who.role === 'gm' ? <div className="qs-seg">{[0, 1].map((s) => <button type="button" key={s} aria-pressed={who.place === String(s)} onClick={() => setWho({ ...who, place: String(s) })}>{place({ role: 'gm', place: String(s) })}</button>)}</div>
            : <button type="button" className="qs-pick" aria-expanded={open} onClick={() => setOpen(!open)}><Flag i={who.role === 'sup' ? +who.place : countryOf(+who.place)} /><span>{place(who)}</span><GpmIcon name="down" size={20} /></button>}</Line>
          {open && <div className="qs-drop">{(who.role === 'sup' ? COUNTRIES.map((_, i) => i) : COUNTRIES.flatMap((c) => c.camps)).map((i) => <button type="button" key={i} onClick={() => { setWho({ ...who, place: String(i) }); setOpen(false); }}><Flag i={who.role === 'sup' ? i : countryOf(i)} />{place({ role: who.role, place: String(i) })}</button>)}</div>}</div>
        <div className="qs-acts"><button type="button" className="qs-link" disabled={!who.name.trim()} onClick={add}><GpmIcon name="plus" size={22} />{T('Add person', 'إضافة شخص')}</button><button type="button" className="qs-link" onClick={() => setNote(T('The Excel upload is not connected yet. Add people one by one for now.', 'رفع ملف Excel غير متصل بعد. أضف الأشخاص واحدًا واحدًا حاليًا.'))}><GpmIcon name="open" size={22} />{T('Upload an Excel list', 'رفع قائمة Excel')}</button></div>
        <ul className="qs-crew">{[...d.people].reverse().map((p) => { const r = ROLES.find((q) => q.k === p.role)!; return <li key={p.id} style={tint(r.c)}><i><Rank k={p.role} size={34} /></i><span><b dir="auto">{p.name}</b><small>{X(r.n)}{T(', ', '، ')}{place(p)}</small></span><button type="button" className="qs-x" aria-label={T(`Remove ${p.name}`, `إزالة ${p.name}`)} onClick={() => set({ people: d.people.filter((q) => q.id !== p.id) })}><GpmIcon name="close" size={20} /></button></li>; })}</ul>
      </div></>;
    if (id === 'season') return <>
      <h1>{T('Which season are you preparing?', 'أي موسم تستعد له؟')}</h1>
      <p className="sub">{T('The countdown and every deadline are worked out from these dates.', 'يُحسب العد التنازلي وكل المواعيد النهائية من هذه التواريخ.')}</p>
      <div className="qs-body">
        <Line label={T('Hajj', 'الحج')}><div className="qs-seg">{YEARS.map((y) => <button type="button" key={y} aria-pressed={d.year === y} onClick={() => set({ year: y, ...season(y) })}>{N(y)} {T('AH', 'هـ')}{T(', ', '، ')}{N(y === 1448 ? 2027 : 2028)}</button>)}</div></Line>
        <Dates w={w} from={d.from} to={d.to} arafat={day} onChange={set} />
        <Line label={T('Day of Arafat', 'يوم عرفة')}><div className="qs-date"><span className="qs-day">{date(day)}</span></div></Line>
      </div>
      <p className="sub">{T('Expected date by the Umm al-Qura calendar. The moon sighting confirms it.', 'التاريخ المتوقع حسب تقويم أم القرى، وتؤكده رؤية الهلال.')}</p></>;
    if (id === 'camps') return <>
      <h1>{T('These are your camps', 'هذه مخيماتك')}</h1>
      <p className="sub">{T('For your information. They were entered for you in advance, from the Hajj 2027 catalogue.', 'للاطلاع فقط. أُدخلت لك مسبقًا من كتالوج حج ٢٠٢٧.')}</p>
      <div className="qs-body"><ul onPointerLeave={() => setLand(null)}>{COUNTRIES.map((c, i) => <li className={`qs-land${land === i ? ' on' : ''}`} key={c.key} onPointerEnter={() => setLand(i)}><Flag i={i} /><b>{X(c.name)}</b><small>{n(c.camps.length)} {c.camps.length === 1 ? T('camp', 'مخيم') : T('camps', 'مخيمات')}</small><em>{n(c.pilgrims)}</em></li>)}</ul>
        <dl className="qs-sum">{([[chosen.size, T('camps', 'مخيمات')], [sum.tents, T('tents', 'خيام')], [sum.people, T('pilgrims', 'حجاج')]] as const).map(([v, l]) => <div key={l}><dt>{l}</dt><dd>{n(v)}</dd></div>)}</dl>
      </div></>;
    if (id === 'firms') { const column = (gs: number[]) => <div>{gs.map((g) => <section key={g} className={group === g ? 'on' : ''} style={tint(GROUPS[g][2])} onPointerEnter={() => setGroup(g)}><h2><button type="button" aria-pressed={group === g} onClick={() => setGroup(g)}>{T(GROUPS[g][0], GROUPS[g][1])}</button></h2><ul>{CTR.filter((c) => c.g === g).map((c) => <li key={c.k}><span className="lg"><CompanyLogo id={c.k} /></span>{X(c.n)}</li>)}</ul></section>)}</div>; return <>
      <h1>{T('These are your contractors', 'هؤلاء مقاولوك')}</h1>
      <p className="sub">{T('For your information. They were entered for you in advance; you can change them later in HAJJ 360.', 'للاطلاع فقط. أُدخلوا لك مسبقًا، ويمكنك تعديلهم لاحقًا من HAJJ 360.')}</p>
      <div className="qs-body"><div className="qs-firms">{column([0])}{column([1, 2, 3])}</div></div></>; }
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
    const rows: [string, string, number][] = [[T('Company', 'الشركة'), (ar && d.ar) || d.en, 0], [T('Team', 'الفريق'), d.people.length ? `${n(d.people.length)} ${d.people.length === 1 ? T('person', 'شخص') : T('people', 'أشخاص')}` : '', 1], [T('Season', 'الموسم'), `${T('Hajj', 'حج')} ${N(d.year)}${T(', ', '، ')}${n(days)} ${T('days to Arafat', 'يومًا إلى عرفة')}`, 2], [T('Camps', 'المخيمات'), `${n(chosen.size)} ${T('camps', 'مخيمًا')}${T(', ', '، ')}${n(sum.tents)} ${T('tents', 'خيمة')}`, 3], [T('Contractors', 'المقاولون'), d.firms.length ? `${n(d.firms.length)} ${T('companies', 'شركة')}` : '', 4], [T('Response times', 'أوقات الاستجابة'), `${T('Critical in', 'الحرجة خلال')} ${hours(d.limits.Critical)}`, 5], [T('AI', 'الذكاء الاصطناعي'), power ? modelName(d.ai.provider, d.ai.model) : '', 6]];
    return <>
      <h1>{T('Everything is in place.', 'كل شيء في مكانه.')}</h1>
      <p className="sub">{d.people.length ? T('Your people get their sign-in details as soon as you open the command center.', 'يتلقى فريقك بيانات الدخول بمجرد فتح مركز القيادة.') : T('You can change all of this later from HAJJ 360.', 'يمكنك تغيير كل ذلك لاحقًا من HAJJ 360.')}</p>
      <dl className="qs-body qs-rows">{rows.map(([l, v, s]) => <div className="qs-line" key={l}><dt>{l}</dt><dd className={v ? '' : 'no'}>{v || T('Later', 'لاحقًا')}</dd><button type="button" className="qs-link" onClick={() => go(s)} aria-label={`${s === 3 || s === 4 ? T('View', 'عرض') : T('Edit', 'تعديل')} ${l}`}>{s === 3 || s === 4 ? T('View', 'عرض') : T('Edit', 'تعديل')}</button></div>)}</dl></>;
  };

  const p = PRIO[prio], limit = d.limits[p.k], ring = 2 * Math.PI * 150;
  const caption = id === 'season' ? T('days to the Day of Arafat', 'يومًا إلى يوم عرفة') : id === 'firms' ? [T('Structure and cooling', 'الهيكل والتبريد'), T('Beds and furnishing', 'الأسرّة والتجهيز'), T('Kitchen and meals', 'المطبخ والوجبات'), T('Fire safety', 'السلامة من الحريق')][group] : '';
  return (
    <div className="qs">
      <div className="qs-over" ref={over}>
        <canvas ref={core} aria-hidden="true" />
        {id === 'ai' && <div className="qs-power" role="status"><b /><span /></div>}
        {id === 'camps' || id === 'ready' ? CAMPS.map((c, i) => <span className="cl" data-c={i} key={c.code} style={tint(COUNTRIES[countryOf(i)].color)}><b>{N(c.code)}</b></span>) : null}
        {id === 'team' ? d.people.map((q) => <span className="who" data-p={q.id} key={q.id} style={tint(ROLES.find((r) => r.k === q.role)!.c)}><span dir={ar ? 'rtl' : 'ltr'}><Rank k={q.role} size={28} />{q.name}</span></span>) : null}
        {id === 'times' ? <div className="qs-clock"><svg viewBox="0 0 340 340" aria-hidden="true"><circle cx="170" cy="170" r="150" stroke="rgba(160,208,245,.16)" /><circle cx="170" cy="170" r="150" stroke="#7DD3FC" strokeDasharray={ring} strokeDashoffset={ring * (1 - d.warn / 100)} transform="rotate(-90 170 170)" /><circle cx="170" cy="170" r="150" stroke="#FB7185" strokeDasharray={`${ring * (1 - d.warn / 100)} ${ring}`} transform={`rotate(${-90 + 3.6 * d.warn} 170 170)`} /></svg><p dir={ar ? 'rtl' : 'ltr'}>{X(p.n)}{T(': solved within ', ': الحل خلال ')}{hours(limit)}<br />{T('Warning after ', 'تنبيه بعد ')}{hours(Math.round(limit * d.warn / 10) / 10)}</p></div> : null}
      </div>
      <div className="qs-veil" />
      {(id === 'camps' || id === 'ready') && <div className="qs-3d seg" role="group" aria-label={T('Sector', 'القطاع')}><div className="qs-seg">{[0, 1].map((s) => <button type="button" key={s} aria-pressed={sector === s} onClick={() => setSector(s)}>{place({ role: 'gm', place: String(s) })}</button>)}</div></div>}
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
        <div className="qs-foot"><button type="submit" className="wc-cta">{id === 'ready' ? T('Open the command center', 'افتح مركز القيادة') : id === 'team' && who.name.trim() ? T('Add and go on', 'أضف وتابع') : T('Continue', 'متابعة')}<GpmIcon name="chevron" size={24} /></button><button type="button" className="qs-quiet" onClick={prev}>{T('Back', 'رجوع')}</button>{!STEPS[step].must && !(id === 'ai' && power) && <button type="button" className="qs-quiet" onClick={() => { if (id === 'team') set({ people: d.people }); go(step + 1); }}>{T('Skip for now', 'تخطَّ الآن')}</button>}</div>
      </form>
      {note && <p className="qs-note" role="status">{note}</p>}
    </div>
  );
}
