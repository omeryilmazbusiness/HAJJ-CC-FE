/** The settings behind the button in the header: a list, and what is chosen there opens beside it as a second tab. */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { API_BASE_URL } from '../../api/base';
import { IDLE_TIMEOUT_MINUTES, useAuth } from '../../auth/AuthContext';
import { AuthApiError } from '../../auth/types';
import { useLocale } from '../../i18n/LocaleContext';
import { isStrongPassword } from '../../pages/PasswordChangePage';
import { dialCodes } from '../../welcome/Dial';
import { latin } from '../../welcome/words';
import { NO_AI, yearsFrom } from '../../welcome/draft';
import { PROVIDERS, modelName, providerOf } from '../../welcome/models';
import { GpmIcon, type IconName } from '../icons';
import { Soft } from '../Soft';
import type { HeaderScreen } from '../GpmHeader';
import { CodeGuide } from './CodeGuide';
import { Support } from './Support';
import { season, useCompanyForm, wrongs } from './company';
import { SeasonActs } from './SeasonActs';
import { change, keyOfAi, reset, setKeyOfAi, useSettings } from './store';
import '../control/controlPanel.css';
import './settings.css';

type Text = readonly [string, string];
export type Section = 'profile' | 'security' | 'display' | 'start' | 'notify' | 'company' | 'times' | 'ai' | 'support' | 'code' | 'about';
interface Choice<K> { k: K; n: Text; sub?: string; c?: string }

const LIST: { name: Text; items: { k: Section; icon: IconName; n: Text }[] }[] = [
  { name: ['Account', 'الحساب'], items: [{ k: 'profile', icon: 'person', n: ['Profile', 'الملف الشخصي'] }, { k: 'security', icon: 'imtithal', n: ['Password and sign-in', 'كلمة المرور والدخول'] }] },
  { name: ['Application', 'التطبيق'], items: [{ k: 'display', icon: 'screen', n: ['Language and display', 'اللغة والعرض'] }, { k: 'start', icon: 'start', n: ['After sign-in', 'بعد تسجيل الدخول'] }, { k: 'notify', icon: 'bell', n: ['Notifications', 'الإشعارات'] }] },
  { name: ['Operation', 'التشغيل'], items: [{ k: 'company', icon: 'company', n: ['Company and season', 'الشركة والموسم'] }, { k: 'times', icon: 'sla', n: ['Response times', 'أوقات الاستجابة'] }, { k: 'ai', icon: 'spark', n: ['Artificial intelligence', 'الذكاء الاصطناعي'] }] },
  { name: ['Help', 'المساعدة'], items: [{ k: 'support', icon: 'support', n: ['Support', 'الدعم'] }, { k: 'code', icon: 'code', n: ['Code guide', 'دليل الرموز'] }, { k: 'about', icon: 'info', n: ['About', 'حول التطبيق'] }] },
];
const ALL = LIST.flatMap((g) => g.items);
const SCREENS: Choice<HeaderScreen>[] = [
  { k: 'main', n: ['Dashboard 1', 'اللوحة ١'] }, { k: 'dash2', n: ['Dashboard 2', 'اللوحة ٢'] }, { k: 'camp', n: ['Camps and tents', 'المخيمات والخيام'] },
  { k: 'qr', n: ['QR codes', 'رموز QR'] }, { k: 'qms', n: ['QMS issues', 'مشكلات الجودة'] }, { k: 'tasks', n: ['Tasks', 'المهام'] }, { k: 'contractor', n: ['Contractors', 'المقاولون'] },
];
const EVENTS: { k: string; n: Text; icon: IconName; c: string }[] = [
  { k: 'critical', n: ['New critical issue', 'مشكلة حرجة جديدة'], icon: 'issue', c: '#FB7185' }, { k: 'blocked', n: ['Issue is blocked', 'مشكلة متوقفة'], icon: 'blocked', c: '#FBBF24' },
  { k: 'review', n: ['Repair waits for approval', 'إصلاح ينتظر الموافقة'], icon: 'done', c: '#38BDF8' }, { k: 'warning', n: ['Time limit is close', 'اقتراب المهلة'], icon: 'sla', c: '#A5B4FC' }, { k: 'daily', n: ['Summary of the day', 'ملخص اليوم'], icon: 'calendar', c: '#34D399' },
];
const CHANNELS: Choice<string>[] = [{ k: 'app', n: ['App', 'التطبيق'] }, { k: 'mail', n: ['Email', 'البريد'] }, { k: 'sms', n: ['SMS', 'رسالة'] }];
const PRIOS: Choice<string>[] = [{ k: 'Critical', n: ['Critical', 'حرجة'], c: '#FB7185' }, { k: 'High', n: ['High', 'عالية'], c: '#F59E0B' }, { k: 'Medium', n: ['Medium', 'متوسطة'], c: '#7DD3FC' }, { k: 'Low', n: ['Low', 'منخفضة'], c: '#A9BBCD' }];
const tint = (c?: string) => ({ '--c': c }) as CSSProperties;
const arDigits = (s: string) => s.replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]);

/** The middle of a picture as a small square. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement('canvas'); cv.width = cv.height = 192;
    cv.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 192, 192);
    return cv.toDataURL('image/jpeg', .86);
  } finally { URL.revokeObjectURL(url); }
}

export interface SettingsPanelProps { open: boolean; active: HeaderScreen; onClose: () => void; onWelcome?: () => void; signingOut: boolean; onSignOut: (all: boolean) => void }

export function SettingsPanel({ open, active, onClose, onWelcome, signingOut, onSignOut }: SettingsPanelProps) {
  const { locale, setLocale, t: words } = useLocale(), { user, completePasswordChange } = useAuth(), s = useSettings();
  const ar = locale === 'ar', T = (en: string, a: string) => (ar ? a : en), t = (x: Text) => x[ar ? 1 : 0], D = (x: string | number) => (ar ? arDigits(String(x)) : String(x));
  /** The second tab stays when the list is in front again. */
  const [tab, setTab] = useState<Section | null>(null), [front, setFront] = useState(false), [pick, setPick] = useState(''), [ask, setAsk] = useState(false), [badPhoto, setBadPhoto] = useState(false);
  const box = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null);
  const section = front && tab ? tab : null;
  const show = (k: Section | null) => { setPick(''); setAsk(false); if (k) setTab(k); setFront(!!k); };

  const was = useRef(false);
  useEffect(() => { if (open && !was.current) { setTab(null); setFront(false); setPick(''); setAsk(false); } was.current = open; }, [open]);
  useEffect(() => { if (open) box.current?.focus({ preventScroll: true }); }, [open, section]);
  const back = useRef(() => {});
  useEffect(() => { back.current = () => { if (pick) setPick(''); else if (ask) setAsk(false); else if (section) show(null); else onClose(); }; });
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') back.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // The company, the season and the time limits are the same record that the quick start fills in.
  const { state: known, form: setup, set, said, planned, active: started, over } = useCompanyForm(), wrong = wrongs(setup), ai = s.ai ?? NO_AI;
  const codes = useMemo(() => (section === 'company' ? dialCodes(ar) : []), [section, ar]);
  const name = user?.full_name || words.dashboard.accountLabel;
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join(ar ? ' ' : '').toUpperCase();

  // Pieces
  const Block = (title: string, ...body: ReactNode[]) => <section key={title || 'first'} className="st-block">{title && <h3>{title}</h3>}{body}</section>;
  const Line = (label: string, body: ReactNode, more?: ReactNode) => <div key={label} className="cp-line"><div className="cp-lr"><span className="cp-lb">{label}</span>{body}</div>{more}</div>;
  const Fact = (label: string, value?: ReactNode, ltr = false) => value ? Line(label, <span className="cp-fix" dir={ltr ? 'ltr' : undefined}>{value}</span>) : null;
  function Seg<K extends string | number>(label: string, l: Choice<K>[], val: K, on: (k: K) => void, c?: string) {
    return Line(label, <span className="cp-seg" role="group" aria-label={label} style={tint(c)}>{l.map((o) => <button key={o.k} type="button" aria-pressed={o.k === val} onClick={() => on(o.k)}>{t(o.n)}</button>)}</span>);
  }
  const Toggle = (label: string, on: boolean, set: (on: boolean) => void, about?: string) => <div key={label} className="cp-line"><button type="button" role="switch" aria-checked={on} className="st-switch" onClick={() => set(!on)}><span>{label}{about && <small>{about}</small>}</span><i /></button></div>;
  const Pick = (k: string, label: string, l: Choice<string>[], val: string, on: (k: string) => void, shown?: string) => {
    const opened = pick === k, cur = l.find((o) => o.k === val);
    return Line(label, <button type="button" className="cp-val" aria-expanded={opened} onClick={() => setPick(opened ? '' : k)}><span>{shown ?? (cur ? t(cur.n) : val)}</span><GpmIcon name="down" size={16} /></button>,
      <div className={`cp-fold${opened ? ' open' : ''}`} inert={!opened}><div><ul>{opened && l.map((o) => <li key={o.k}><button type="button" aria-pressed={o.k === val} onClick={() => { on(o.k); setPick(''); }}><span>{t(o.n)}</span>{o.sub && <small dir="ltr">{o.sub}</small>}{o.k === val && <GpmIcon name="check" size={18} />}</button></li>)}</ul></div></div>);
  };
  const Input = (k: string, label: string, val: string, on: (v: string) => void, o: { hint?: string; ltr?: boolean; wrong?: string; type?: string } = {}) => (
    <div key={k} className="cp-line"><label className="cp-lr"><span className="cp-lb">{label}</span><input type={o.type ?? 'text'} dir={o.ltr ? 'ltr' : 'auto'} value={val} placeholder={o.hint} aria-invalid={!!o.wrong} autoComplete="off" spellCheck={false} onChange={(e) => on(e.target.value)} /></label>{o.wrong && <p className="cp-need">{o.wrong}</p>}</div>
  );
  const Act = (label: string, icon: IconName, on: () => void, o: { red?: boolean; off?: boolean } = {}) => <button key={label} type="button" className={`st-act${o.red ? ' red' : ''}`} disabled={o.off} onClick={on}><GpmIcon name={icon} size={20} /><span>{label}</span></button>;
  const Note = (text: string) => <p key={text} className="st-note">{text}</p>;
  const Face = (size: number) => <span className="st-face" style={{ width: size, height: size, fontSize: size * .34 }}>{s.photo ? <img src={s.photo} alt="" /> : initials}</span>;
  const here = T('Kept in this browser, for your account.', 'تُحفظ في هذا المتصفح لحسابك.');
  const hours = (h: number): Choice<number> => ({ k: h, n: [`${h} h`, `${arDigits(String(h))} س`] });
  const model = modelName(ai.provider, ai.model);
  const Kept = (text: string) => <p key="kept" className={`st-note${said === 'saved' ? ' ok' : Array.isArray(said) || known === 'failed' ? ' bad' : ''}`} role="status">{known === 'failed' ? T('The company could not be loaded. Open the settings again.', 'تعذّر تحميل بيانات الشركة. افتح الإعدادات مجددًا.') : said === 'saving' ? T('Saving…', 'جارٍ الحفظ…') : said === 'saved' ? T('Saved for the whole company.', 'تم الحفظ للشركة كلها.') : said ? t(said) : text}</p>;

  const about: Record<Section, string> = {
    profile: name,
    security: T(`Signs out after ${Math.min(s.idle, IDLE_TIMEOUT_MINUTES)} min without activity`, `خروج تلقائي بعد ${D(Math.min(s.idle, IDLE_TIMEOUT_MINUTES))} دقيقة دون نشاط`),
    display: `${T('English', 'العربية')} · ${s.motion === 'full' ? T('Full motion', 'حركة كاملة') : T('Calm', 'هادئ')}`,
    start: t(SCREENS.find((x) => x.k === s.screen)!.n),
    notify: T(`${Object.values(s.notify).filter((x) => x.length).length} of ${EVENTS.length} on`, `${D(Object.values(s.notify).filter((x) => x.length).length)} من ${D(EVENTS.length)} مفعّلة`),
    company: [(ar && setup.ar) || setup.en, T(`${setup.year} AH`, `${D(setup.year)} هـ`)].filter(Boolean).join(' · '),
    times: T(`Critical in ${setup.limits.Critical} h`, `الحرجة خلال ${D(setup.limits.Critical)} س`),
    ai: model,
    support: T('Write to us, day or night', 'راسلنا ليلًا أو نهارًا'),
    code: T('What the code under a QR means', 'معنى الرمز المطبوع أسفل QR'),
    about: T('Version and connection', 'الإصدار والاتصال'),
  };

  const PAGE: Record<Section, () => ReactNode> = {
    profile: () => <>
      <div className="st-who">{Face(92)}<div><h3>{name}</h3><p>{[...new Set(user?.roles.map((r) => r.role_name))].join(', ')}{user && ` · ${user.tenant.name}`}</p>
        <span><button type="button" onClick={() => file.current?.click()}>{s.photo ? T('Change photo', 'تغيير الصورة') : T('Add photo', 'إضافة صورة')}</button>{s.photo && <button type="button" onClick={() => change({ photo: '' })}>{T('Remove', 'إزالة')}</button>}</span></div>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setBadPhoto(false); shrink(f).then((photo) => change({ photo }), () => setBadPhoto(true)); }} /></div>
      {badPhoto && <p className="cg-say bad" role="alert">{T('This picture cannot be opened. Try a JPG or PNG.', 'تعذّر فتح هذه الصورة. جرّب JPG أو PNG.')}</p>}
      {Block(T('Contact', 'التواصل'), Fact(T('Email', 'البريد'), user?.email ?? T('Not entered', 'غير مدخل'), !!user?.email), Fact(T('Phone', 'الهاتف'), user?.phone ?? T('Not entered', 'غير مدخل'), !!user?.phone))}
      {Block(T('Access', 'الصلاحية'), Fact(T('Company', 'الشركة'), user?.tenant.name), Fact(T('Role', 'الدور'), user?.roles.map((r) => r.role_name).join(', ')), Fact(T('Status', 'الحالة'), user?.status === 'active' ? T('Active', 'نشط') : user?.status), Fact(T('Permissions', 'الأذونات'), user && D(user.permissions.length)))}
      {Note(T('Name, contact and role come from your account. The photo is kept in this browser.', 'الاسم وبيانات التواصل والدور من حسابك. أما الصورة فتُحفظ في هذا المتصفح.'))}
    </>,
    security: () => <>
      {Block(T('Change password', 'تغيير كلمة المرور'), <Password key="p" T={T} errors={words.errors} rule={words.passwordChange.requirements} onSave={completePasswordChange} />)}
      {Block(T('Automatic sign-out', 'الخروج التلقائي'), Seg(T('Without activity', 'دون نشاط'), [5, 10, 15, 30].filter((m) => m <= IDLE_TIMEOUT_MINUTES).map((m) => ({ k: m, n: [`${m} min`, `${arDigits(String(m))} د`] as Text })), Math.min(s.idle, IDLE_TIMEOUT_MINUTES), (idle) => change({ idle })))}
      {Block(T('Sign out', 'تسجيل الخروج'), Act(T('On this device', 'من هذا الجهاز'), 'exit', () => onSignOut(false), { off: signingOut }), ask ? <div key="ask" className="cp-ask"><p>{T('Sign out everywhere? Every device will need the password again.', 'الخروج من كل الأجهزة؟ سيطلب كل جهاز كلمة المرور من جديد.')}</p><button type="button" className="cp-quiet" onClick={() => setAsk(false)}>{T('Stay signed in', 'البقاء')}</button><button type="button" className="cp-go red" disabled={signingOut} onClick={() => onSignOut(true)}>{T('Sign out', 'خروج')}</button></div> : Act(T('On all devices', 'من جميع الأجهزة'), 'blocked', () => setAsk(true), { red: true, off: signingOut }))}
    </>,
    display: () => <>
      {Block('', Seg(T('Language', 'اللغة'), [{ k: 'en', n: ['English', 'English'] }, { k: 'ar', n: ['العربية', 'العربية'] }], locale, setLocale), Seg(T('Motion', 'الحركة'), [{ k: 'full', n: ['Full', 'كاملة'] }, { k: 'calm', n: ['Calm', 'هادئة'] }], s.motion, (motion) => change({ motion })))}
      {Note(T('Calm opens windows and screens without movement.', 'الوضع الهادئ يفتح النوافذ والشاشات دون حركة.'))}
      {Block(T('In the header', 'في الشريط العلوي'), Toggle(T('Days to the Hajj', 'الأيام المتبقية للحج'), s.days, (days) => change({ days })), Toggle(T('Temperature', 'درجة الحرارة'), s.heat, (heat) => change({ heat })))}
      {Note(here)}
    </>,
    start: () => <>
      {Block('', Pick('screen', T('First screen', 'الشاشة الأولى'), SCREENS, s.screen, (k) => change({ screen: k as HeaderScreen })), Seg(T('Sector', 'القطاع'), [{ k: 'Arafat', n: ['Arafat', 'عرفات'] }, { k: 'Mina', n: ['Mina', 'منى'] }], s.sector, (sector) => change({ sector })))}
      {Block(T('Opening film', 'فيلم الافتتاح'), Toggle(T('Show it after every sign-in', 'عرضه بعد كل تسجيل دخول'), s.film, (film) => change({ film })), Toggle(T('Music and sounds', 'الموسيقى والأصوات'), s.sound, (sound) => change({ sound })), onWelcome && Act(T('Play the film and the quick start now', 'تشغيل الفيلم والبداية السريعة الآن'), 'start', () => { onClose(); onWelcome(); }))}
      {Note(here)}
    </>,
    notify: () => <>
      {Block('', EVENTS.map((e) => { const on = s.notify[e.k] ?? []; return <div key={e.k} className="cp-line st-event" style={tint(e.c)}><GpmIcon name={e.icon} size={22} /><span>{t(e.n)}</span><div role="group" aria-label={t(e.n)}>{CHANNELS.map((c) => <button key={c.k} type="button" aria-pressed={on.includes(c.k)} onClick={() => change({ notify: { ...s.notify, [e.k]: on.includes(c.k) ? on.filter((x) => x !== c.k) : [...on, c.k] } })}>{t(c.n)}</button>)}</div></div>; }))}
      {Block(T('At night', 'ليلًا'), Toggle(T('Quiet from 23:00 to 06:00', 'هدوء من ٢٣:٠٠ إلى ٠٦:٠٠'), s.quiet, (quiet) => change({ quiet }), T('Critical issues still arrive', 'المشكلات الحرجة تصل دائمًا')))}
      {Note(T('Sample: your choices are kept, but messages are not sent yet.', 'نموذج: تُحفظ اختياراتك، لكن الرسائل لا تُرسل بعد.'))}
    </>,
    company: () => <>
      {Block(T('Company', 'الشركة'),
        Input('en', T('Name', 'الاسم'), setup.en, (en) => set({ en }), { wrong: !wrong.en ? '' : T('Write the company name', 'اكتب اسم الشركة') }), Input('ar', T('Arabic name', 'الاسم بالعربية'), setup.ar, (x) => set({ ar: x }), { hint: T('Optional', 'اختياري') }),
        Input('cr', T('Registration no.', 'السجل التجاري'), setup.cr, (v) => set({ cr: latin(v).replace(/\D/g, '').slice(0, 10) }), { ltr: true, hint: T('Optional', 'اختياري'), wrong: !wrong.cr ? '' : T('It has 10 digits', 'يتكوّن من ١٠ أرقام') }),
        Input('vat', T('VAT number', 'الرقم الضريبي'), setup.vat, (v) => set({ vat: latin(v).replace(/\D/g, '').slice(0, 15) }), { ltr: true, hint: T('Optional', 'اختياري'), wrong: !wrong.vat ? '' : T('15 digits, starting and ending with 3', '١٥ رقمًا يبدأ وينتهي بالرقم ٣') }),
        Input('city', T('City', 'المدينة'), setup.city, (city) => set({ city })),
        Pick('dial', T('Country code', 'رمز الدولة'), codes.map((c) => ({ k: c.iso, n: [c.name, c.name], sub: c.code })), setup.iso, (k) => set({ iso: k }), codes.filter((c) => c.iso === setup.iso).map((c) => `${c.name}  \u2066${c.code}\u2069`)[0]),
        Input('phone', T('Phone', 'الهاتف'), setup.phone, (v) => set({ phone: latin(v).replace(/[^\d ]/g, '') }), { ltr: true, type: 'tel' }))}
      {Block(T('Hajj season', 'موسم الحج'), planned || over ? Fact(T('Year', 'السنة'), T(`${setup.year} AH`, `${D(setup.year)} هـ`)) : Seg(T('Year', 'السنة'), yearsFrom(setup.year).map((y) => ({ k: y, n: [`${y} AH`, `${arDigits(String(y))} هـ`] as Text })), setup.year, (year) => set({ year, ...season(year) })),
        planned && Fact(T('Status', 'الحالة'), started ? T('Started', 'بدأ') : T('Planned', 'مخطط')), !over &&
        Input('from', T('First day', 'أول يوم'), setup.from, (v) => v && set({ from: v, ...(v > setup.to ? { to: v } : {}) }), { type: 'date', ltr: true }), !over && Input('to', T('Last day', 'آخر يوم'), setup.to, (v) => v && set({ to: v }), { type: 'date', ltr: true, wrong: setup.to < setup.from ? T('It is before the first day', 'يسبق أول يوم') : '' }),
        (planned || over) && <SeasonActs key="season" T={T} year={setup.year} stage={over ? 'over' : started ? 'active' : 'planned'} form={setup} />)}
      {Kept(T('Kept for the whole company. The quick start uses the same details.', 'تُحفظ للشركة كلها، وتستخدم البداية السريعة البيانات نفسها.'))}
    </>,
    times: () => <>
      {Block(T('An issue has to be solved within', 'يجب حل المشكلة خلال'), PRIOS.map((p) => Seg(t(p.n), [2, 6, 24, 48, 72].map(hours), setup.limits[p.k], (h) => set({ limits: { ...setup.limits, [p.k]: h } }), p.c)))}
      {Block(T('Warning', 'التنبيه'), Seg(T('Warn me after', 'نبّهني بعد'), [50, 75, 90].map((v) => ({ k: v, n: [`${v}%`, `${arDigits(String(v))}٪`] as Text })), setup.warn, (warn) => set({ warn })))}
      {Kept(T('Kept for the whole company. Both dashboards count with these times.', 'تُحفظ للشركة كلها، وتعتمد اللوحتان هذه الأوقات.'))}
    </>,
    ai: () => { const p = providerOf(ai.provider); return <>
      {Block('', Pick('provider', T('Provider', 'المزوّد'), PROVIDERS.map((q) => ({ k: q.id, n: [q.name, q.name], sub: q.maker })), p.id, (k) => { if (k !== p.id) change({ ai: { provider: k, model: providerOf(k).models[0].id } }); }),
        Pick('model', T('Model', 'النموذج'), p.models.map((m) => ({ k: m.id, n: [m.name, m.name], sub: m.old ? T('Leaving soon', 'يتوقف قريبًا') : undefined })), ai.model, (k) => change({ ai: { ...ai, model: k } }), model),
        <Secret key="k" label={T('API key', 'مفتاح API')} hint={T('Paste your key', 'الصق مفتاحك')} />)}
      {Note(T('Sample: the key is neither checked, stored nor sent. It is gone when the page closes.', 'نموذج: لا يُفحص المفتاح ولا يُخزّن ولا يُرسل، ويزول عند إغلاق الصفحة.'))}
    </>; },
    support: () => <Support ar={ar} user={user?.id ?? ''} contact={user?.email ?? user?.phone ?? null} screen={SCREENS.find((x) => x.k === active)!.n[0]} />,
    code: () => <CodeGuide ar={ar} />,
    about: () => <>
      <Connection T={T} D={D} Line={Line} ar={ar} />
      {Block(T('Settings of this browser', 'إعدادات هذا المتصفح'), ask ? <div key="ask" className="cp-ask"><p>{T('Set everything back to the beginning? Your photo is removed too. The company keeps its details.', 'إعادة كل شيء إلى البداية؟ ستُزال أيضًا صورتك، وتبقى بيانات الشركة.')}</p><button type="button" className="cp-quiet" onClick={() => setAsk(false)}>{T('Keep', 'إبقاء')}</button><button type="button" className="cp-go red" onClick={() => { reset(); setKeyOfAi(''); setAsk(false); }}>{T('Reset', 'إعادة')}</button></div> : Act(T('Reset all settings', 'إعادة ضبط كل الإعدادات'), 'blocked', () => setAsk(true), { red: true }))}
    </>,
  };

  return (
    <Soft>{open && <>
      <i className="cp-shade end" aria-hidden="true" />
      <div ref={box} className="cp end cp-set" role="dialog" aria-label={T('Settings', 'الإعدادات')} dir={ar ? 'rtl' : 'ltr'} tabIndex={-1}>
        <div className="cp-tabs st-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!section} onClick={() => show(null)}>{T('Settings', 'الإعدادات')}</button>
          {tab && <button key={tab} type="button" role="tab" aria-selected={!!section} onClick={() => show(tab)}>{t(ALL.find((x) => x.k === tab)!.n)}</button>}
          <button type="button" className="cp-round" aria-label={T('Close', 'إغلاق')} onClick={onClose}><GpmIcon name="close" size={20} /></button>
        </div>
        <div className="st-stack"><div key={section ?? 'list'} className={`cp-view${section ? '' : ' back'}`} role="tabpanel"><div className="cp-scroll">
          {section ? PAGE[section]() : <>
            {LIST.map((g) => <section key={g.name[0]} className="st-group"><h3>{t(g.name)}</h3><ul>{g.items.map((x) => (
              <li key={x.k}><button type="button" className={`st-row${x.k === 'profile' ? ' me' : ''}`} onClick={() => show(x.k)}>{x.k === 'profile' ? Face(52) : <GpmIcon name={x.icon} size={26} />}<span><b>{x.k === 'profile' ? name : t(x.n)}</b><small>{x.k === 'profile' ? `${t(x.n)} · ${user?.email ?? user?.tenant.name ?? ''}` : about[x.k]}</small></span><GpmIcon name="chevron" size={16} className="cp-turn" /></button></li>
            ))}</ul></section>)}
          </>}
        </div></div></div>
      </div>
    </>}</Soft>
  );
}

type Say = (en: string, ar: string) => string;

function Password({ T, errors, rule, onSave }: { T: Say; errors: ReturnType<typeof useLocale>['t']['errors']; rule: string; onSave: (p: { currentPassword: string; newPassword: string }) => Promise<void> }) {
  const [v, setV] = useState({ old: '', next: '', again: '' }), [seen, setSeen] = useState(false), [busy, setBusy] = useState(false), [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const no = (text: string) => setSaid({ ok: false, text });
    if (!v.old || !v.next || !v.again) return no(T('Fill in all three lines.', 'املأ الحقول الثلاثة.'));
    if (v.next !== v.again) return no(errors.passwordMismatch);
    if (!isStrongPassword(v.next)) return no(errors.passwordTooWeak);
    setBusy(true); setSaid(null);
    try { await onSave({ currentPassword: v.old, newPassword: v.next }); setV({ old: '', next: '', again: '' }); setSaid({ ok: true, text: T('Password changed. Other devices are signed out.', 'تم تغيير كلمة المرور، وسُجّل خروج الأجهزة الأخرى.') }); }
    catch (x) {
      const c = x instanceof AuthApiError ? x.code : '';
      no(c === 'current_password_incorrect' ? errors.currentPasswordIncorrect : c === 'password_invalid' ? errors.passwordTooWeak : c === 'rate_limited' ? errors.rateLimited((x as AuthApiError).retryAfterSeconds) : c === 'network_error' ? errors.networkError : c === 'timeout' ? errors.timeout : T('The password was not changed. Try again.', 'لم تتغير كلمة المرور. حاول مرة أخرى.'));
    } finally { setBusy(false); }
  };
  const Row = (k: 'old' | 'next' | 'again', label: string, auto: string) => <div key={k} className="cp-line"><label className="cp-lr"><span className="cp-lb">{label}</span><input type={seen ? 'text' : 'password'} dir="ltr" autoComplete={auto} value={v[k]} disabled={busy} onChange={(e) => { setV({ ...v, [k]: e.target.value }); setSaid(null); }} /></label></div>;
  return <form noValidate onSubmit={(e) => void send(e)}>
    {Row('old', T('Current', 'الحالية'), 'current-password')}{Row('next', T('New', 'الجديدة'), 'new-password')}{Row('again', T('New, again', 'تأكيد الجديدة'), 'new-password')}
    <p className={`st-note${said ? (said.ok ? ' ok' : ' bad') : ''}`} role={said ? 'status' : undefined}>{said?.text ?? rule}</p>
    <div className="st-send"><button type="submit" className="cp-go" disabled={busy}>{busy ? T('Changing…', 'جارٍ التغيير…') : T('Change password', 'تغيير كلمة المرور')}</button><button type="button" className="st-link" onClick={() => setSeen(!seen)}>{seen ? T('Hide', 'إخفاء') : T('Show', 'إظهار')}</button></div>
  </form>;
}

function Secret({ label, hint }: { label: string; hint: string }) {
  const [key, setKey] = useState(keyOfAi);
  return <div className="cp-line"><label className="cp-lr"><span className="cp-lb">{label}</span><input type="password" dir="ltr" autoComplete="off" data-1p-ignore data-lpignore="true" value={key} placeholder={hint} onChange={(e) => { setKey(e.target.value); setKeyOfAi(e.target.value); }} />{key.trim().length >= 16 && <GpmIcon name="check" size={18} color="#34D399" />}</label></div>;
}

/** Asks the server for a sign of life; nothing of the account is sent. */
function Connection({ T, D, ar, Line }: { T: Say; D: (x: string | number) => string; ar: boolean; Line: (label: string, body: ReactNode) => ReactNode }) {
  const [ms, setMs] = useState<number | null | undefined>(undefined), [round, setRound] = useState(0);
  useEffect(() => {
    const stop = new AbortController(), from = performance.now(), late = window.setTimeout(() => stop.abort(), 10000); let off = false;
    fetch(`${API_BASE_URL}/healthz`, { signal: stop.signal, cache: 'no-store', credentials: 'omit' }).then((r) => { if (!off) setMs(r.ok ? Math.round(performance.now() - from) : null); }, () => { if (!off) setMs(null); });
    return () => { off = true; window.clearTimeout(late); stop.abort(); };
  }, [round]);
  const built = new Date(__BUILT__).toLocaleDateString(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return <section className="st-block">
    {Line(T('Application', 'التطبيق'), <span className="cp-fix">HAJJ 360</span>)}
    {Line(T('Version of', 'إصدار'), <span className="cp-fix">{built}</span>)}
    {Line(T('Server', 'الخادم'), <span className="cp-fix st-live" style={tint(ms === undefined ? '#94A5BB' : ms === null ? '#FB7185' : '#34D399')} role="status"><i className="cp-dot" />{ms === undefined ? T('Checking…', 'جارٍ الفحص…') : ms === null ? T('No answer', 'لا يوجد رد') : T(`Connected, ${ms} ms`, `متصل، ${D(ms)} مللي ثانية`)}<button type="button" className="st-link" onClick={() => { setMs(undefined); setRound(round + 1); }}>{T('Check again', 'افحص مجددًا')}</button></span>)}
  </section>;
}
