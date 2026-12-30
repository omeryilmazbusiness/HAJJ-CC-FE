/** The contractors: who they are, where they work, and their contracts and papers. */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { PART_NAME } from '../site/contractors';
import { Acts, AgreementForm, PaperForm, type Contract } from './Paperwork';
import './contractor.css';
import { Stage } from '../../dc/Stage';
import type { ShellProps } from '../../dc/types';
import { GpmHeader } from '../../shell/GpmHeader';
import { Soft } from '../../shell/Soft';
import { askForNew } from '../../shell/control/ask';
import { isOpen, useIssues, type Issue } from '../qms/issues';
import { PRIORITY, STATUS, makeLocale } from '../qms/ui';
import { SIZE, qrPath } from '../qr/encode';
import { Face } from '../tasks/look';
import { useDetails, useFirms, type Details, type Firm } from './firms';
import { FirmLogo } from './logos';
import { GROUPS } from './roster';

type Text = readonly [string, string];
type Locale = ReturnType<typeof makeLocale>;
const CYAN = '#38BDF8', AMBER = '#F59E0B', ROSE = '#FB7185', GREEN = '#34D399', GRAY = '#94A3B8';
const DAY = 86_400_000, SOON = 30;
const PAPER: Record<Details['papers'][number]['kind'], Text> = {
  commercial_registration: ['Commercial registration', 'السجل التجاري'], insurance: ['Insurance', 'التأمين'], license: ['Licence', 'الترخيص'], contract_pdf: ['Contract', 'العقد'], safety_cert: ['Safety certificate', 'شهادة السلامة'], other: ['Other paper', 'مستند آخر'],
};
const CONTRACT: Record<Details['contracts'][number]['status'], { t: Text; c: string }> = { active: { t: ['Active', 'نشط'], c: CYAN }, draft: { t: ['Draft', 'مسودة'], c: AMBER }, expired: { t: ['Ended', 'منتهٍ'], c: GRAY }, terminated: { t: ['Terminated', 'ملغى'], c: ROSE } };
const TABS: [string, Text][] = [['overview', ['Overview', 'نظرة عامة']], ['company', ['Company', 'الشركة']], ['agreements', ['Agreements', 'الاتفاقيات']], ['documents', ['Documents', 'المستندات']]];

function Icon({ d, size = 18 }: { d: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}
const tint = (c: string) => ({ '--c': c }) as CSSProperties;
const Dot = ({ t, c }: { t: string; c: string }) => <span className="cst" style={{ color: c }}><i />{t}</span>;

/** How a contractor stands: what needs a look comes first. */
function standing(c: Firm): { t: Text; c: string } {
  if (c.status !== 'active') return { t: ['Inactive', 'غير نشط'], c: GRAY };
  if (c.critical_issues) return { t: ['Critical issue', 'مشكلة حرجة'], c: ROSE };
  if (c.open_issues || c.papers_due) return { t: ['Needs a look', 'يحتاج إلى متابعة'], c: AMBER };
  return { t: ['Active', 'نشط'], c: GREEN };
}

interface Fact { name: string; value: ReactNode; wide?: boolean }
interface Pop { kind: string; col: string; id?: string; title: string; state?: { t: string; c: string }; facts: Fact[]; links?: ReactNode; /** What can be done with it. */ acts?: ReactNode; /** Something is typed in here, so a press beside it does not close it. */ form?: boolean }
interface Row { key: string; title: string; state: { t: string; c: string }; end: string; late?: boolean; pop: Pop }
interface List { t: string; c: string; rows: Row[] }

/** Detail popup, same look as the Tasks screen. Closes on Escape, backdrop or X, and gives focus back. */
function DetailPopup({ pop, close, onClose }: { pop: Pop; close: string; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const from = document.activeElement as HTMLElement | null; if (!box.current?.contains(from)) box.current?.focus(); return () => from?.focus?.(); }, []);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    if (e.key !== 'Tab') return;
    const f = [...box.current!.querySelectorAll<HTMLElement>('button,a[href],input:not([hidden]),select,textarea')].filter((x) => !x.matches(':disabled')), i = f.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    f[(i + (e.shiftKey ? (i < 0 ? 0 : -1) : 1) + f.length) % f.length].focus();
  };
  return (
    <div className="cp" style={tint(pop.col)} onKeyDown={onKey}>
      <div className="cpbd" onClick={pop.form ? undefined : onClose} />
      <div className="cpc" ref={box} role="dialog" aria-modal="true" aria-label={pop.title} tabIndex={-1}>
        <i className="cpg" />
        <div className="cph"><span className="cpk"><i />{pop.kind}</span>{pop.id && <span className="cpid">{pop.id}</span>}<button type="button" className="cpx" aria-label={close} onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" /></button></div>
        <h2 className="cpn">{pop.title}</h2>
        {pop.state && <Dot {...pop.state} />}
        {pop.facts.length > 0 && <dl className="cpd">{pop.facts.map((f) => <div key={f.name} className={f.wide ? 'wide' : ''}><dt>{f.name}</dt><dd>{f.value}</dd></div>)}</dl>}
        {pop.links}
        {pop.acts}
      </div>
    </div>
  );
}

function makeWords(l: Locale) {
  const tag = l.ar ? 'ar-u-nu-arab-ca-gregory' : 'en-GB', num = new Intl.NumberFormat(l.ar ? 'ar-u-nu-arab' : 'en-US'), date = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short', year: 'numeric' });
  return { ...l, W: (en: string, ar: string) => (l.ar ? ar : en), n: (v: number) => num.format(v), date: (iso: string) => date.format(new Date(`${iso.slice(0, 10)}T12:00:00`)), sum: (v: number, currency: string) => `${num.format(v)} ${currency}` };
}
type Words = ReturnType<typeof makeWords>;

/** "Valid to 31 Aug 2027", with the colour that says how soon that is. */
function validity(w: Words, until: string | null) {
  if (!until) return { t: w.W('No expiry date', 'دون تاريخ انتهاء'), c: GRAY };
  const left = Math.ceil((Date.parse(`${until}T23:59:59`) - Date.now()) / DAY);
  return left < 1 ? { t: `${w.W('Expired', 'انتهت')} ${w.date(until)}`, c: ROSE } : { t: `${w.W('Valid to', 'سارية حتى')} ${w.date(until)}`, c: left <= SOON ? AMBER : GREEN };
}

function overview(w: Words, d: Details, issues: readonly Issue[]): List[] {
  const { W, n } = w, share = (done: number, all: number) => ({ t: done === all ? W('Handed over', 'تم التسليم') : `${n(done)} ${W('of', 'من')} ${n(all)} ${W('handed over', 'تم تسليمها')}`, c: done === all ? GREEN : done ? CYAN : GRAY });
  return [
    { t: W('Camps', 'المخيمات'), c: AMBER, rows: d.camps.map((c) => {
      const title = `${W('Camp', 'مخيم')} ${w.N(c.name)}`, state = share(c.approved, c.parts);
      return { key: c.camp_id, title: `${title} · ${c.region}`, state: { t: c.sector, c: c.sector === 'Mina' ? AMBER : CYAN }, end: `${n(c.tents)} ${W(c.tents === 1 ? 'tent' : 'tents', 'خيمة')}`,
        pop: { kind: W('Camp', 'مخيم'), col: AMBER, title, state, facts: [{ name: W('Sector', 'القطاع'), value: c.sector }, { name: W('Region', 'المنطقة'), value: c.region }, { name: W('Tents', 'الخيام'), value: n(c.tents) }, { name: W('Handed over', 'تم التسليم'), value: `${n(c.approved)} / ${n(c.parts)}` }] } };
    }) },
    { t: W('Work', 'الأعمال'), c: CYAN, rows: d.parts.map((p) => {
      const all = p.pending + p.in_progress + p.approved + p.rejected, state = share(p.approved, all), title = w.T(PART_NAME[p.component] ?? [p.component, p.component]);
      return { key: p.component, title, state, end: `${n(all)} ${W(all === 1 ? 'tent' : 'tents', 'خيمة')}`,
        pop: { kind: W('Work', 'الأعمال'), col: CYAN, title, state, facts: [{ name: W('Not started', 'لم يبدأ'), value: n(p.pending) }, { name: W('In progress', 'قيد التنفيذ'), value: n(p.in_progress) }, { name: W('Handed over', 'تم التسليم'), value: n(p.approved) }, { name: W('Sent back', 'أُعيدت'), value: n(p.rejected) }] } };
    }) },
    { t: W('Open issues', 'المشكلات المفتوحة'), c: GREEN, rows: issues.map((x) => {
      const state = { t: w.T(STATUS[x.status].t), c: STATUS[x.status].c }, title = w.T(x.title);
      return { key: x.id, title, state, end: w.since(x.reported), late: x.priority === 'critical',
        pop: { kind: W('QMS issue', 'مشكلة جودة'), col: PRIORITY[x.priority].c, id: w.N(x.no), title, state, facts: [{ name: W('Location', 'الموقع'), value: w.place(x), wide: true }, { name: W('Priority', 'الأولوية'), value: w.T(PRIORITY[x.priority].t) }, { name: W('Reported', 'وقت البلاغ'), value: w.when(x.reported) }, ...(x.report ? [{ name: W('Report', 'البلاغ'), value: w.T(x.report), wide: true }] : [])] } };
    }) },
  ];
}

interface Change { firm: string; close: () => void; agreement: (of?: Contract) => void }

function agreements(w: Words, d: Details, { firm, close, agreement }: Change): List[] {
  const { W } = w;
  const row = (c: Details['contracts'][number]): Row => ({
    key: c.id, title: c.title, state: { t: `${w.T(CONTRACT[c.status].t)} · ${w.date(c.ends_on)}`, c: CONTRACT[c.status].c }, end: c.value_amount ? w.sum(c.value_amount, c.currency) : '',
    pop: { kind: W('Agreement', 'اتفاقية'), col: CONTRACT[c.status].c, id: c.contract_no, title: c.title, state: { t: w.T(CONTRACT[c.status].t), c: CONTRACT[c.status].c },
      facts: [{ name: W('Value', 'القيمة'), value: c.value_amount ? w.sum(c.value_amount, c.currency) : W('Not entered', 'غير مدخلة') }, { name: W('Number', 'الرقم'), value: <bdi>{c.contract_no}</bdi> }, { name: W('Start', 'البداية'), value: w.date(c.starts_on) }, { name: W('End', 'النهاية'), value: w.date(c.ends_on) }, ...(c.scope_summary ? [{ name: W('Scope', 'النطاق'), value: c.scope_summary, wide: true }] : [])],
      acts: <Acts key={c.id} firm={firm} contract={c} W={W} onEdit={() => agreement(c)} onDone={close} /> },
  });
  const of = (...s: string[]) => d.contracts.filter((c) => s.includes(c.status)).map(row);
  return [{ t: W('Active', 'النشطة'), c: CYAN, rows: of('active') }, { t: W('Previous', 'السابقة'), c: GRAY, rows: of('expired', 'terminated') }, { t: W('Drafts', 'المسودات'), c: AMBER, rows: of('draft') }];
}

function documents(w: Words, d: Details, { firm, close }: Change): List[] {
  const { W } = w;
  const row = (p: Details['papers'][number]): Row => {
    const state = validity(w, p.expires_on);
    return { key: p.id, title: p.title, state, end: '', pop: {
      kind: W('Document', 'مستند'), col: CYAN, title: p.title, state, facts: [{ name: W('Kind', 'النوع'), value: w.T(PAPER[p.kind]) }, { name: W('Added', 'تاريخ الإضافة'), value: w.date(p.created_at) }],
      links: p.url ? <div className="cda"><a href={p.url} target="_blank" rel="noopener noreferrer"><Icon d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" size={16} />{W('Open the document', 'فتح المستند')}</a></div> : <p className="cem">{W('The file is not in the storage.', 'الملف غير موجود في التخزين.')}</p>,
      acts: <Acts key={p.id} firm={firm} paper={p} W={W} onDone={close} />,
    } };
  };
  const of = (...k: string[]) => d.papers.filter((p) => k.includes(p.kind)).sort((a, b) => (a.expires_on ?? '9').localeCompare(b.expires_on ?? '9')).map(row);
  return [{ t: W('Company papers', 'وثائق الشركة'), c: AMBER, rows: of('commercial_registration', 'insurance', 'license', 'safety_cert') }, { t: W('Agreements', 'الاتفاقيات'), c: CYAN, rows: of('contract_pdf') }, { t: W('Other papers', 'مستندات أخرى'), c: GREEN, rows: of('other') }];
}

/** The list as a file that Excel opens. A cell that would start a formula is made plain text. */
function toCsv(firms: readonly Firm[], w: Words) {
  const cell = (v: string | number) => { const t = typeof v === 'string' && /^[=+\-@\t]/.test(v) ? `'${v}` : String(v); return `"${t.replace(/"/g, '""')}"`; };
  const rows = [['Contractor', 'Group', 'Work', 'Status', 'Contact', 'Phone', 'Email', 'Licence', 'Camps', 'Tents', 'Open issues', 'Papers due'],
    ...firms.map((c) => [c.name, c.group < 0 ? '' : w.T([GROUPS[c.group][0], GROUPS[c.group][1]]), c.profile.work, w.T(standing(c).t), c.profile.contact_name, c.profile.contact_phone, c.profile.contact_email, c.profile.licence_no, c.camps, c.tents, c.open_issues, c.papers_due])];
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((r) => r.map(cell).join(';')).join('\r\n')}`], { type: 'text/csv' }));
  a.href = url; a.download = 'contractors.csv'; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function Lists({ lists, even, open, w }: { lists: List[]; even: boolean; open: (p: Pop) => void; w: Words }) {
  return (
    <div className={even ? 'cls eq' : 'cls'}>
      {lists.map((l) => (
        <section key={l.t} aria-label={l.t} style={tint(l.c)}>
          <h2>{l.t}<span>{w.n(l.rows.length)}</span></h2>
          {l.rows.length > 0 && <ul>{l.rows.map((r, i) => (
            <li key={r.key} style={{ animationDelay: `${80 + Math.min(i, 12) * 45}ms` }}>
              <button type="button" className="cw" aria-haspopup="dialog" onClick={() => open(r.pop)}><span className="cwx"><b>{r.title}</b><Dot {...r.state} /></span><span className={`cwe${r.late ? ' ov' : ''}`}>{r.end}</span><Icon d="M9 6l6 6-6 6" size={16} /></button>
            </li>
          ))}</ul>}
          {!l.rows.length && <p className="cem">{w.W('Nothing here', 'لا يوجد شيء')}</p>}
        </section>
      ))}
    </div>
  );
}

function Profile({ c, w, open, close }: { c: Firm; w: Words; open: (p: Pop) => void; close: () => void }) {
  const { W, n } = w, [tab, setTab] = useState('overview'), { data, failed, retry } = useDetails(c.id), all = useIssues(), p = c.profile, at = standing(c), group = GROUPS[c.group];
  const issues = useMemo(() => all.filter((x) => x.contractor?.id === c.id && isOpen(x)).sort((a, b) => a.reported - b.reported), [all, c.id]);
  const tel = p.contact_phone.replace(/[^+\d]/g, ''), none = W('Not entered', 'غير مدخل'), hours = c.avg_resolution_hours;
  const done = c.parts ? Math.floor((c.parts_approved / c.parts) * 100) : 0, live = data?.contracts.filter((x) => x.status === 'active') ?? [], money = [...new Set(live.filter((x) => x.value_amount).map((x) => x.currency))];
  const mets: { l: string; v: string; u?: string; bar?: [number, string]; c?: string }[] = tab === 'overview' ? [
    { l: W('Tents', 'الخيام'), v: n(c.tents) }, { l: W('Handed over', 'تم التسليم'), v: n(done), u: W('%', '٪'), bar: [done, done === 100 ? GREEN : CYAN] },
    { l: W('Open issues', 'المشكلات المفتوحة'), v: n(issues.length), c: issues.some((x) => x.priority === 'critical') ? ROSE : undefined },
    { l: W('Average time to solve', 'متوسط وقت الحل'), v: hours === null ? '–' : n(Math.round(hours < 48 ? hours * 10 : (hours / 24) * 10) / 10), u: hours === null ? '' : hours < 48 ? W('h', 'س') : W('d', 'ي') },
  ] : tab === 'agreements' ? [{ l: W('Active agreements', 'الاتفاقيات النشطة'), v: n(live.length) }, ...money.map((currency) => ({ l: W('Active value', 'قيمة الاتفاقيات النشطة'), v: n(live.filter((x) => x.currency === currency).reduce((s, x) => s + x.value_amount, 0)), u: currency }))]
    : tab === 'documents' ? [{ l: W('Documents', 'المستندات'), v: n(data?.papers.length ?? 0) }, { l: W('Expired or due within 30 days', 'منتهية أو تنتهي خلال ٣٠ يومًا'), v: n(c.papers_due), c: c.papers_due ? AMBER : undefined }] : [];
  const form = { col: CYAN, facts: [], form: true }, change: Change = { firm: c.id, close,
    agreement: (of) => open({ ...form, kind: W('Agreement', 'اتفاقية'), id: of?.contract_no, title: of ? W('Edit agreement', 'تعديل الاتفاقية') : W('New agreement', 'اتفاقية جديدة'), acts: <AgreementForm firm={c.id} of={of} W={W} onDone={close} /> }) };
  const paper = () => open({ ...form, kind: W('Document', 'مستند'), title: W('New document', 'مستند جديد'), acts: <PaperForm firm={c.id} kinds={PAPER} W={W} onDone={close} /> });
  const lists = !data ? [] : tab === 'overview' ? overview(w, data, issues) : tab === 'agreements' ? agreements(w, data, change) : tab === 'documents' ? documents(w, data, change) : [];
  const phone = p.contact_phone && <a href={`tel:${tel}`} dir="ltr">{p.contact_phone}</a>, mail = p.contact_email && <a href={`mailto:${p.contact_email}`} dir="ltr">{p.contact_email}</a>;
  const contact = () => open({ kind: W('Representative', 'ممثل الشركة'), col: at.c, title: p.contact_name, facts: [{ name: W('Company', 'الشركة'), value: p.legal_name || c.name, wide: true }, { name: W('Phone', 'الهاتف'), value: phone || none }, { name: W('Email', 'البريد الإلكتروني'), value: mail || none }] });
  return (
    <section className="cv" aria-label={c.name}>
      <div className="chh">
        <button type="button" className="cav" aria-label={`${W('Company details', 'بيانات الشركة')} · ${c.name}`} onClick={() => setTab('company')} style={tint(at.c)}>
          <svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="101" /><path className="arc" d="M224 120A104 104 0 0 1 120 224" /></svg><FirmLogo name={c.name} />
        </button>
        <div className="cid">
          <div className="cgl">{group && <b style={{ color: group[2] }}>{w.T([group[0], group[1]])}</b>}<Dot t={w.T(at.t)} c={at.c} /></div>
          <h1>{p.legal_name || c.name}</h1>
          {p.contact_name && <button type="button" className="crp" aria-haspopup="dialog" aria-label={`${W('Representative', 'ممثل الشركة')} · ${p.contact_name}`} onClick={contact}><Face name={p.contact_name} col={CYAN} /><span><b>{p.contact_name}</b><small>{W('Representative', 'ممثل الشركة')}</small></span></button>}
        </div>
        {tel.length > 6 && (
          <a className="cqr" href={`tel:${tel}`} aria-label={`${W('Call', 'اتصال')} ${p.contact_phone}`}>
            <svg className="cqk" viewBox={`-4 -4 ${SIZE + 8} ${SIZE + 8}`} width="136" height="136" shapeRendering="crispEdges" aria-hidden="true"><rect x="-4" y="-4" width={SIZE + 8} height={SIZE + 8} fill="#0B1322" /><path d={qrPath(`tel:${tel}`)} fill="#7DD3FC" /></svg>
            <span className="cqa">{W('Scan to Call', 'امسح للاتصال')}</span><span className="cqb" dir="ltr">{p.contact_phone}</span>
          </a>
        )}
      </div>
      <div className="ctb" role="group" aria-label={W('Contractor sections', 'أقسام المقاول')}>
        {TABS.map(([k, t]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{w.T(t)}{k === 'documents' && c.papers_due > 0 && <i title={W('Needs renewal', 'يحتاج إلى تجديد')} aria-label={W('Needs renewal', 'يحتاج إلى تجديد')} role="img" />}</button>)}
        {tab === 'agreements' && <button type="button" className="cad" aria-haspopup="dialog" onClick={() => change.agreement()}>{W('+ New agreement', '+ اتفاقية جديدة')}</button>}
        {tab === 'documents' && <button type="button" className="cad" aria-haspopup="dialog" onClick={paper}>{W('+ New document', '+ مستند جديد')}</button>}
      </div>
      <div className="cvw" key={tab}>
        {mets.length > 0 && <div className="cms" style={{ gridTemplateColumns: `repeat(${mets.length},1fr)` }}>{mets.map((m) => <div key={m.l + m.u}><span className="clb">{m.l}</span><b style={m.c ? { color: m.c } : undefined}>{m.v}{m.u && <small>{m.u}</small>}</b>{m.bar && <i className="cbr"><i style={{ width: `${m.bar[0]}%`, background: m.bar[1] }} /></i>}</div>)}</div>}
        {tab === 'company' ? (
          <div className="cls cof">
            <section style={tint(CYAN)}><h2>{W('About', 'نبذة')}</h2><p>{p.work || none}</p>{p.notes && <p className="cnt">{p.notes}</p>}</section>
            <section style={tint(AMBER)}><h2>{W('Company details', 'بيانات الشركة')}</h2><dl>{([[W('Group', 'المجموعة'), group && w.T([group[0], group[1]])], [W('Address', 'العنوان'), p.address], [W('Commercial registration', 'السجل التجاري'), p.registration_no], [W('VAT number', 'الرقم الضريبي'), p.tax_id], [W('Licence', 'الترخيص'), p.licence_no]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || none}</dd></div>)}</dl></section>
            <section style={tint(GREEN)}><h2>{W('Contact', 'التواصل')}</h2><dl><div><dt>{W('Representative', 'ممثل الشركة')}</dt><dd>{p.contact_name || none}</dd></div><div><dt>{W('Phone', 'الهاتف')}</dt><dd>{phone || none}</dd></div><div><dt>{W('Email', 'البريد الإلكتروني')}</dt><dd>{mail || none}</dd></div></dl></section>
          </div>
        ) : data ? <Lists lists={lists} even={tab !== 'overview'} open={open} w={w} />
          : failed ? <p className="cem" role="alert">{W('This could not be loaded.', 'تعذّر التحميل.')} <button type="button" className="cgo" onClick={retry}>{W('Try again', 'حاول مرة أخرى')}</button></p>
            : <p className="cem" role="status">{W('Loading…', 'جارٍ التحميل…')}</p>}
      </div>
    </section>
  );
}

export function ContractorCommand(shell: ShellProps) {
  const ar = shell.lang === 'ar', w = useMemo(() => makeWords(makeLocale(ar)), [ar]), { W } = w, { state, firms } = useFirms();
  const [q, setQ] = useState(''), [menu, setMenu] = useState(false), [inactive, setInactive] = useState(true), [closed, setClosed] = useState<Record<string, boolean>>({}), [sel, setSel] = useState(''), [pop, setPop] = useState<Pop>();
  const word = q.trim().toLowerCase(), shown = firms.filter((c) => (inactive || c.status === 'active') && (!word || [c.name, c.profile.legal_name, c.profile.work, c.profile.licence_no, c.profile.contact_name, ...(GROUPS[c.group]?.slice(0, 2) ?? [])].join(' ').toLowerCase().includes(word)));
  const one = firms.find((c) => c.id === sel) ?? shown[0] ?? firms[0];
  // Groups start open. A search opens them all, so a match is never hidden in a closed group.
  const groups = [...GROUPS.map((g, i) => ({ i, t: w.T([g[0], g[1]]), c: g[2] })), { i: -1, t: W('No group yet', 'بلا مجموعة'), c: GRAY }].map((g) => ({ ...g, rows: shown.filter((c) => c.group === g.i), open: !!word || !closed[g.i] })).filter((g) => g.rows.length);
  const filters: [string, boolean][] = [[W('All', 'الكل'), true], [W('Active only', 'النشطة فقط'), false]];
  return (
    <Stage className="sc-contractor" onNavigate={shell.onNavigate}>
      <div dir={ar ? 'rtl' : 'ltr'} className={`croot ${ar ? 'rtl' : 'ltr'}`}>
        <GpmHeader {...shell} active="contractor" />
        <main className="cm">
          <aside className="cl" aria-label={W('Contractor search and roster', 'بحث وقائمة المقاولين')}>
            <div className="cso">
              <label className="cs"><Icon d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" /><input type="text" value={q} placeholder={W('Search contractors', 'ابحث عن مقاول')} aria-label={W('Search contractors', 'ابحث عن مقاول')} onChange={(e) => setQ(e.target.value)} /></label>
              <button type="button" className={`cfb${menu ? ' on' : ''}`} aria-expanded={menu} aria-label={W('Filter', 'تصفية')} title={W('Filter', 'تصفية')} onClick={() => setMenu(!menu)}><Icon d="M4 5h16l-6 7.5V19l-4-2v-4.5L4 5z" size={20} />{!inactive && <i />}</button>
              <button type="button" className="cfb" aria-label={W('Export the list', 'تصدير القائمة')} title={W('Export the list', 'تصدير القائمة')} disabled={!shown.length} onClick={() => toCsv(shown, w)}><Icon d="M12 4v11M7 10l5 5 5-5M5 20h14" size={20} /></button>
            </div>
            {menu && <div className="cfp"><div role="group" aria-label={W('Status', 'الحالة')}><span className="clb">{W('Status', 'الحالة')}</span><div className="cfr">{filters.map(([t, v]) => <button key={t} type="button" className={`cq${inactive === v ? ' on' : ''}`} aria-pressed={inactive === v} onClick={() => setInactive(v)}>{t}</button>)}</div></div></div>}
            <div className="crs">
              {groups.map((g) => (
                <section key={g.i} aria-label={g.t} style={tint(g.c)}>
                  <h2><button type="button" className="cgh" aria-expanded={g.open} onClick={() => setClosed({ ...closed, [g.i]: !closed[g.i] })}>{g.t}<span>{w.n(g.rows.length)}</span><Icon d="M6 15l6-6 6 6" size={16} /></button></h2>
                  <div className={`cgb${g.open ? ' open' : ''}`} inert={!g.open}><div>
                    {g.rows.map((c) => { const at = standing(c), n = c.open_issues; return (
                      <button key={c.id} type="button" className={`cr${c.id === one?.id ? ' on' : ''}`} aria-pressed={c.id === one?.id} onClick={() => { setSel(c.id); setPop(undefined); }}>
                        <i className="cd" title={w.T(at.t)} style={{ background: at.c }} /><span className="crx"><b>{c.name}</b><small>{c.profile.work}</small></span>
                        {n > 0 && <span className="cro" title={`${w.n(n)} ${W('open issues', 'مشكلات مفتوحة')}`} aria-label={`${w.n(n)} ${W('open issues', 'مشكلات مفتوحة')}`}><Icon d="M12 8v5M12 16.5v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" size={14} />{w.n(n)}</span>}
                      </button>
                    ); })}
                  </div></div>
                </section>
              ))}
              {firms.length > 0 && !shown.length && <p className="cem">{W('No contractors match', 'لا يوجد مقاولون مطابقون')}</p>}
            </div>
          </aside>
          {one ? <Profile key={one.id} c={one} w={w} open={setPop} close={() => setPop(undefined)} /> : (
            <section className="cv cnone">
              {state === 'loading' ? <p className="cem" role="status">{W('Loading…', 'جارٍ التحميل…')}</p> : state === 'failed' ? <p className="cem" role="alert">{W('The contractors could not be loaded. We will try again in a minute.', 'تعذّر تحميل المقاولين. سنحاول مجددًا بعد دقيقة.')}</p>
                : <><h1>{W('No contractors yet', 'لا يوجد مقاولون بعد')}</h1><button type="button" className="cgo" onClick={() => askForNew('contractor')}>{W('Add the first one', 'إضافة أول مقاول')}</button></>}
            </section>
          )}
        </main>
        <Soft>{pop && <DetailPopup pop={pop} close={W('Close', 'إغلاق')} onClose={() => setPop(undefined)} />}</Soft>
      </div>
    </Stage>
  );
}

export default ContractorCommand;
