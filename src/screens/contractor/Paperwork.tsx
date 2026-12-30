/** The forms for the agreements and the papers of a contractor, and the removal of one of them. */
import { useRef, useState, type ReactNode } from 'react';
import { addPaper, removeAgreement, removePaper, saveAgreement, type Agreement, type PaperKind } from '../../api/contractors';
import { PAPER_TYPES, unfit } from '../../api/files';
import { explain } from '../../api/problems';
import { tellChanged } from '../../shell/control/ask';
import type { Details } from './firms';

export type Text = readonly [string, string];
type Say = (en: string, ar: string) => string;
export type Contract = Details['contracts'][number];
export type Paper = Details['papers'][number];
type Fault = Text | undefined;

/** Arabic digits as they may be typed, without the marks between thousands. */
const latin = (s: string) => s.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).replace(/[\s,٬]/g, '');

/** Runs one change at a time. Afterwards the lists are read again and `done` closes the dialog. */
function useSend(done: () => void) {
  const [busy, setBusy] = useState(false), [fault, setFault] = useState<Fault>();
  const send = async (work: () => Promise<void>, failed?: Text) => {
    if (busy) return;
    setBusy(true); setFault(undefined);
    try { await work(); } catch (e) { setFault(explain(e, failed)); setBusy(false); return; }
    tellChanged(); done();
  };
  return { busy, fault, setFault, send };
}

function Form({ W, name, save, busy, fault, onSave, onCancel, children }: { W: Say; name: string; save: string; busy: boolean; fault: Fault; onSave: () => void; onCancel: () => void; children: ReactNode }) {
  return (
    <form className="cfm" aria-label={name} noValidate onSubmit={(e) => { e.preventDefault(); onSave(); }}>
      <fieldset disabled={busy}>{children}</fieldset>
      {fault && <p className="cft" role="alert">{W(...fault)}</p>}
      <div className="cac"><button type="button" disabled={busy} onClick={onCancel}>{W('Cancel', 'إلغاء')}</button><button type="submit" className="go" disabled={busy}>{busy ? W('Saving…', 'جارٍ الحفظ…') : save}</button></div>
    </form>
  );
}
const Field = ({ t, wide, children }: { t: string; wide?: boolean; children: ReactNode }) => <label className={wide ? 'wide' : ''}><span>{t}</span>{children}</label>;

const STATES: [Agreement['status'], Text][] = [['draft', ['Draft', 'مسودة']], ['active', ['Active', 'نشطة']], ['expired', ['Ended', 'منتهية']], ['terminated', ['Terminated', 'مفسوخة']]];

export function AgreementForm({ firm, of, W, onDone }: { firm: string; /** The one that is changed. */ of?: Contract; W: Say; onDone: () => void }) {
  const [v, setV] = useState({ title: of?.title ?? '', no: of?.contract_no ?? '', status: of?.status ?? 'draft', from: of?.starts_on.slice(0, 10) ?? '', to: of?.ends_on.slice(0, 10) ?? '', value: of?.value_amount ? String(of.value_amount) : '', scope: of?.scope_summary ?? '' });
  const { busy, fault, setFault, send } = useSend(onDone), currency = of?.currency ?? 'SAR';
  const put = (k: keyof typeof v) => (e: { target: { value: string } }) => { setV({ ...v, [k]: e.target.value }); setFault(undefined); };
  const save = () => {
    const amount = latin(v.value);
    if (!v.title.trim() || !v.no.trim() || !v.from || !v.to) return setFault(['Fill in the title, the number and both dates.', 'أدخل العنوان والرقم والتاريخين.']);
    if (v.to < v.from) return setFault(['The end is before the start.', 'تاريخ النهاية قبل تاريخ البداية.']);
    if (!/^\d{0,12}$/.test(amount)) return setFault(['The value is a whole number, without decimals.', 'القيمة عدد صحيح دون كسور.']);
    void send(() => saveAgreement(firm, { title: v.title.trim(), contract_no: v.no.trim(), status: v.status, starts_on: v.from, ends_on: v.to, value_amount: Number(amount), currency, scope_summary: v.scope.trim() }, of));
  };
  return (
    <Form W={W} name={of ? W('Edit agreement', 'تعديل الاتفاقية') : W('New agreement', 'اتفاقية جديدة')} save={W('Save', 'حفظ')} busy={busy} fault={fault} onSave={save} onCancel={onDone}>
      <Field t={W('Title', 'العنوان')} wide><input value={v.title} maxLength={200} autoFocus onChange={put('title')} /></Field>
      <Field t={W('Number', 'الرقم')}><input value={v.no} maxLength={80} dir="ltr" onChange={put('no')} /></Field>
      <Field t={W('Status', 'الحالة')}><select value={v.status} onChange={put('status')}>{STATES.map(([k, t]) => <option key={k} value={k}>{W(...t)}</option>)}</select></Field>
      <Field t={W('Start', 'البداية')}><input type="date" value={v.from} onChange={put('from')} /></Field>
      <Field t={W('End', 'النهاية')}><input type="date" value={v.to} min={v.from || undefined} onChange={put('to')} /></Field>
      <Field t={`${W('Value', 'القيمة')} (${currency})`}><input inputMode="numeric" value={v.value} placeholder={W('Optional', 'اختياري')} onChange={put('value')} /></Field>
      <Field t={W('What it covers', 'ما تشمله')} wide><textarea rows={3} value={v.scope} maxLength={2000} placeholder={W('Optional', 'اختياري')} onChange={put('scope')} /></Field>
    </Form>
  );
}

export function PaperForm({ firm, kinds, W, onDone }: { firm: string; kinds: Record<PaperKind, Text>; W: Say; onDone: () => void }) {
  const [v, setV] = useState({ kind: 'commercial_registration' as PaperKind, title: '', until: '' }), [file, setFile] = useState<File>(), pick = useRef<HTMLInputElement>(null);
  const { busy, fault, setFault, send } = useSend(onDone);
  const take = (f?: File) => { if (!f) return; setFile(f); setFault(unfit(f)?.text); };
  const save = () => {
    if (!file) return setFault(['Choose the file first.', 'اختر الملف أولًا.']);
    const no = unfit(file);
    if (no) return setFault(no.text);
    // Without a title of its own a paper is called what it is.
    void send(() => addPaper(firm, { ...v, title: v.title.trim() || kinds[v.kind][0] }, file));
  };
  return (
    <Form W={W} name={W('New document', 'مستند جديد')} save={W('Upload', 'رفع')} busy={busy} fault={fault} onSave={save} onCancel={onDone}>
      <div className="wide cup" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!busy) take(e.dataTransfer.files[0]); }}>
        <button type="button" autoFocus onClick={() => pick.current?.click()}>{file ? W('Choose another file', 'اختيار ملف آخر') : W('Choose a file', 'اختيار ملف')}</button>
        <span>{file ? <bdi>{file.name}</bdi> : W('or drop it here. PDF, JPG or PNG up to 25 MB', 'أو أفلته هنا. PDF أو JPG أو PNG حتى ٢٥ م.ب.')}</span>
        <input ref={pick} type="file" hidden accept={PAPER_TYPES.join()} aria-label={W('File', 'الملف')} onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      <Field t={W('Kind', 'النوع')}><select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value as PaperKind })}>{(Object.entries(kinds) as [PaperKind, Text][]).map(([k, t]) => <option key={k} value={k}>{W(...t)}</option>)}</select></Field>
      <Field t={W('Valid until', 'سارٍ حتى')}><input type="date" value={v.until} onChange={(e) => setV({ ...v, until: e.target.value })} /></Field>
      <Field t={W('Title', 'العنوان')} wide><input value={v.title} maxLength={200} placeholder={W(...kinds[v.kind])} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
    </Form>
  );
}

/** The buttons under an agreement or a paper. It is deleted only after a second press. */
export function Acts({ firm, contract, paper, W, onEdit, onDone }: { firm: string; contract?: Contract; paper?: Paper; W: Say; onEdit?: () => void; onDone: () => void }) {
  const [sure, setSure] = useState(false), { busy, fault, send } = useSend(onDone);
  const gone = () => void send(() => (contract ? removeAgreement(firm, contract.id) : removePaper(firm, paper!.id)), ['It did not work. Try again.', 'لم تنجح العملية. حاول مرة أخرى.']);
  return (
    <div className="cfm">
      {fault && <p className="cft" role="alert">{W(...fault)}</p>}
      {sure && !fault && <p className="cft">{contract ? W('Delete this agreement? This cannot be undone.', 'حذف هذه الاتفاقية؟ لا يمكن التراجع عن ذلك.') : W('Delete this document? This cannot be undone.', 'حذف هذا المستند؟ لا يمكن التراجع عن ذلك.')}</p>}
      <div className="cac">{sure ? <>
        <button type="button" disabled={busy} onClick={() => setSure(false)}>{W('Keep', 'إبقاء')}</button><button type="button" className="go red" disabled={busy} onClick={gone}>{busy ? W('One moment…', 'لحظة…') : W('Delete', 'حذف')}</button>
      </> : <>
        <button type="button" className="red" onClick={() => setSure(true)}>{W('Delete', 'حذف')}</button>{onEdit && <button type="button" className="go" onClick={onEdit}>{W('Edit', 'تعديل')}</button>}
      </>}</div>
    </div>
  );
}
