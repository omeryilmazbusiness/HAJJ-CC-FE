/** The two forms in the panel of a tent: what stands in it, and who holds which part of it. */
import { useEffect, useState, type ReactNode } from 'react';
import { readAll } from '../../api/client';
import { setItems, setParts, type Parts } from '../../api/places';
import { explain } from '../../api/problems';
import { removeThings, thingsIn } from '../../api/qr';
import { surplus } from '../qr/data';
import { PART_NAME, forget, type Part } from './contractors';
import { TENTS, THINGS, thing, type Tent, type Text, type Words } from './data';
import { restock } from './live';
import { Icon } from './ui';
import './tentEdit.css';

const CLOSE = 'M6 6l12 12M18 6L6 18', MOST = 10_000_000;
/** Lines that a person cannot add to a tent: the tent itself, and what belongs to the camp as a whole. */
const ELSEWHERE = new Set(['shell', 'gates', 'entrance_led_sign', 'entrance_mist_fans', 'entrance_screen_65in', 'glass_door_fridges_1400l', 'ice_cream_freezers_800l', 'water_heaters_50l', 'plumbers', 'ac_technicians', 'electricians']);
const number = (typed: string) => { const s = typed.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).trim(); return /^\d{1,8}$/.test(s) ? Number(s) : NaN; };

function Form({ w, name, busy, fault, note, save, changed, onSave, onCancel, children }: { w: Words; name: string; busy: boolean; fault?: Text; note?: ReactNode; save: string; changed: boolean; onSave: () => void; onCancel: () => void; children: ReactNode }) {
  const { T, X } = w;
  return (
    <form className="tform" aria-label={name} noValidate onSubmit={(e) => { e.preventDefault(); if (!busy && changed) onSave(); }}>
      <div className="tlist">{children}</div>
      {note}
      {fault && <p className="tbad" role="alert">{X(fault)}</p>}
      <div className="tact"><button type="button" disabled={busy} onClick={onCancel}>{T('Cancel', 'إلغاء')}</button><button type="submit" className="go" disabled={busy || !changed}>{busy ? T('Saving…', 'جارٍ الحفظ…') : save}</button></div>
    </form>
  );
}

/** Another tent with a list, of the same use and, if there is one, the same size. */
function similar(t: Tent): Tent | undefined {
  const alike = TENTS.filter((x) => x.id !== t.id && x.sector === t.sector && x.kind === t.kind && Object.keys(x.eq).length);
  return alike.find((x) => x.w === t.w && x.l === t.l) ?? alike[0];
}
export function ItemsForm({ w, index, tent, onDone, onCancel }: { w: Words; index: number; tent: Tent; onDone: () => void; onCancel: () => void }) {
  const { T, X, N } = w, id = tent.live!.id;
  const sorted = (eq: Tent['eq']) => Object.entries(eq).map(([key, n]) => ({ key, typed: String(n) })).sort((a, b) => X(thing(a.key).name).localeCompare(X(thing(b.key).name)));
  const [rows, setRows] = useState(() => sorted(tent.eq)), [like] = useState(() => similar(tent));
  const [busy, setBusy] = useState(false), [fault, setFault] = useState<Text>(), [gone, setGone] = useState<string[]>([]);
  const change = (next: typeof rows) => { setRows(next); setFault(undefined); setGone([]); };
  const eq = Object.fromEntries(rows.map((r) => [r.key, number(r.typed)])), wrong = rows.some((r) => !(eq[r.key] >= 1 && eq[r.key] <= MOST));
  const changed = rows.length !== Object.keys(tent.eq).length || rows.some((r) => eq[r.key] !== tent.eq[r.key]), less = Object.entries(tent.eq).some(([k, n]) => !(eq[k] >= n));
  const free = Object.keys(THINGS).filter((k) => !ELSEWHERE.has(k) && !(k in eq)).sort((a, b) => X(THINGS[a].name).localeCompare(X(THINGS[b].name)));
  const save = async () => {
    if (wrong) { setFault(['Every number must be a whole number above 0. Remove what is not in the tent.', 'يجب أن يكون كل عدد صحيحًا وأكبر من صفر. احذف ما ليس في الخيمة.']); return; }
    setBusy(true); setFault(undefined);
    try {
      // Whoever takes things away has to know which stickers stop working.
      const over = less ? surplus(await thingsIn(id), eq) : [];
      if (over.length && over.join() !== gone.join()) { setGone(over); setBusy(false); return; }
      await setItems(id, eq);
      if (over.length) await removeThings(id, over);
      restock(index, eq); onDone();
    } catch (e) { setFault(explain(e)); setBusy(false); }
  };
  return (
    <Form w={w} name={T('What is in this tent', 'محتويات هذه الخيمة')} busy={busy} fault={fault} changed={changed} save={gone.length ? T('Save and delete the codes', 'حفظ وحذف الرموز') : T('Save', 'حفظ')} onSave={() => void save()} onCancel={onCancel}
      note={gone.length > 0 && <p className="twarn" role="status">{T(`${gone.length} QR ${gone.length === 1 ? 'code stops' : 'codes stop'} working: `, `${N(gone.length)} من رموز QR ستتوقف عن العمل: `)}<bdi>{gone.slice(0, 8).join(', ')}{gone.length > 8 && '…'}</bdi></p>}>
      {rows.map((r, i) => { const name = N(X(thing(r.key).name)), bad = !(eq[r.key] >= 1 && eq[r.key] <= MOST); return (
        <div key={r.key} className="tr"><label htmlFor={`thing-${r.key}`}>{name}</label>
          <input id={`thing-${r.key}`} inputMode="numeric" autoComplete="off" value={r.typed} aria-invalid={bad} disabled={busy} onChange={(e) => change(rows.map((x, n) => (n === i ? { ...x, typed: e.target.value } : x)))} />
          <button type="button" aria-label={T(`Remove ${name}`, `حذف ${name}`)} disabled={busy} onClick={() => change(rows.filter((_, n) => n !== i))}><Icon d={CLOSE} size={16} /></button>
        </div>); })}
      {!rows.length && <><p className="tnone">{T('Nothing is entered for this tent yet.', 'لم يُدخل شيء لهذه الخيمة بعد.')}</p>{like && <button type="button" className="tlike" onClick={() => change(sorted(like.eq))}>{T(`Take the list of a similar tent, number ${like.number}`, `استخدم قائمة خيمة مشابهة، رقم ${N(like.number)}`)}</button>}</>}
      {free.length > 0 && <select className="tadd" aria-label={T('Add a thing', 'إضافة عنصر')} value="" disabled={busy} onChange={(e) => change([...rows, { key: e.target.value, typed: '1' }])}><option value="">{T('+ Add a thing', '+ إضافة عنصر')}</option>{free.map((k) => <option key={k} value={k}>{N(X(THINGS[k].name))}</option>)}</select>}
    </Form>
  );
}

type Status = Parts[number]['handover_status'];
const WORK = Object.entries(PART_NAME) as [Parts[number]['component'], Text][];
const HANDOVER: [Status, Text][] = [['pending', ['Not started', 'لم يبدأ']], ['in_progress', ['In progress', 'قيد التنفيذ']], ['approved', ['Handed over', 'تم التسليم']], ['rejected', ['Rejected', 'مرفوض']]];

export function PartsForm({ w, tent, parts, onDone, onCancel }: { w: Words; tent: Tent; /** Of this tent. */ parts: readonly Part[]; onDone: () => void; onCancel: () => void }) {
  const { T, X } = w, [was] = useState(() => new Map(parts.map((p) => [p.component as string, { firm: p.contractor.id, status: p.handover_status as Status }])));
  const [now, setNow] = useState(was), [firms, setFirms] = useState<{ id: string; name: string }[]>(), [busy, setBusy] = useState(false), [fault, setFault] = useState<Text>();
  useEffect(() => { let on = true; readAll('/api/v1/contractors').then((l) => { if (on) setFirms(l.filter((c) => c.status === 'active' || [...was.values()].some((p) => p.firm === c.id)).sort((a, b) => a.name.localeCompare(b.name))); }, (e: unknown) => { if (on) setFault(explain(e, ['The contractors could not be loaded.', 'تعذّر تحميل المقاولين.'])); }); return () => { on = false; }; }, [was]);
  const put = (k: string, firm: string, status: Status) => { const next = new Map(now); if (firm) next.set(k, { firm, status }); else next.delete(k); setNow(next); setFault(undefined); };
  const changed = now.size !== was.size || [...now].some(([k, p]) => p.firm !== was.get(k)?.firm || p.status !== was.get(k)?.status);
  const save = async () => {
    setBusy(true);
    try { await setParts(tent.live!.id, WORK.flatMap(([component]) => { const p = now.get(component); return p ? [{ component, contractor_id: p.firm, contractor_name: firms!.find((f) => f.id === p.firm)!.name, handover_status: p.status }] : []; })); forget(); onDone(); } catch (e) { setFault(explain(e)); setBusy(false); }
  };
  return (
    <Form w={w} name={T('Contractors of this tent', 'مقاولو هذه الخيمة')} busy={busy} fault={fault} changed={changed} save={T('Save', 'حفظ')} onSave={() => void save()} onCancel={onCancel}>
      {WORK.map(([k, name]) => { const p = now.get(k); return (
        <fieldset key={k} className="tp" disabled={busy || !firms}><legend>{X(name)}</legend>
          <select aria-label={`${X(name)}, ${T('contractor', 'المقاول')}`} value={p?.firm ?? ''} onChange={(e) => put(k, e.target.value, p?.status ?? 'pending')}><option value="">{T('Nobody', 'لا أحد')}</option>{firms?.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          <select aria-label={`${X(name)}, ${T('handover', 'التسليم')}`} value={p?.status ?? ''} disabled={!p} onChange={(e) => put(k, p!.firm, e.target.value as Status)}>{!p && <option value="" />}{HANDOVER.map(([s, t]) => <option key={s} value={s}>{X(t)}</option>)}</select>
        </fieldset>); })}
    </Form>
  );
}
