/** Where the GPM enters the likely issues of each thing in a tent. They become the buttons of the page behind its QR sticker. */
import { useEffect, useRef, useState } from 'react';
import { explain } from '../../api/problems';
import { changeReadyIssue, createReadyIssue, isKept, removeReadyIssue } from '../../api/ready';
import { ISSUE_ICONS, KINDS, readyIssues, saveReadyIssues, useReadyIssues, type ReadyIssue } from '../../scan/ready';
import { GpmIcon } from '../../shell/icons';
import { PRIORITY, tint, useL } from './ui';

/** Colours of the buttons on the scan page. */
const COLOR = { critical: '#FB7185', high: '#FBBF24', medium: '#38BDF8' };
const NEW: ReadyIssue = { id: '', name: ['', ''], icon: 'issue', priority: 'medium' };

function KindRow({ kind, on, onPick }: { kind: string; on: boolean; onPick: () => void }) {
  const { T, N } = useL(), n = useReadyIssues(kind).length;
  return <li><button type="button" aria-pressed={on} onClick={onPick}><GpmIcon name={KINDS[kind].icon} size={22} /><b>{T(KINDS[kind].name)}</b><span>{N(n)}</span></button></li>;
}

function Editor({ issue, taken, onSave, onRemove, onClose }: { issue: ReadyIssue; taken: (en: string) => boolean; onSave: (x: ReadyIssue) => Promise<void>; onRemove: () => Promise<void>; onClose: () => void }) {
  const { T } = useL(), [draft, setDraft] = useState(issue), [error, setError] = useState(''), first = useRef<HTMLInputElement>(null);
  /** The id of a new issue stays the same when it is sent again. */
  const [key] = useState(() => issue.id || crypto.randomUUID()), [busy, setBusy] = useState(false);
  useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);
  const name = (i: 0 | 1, v: string) => { setError(''); setDraft({ ...draft, name: i ? [draft.name[0], v] : [v, draft.name[1]] }); };
  const save = async () => {
    if (busy) return;
    const en = draft.name[0].trim(), ar = draft.name[1].trim();
    if (!en) setError(T(['Write a name', 'اكتب اسمًا'])); else if (taken(en)) setError(T(['This name is already in the list', 'هذا الاسم موجود في القائمة']));
    // Until somebody translates it, the Arabic page shows the English name.
    else {
      setBusy(true); setError('');
      try { await onSave({ ...draft, id: key, name: [en, ar || en] }); return; } catch (e) { setError(T(explain(e))); setBusy(false); }
    }
    first.current?.focus();
  };
  const drop = async () => {
    setBusy(true); setError('');
    try { await onRemove(); } catch (e) { setError(T(explain(e, ['It did not work. Try again.', 'لم تنجح العملية. حاول مرة أخرى.']))); setBusy(false); }
  };
  return (
    <form className="qre" style={tint(COLOR[draft.priority])} onSubmit={(e) => { e.preventDefault(); void save(); }} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <h2>{issue.id ? T(['Edit issue', 'تعديل المشكلة']) : T(['New issue', 'مشكلة جديدة'])}</h2>
      <label><span>{T(['Name', 'الاسم'])}</span><input ref={first} dir="ltr" maxLength={40} value={draft.name[0]} aria-invalid={!!error} placeholder="Not cooling" onChange={(e) => name(0, e.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      <label><span>{T(['Name in Arabic', 'الاسم بالعربية'])}</span><input dir="rtl" lang="ar" maxLength={40} value={draft.name[1]} placeholder="لا يبرد" onChange={(e) => name(1, e.target.value)} /></label>
      <div role="group" aria-label={T(['Urgency', 'الأولوية'])}>
        <span>{T(['Urgency', 'الأولوية'])}</span>
        <div className="qru">{(['critical', 'high', 'medium'] as const).map((p) => <button key={p} type="button" style={tint(COLOR[p])} aria-pressed={draft.priority === p} onClick={() => setDraft({ ...draft, priority: p })}><i />{T(PRIORITY[p].t)}</button>)}</div>
      </div>
      <div role="group" aria-label={T(['Icon', 'الأيقونة'])}>
        <span>{T(['Icon', 'الأيقونة'])}</span>
        <div className="qri">{ISSUE_ICONS.map((k) => <button key={k} type="button" aria-label={k} aria-pressed={draft.icon === k} onClick={() => setDraft({ ...draft, icon: k })}><GpmIcon name={k} size={24} /></button>)}</div>
      </div>
      <div className="qrb">
        {issue.id && <button type="button" className="rm" disabled={busy} onClick={() => void drop()}>{T(['Remove', 'إزالة'])}</button>}
        <button type="button" onClick={onClose}>{T(['Cancel', 'إلغاء'])}</button>
        <button type="submit" className="ok" disabled={busy}>{T(['Save', 'حفظ'])}</button>
      </div>
    </form>
  );
}

export function ReadyIssues() {
  const { T, N } = useL();
  const [kind, setKind] = useState(Object.keys(KINDS)[0]), [edit, setEdit] = useState<ReadyIssue | null>(null);
  const [undo, setUndo] = useState<{ kind: string; /** None for what the backend no longer has. */ list?: readonly ReadyIssue[]; name: ReadyIssue['name'] } | null>(null);
  const list = useReadyIssues(kind);
  useEffect(() => {
    if (!undo) return;
    const id = window.setTimeout(() => setUndo(null), 7000);
    return () => window.clearTimeout(id);
  }, [undo]);
  const save = async (x: ReadyIssue) => {
    const fresh = !edit?.id;
    if (fresh) await createReadyIssue(kind, x); else if (isKept(x.id)) await changeReadyIssue(x);
    setUndo(null);
    const now = readyIssues(kind);
    saveReadyIssues(kind, fresh ? [...now, x] : now.map((y) => (y.id === x.id ? x : y)));
    // Another thing may have been opened while it was being saved.
    setEdit((e) => (e === edit ? null : e));
  };
  const remove = async (x: ReadyIssue) => {
    if (isKept(x.id)) await removeReadyIssue(x.id);
    const now = readyIssues(kind);
    setUndo({ kind, name: x.name, ...(isKept(x.id) ? {} : { list: now }) }); saveReadyIssues(kind, now.filter((y) => y.id !== x.id));
    setEdit((e) => (e === edit ? null : e));
  };
  return (
    <div className="qrl">
      <ul className="qrk" aria-label={T(['Things in a tent', 'محتويات الخيمة'])}>{Object.keys(KINDS).map((k) => <KindRow key={k} kind={k} on={k === kind} onPick={() => { setKind(k); setEdit(null); }} />)}</ul>
      <section key={kind} className="qrg" aria-label={T(KINDS[kind].name)}>
        <h2 style={tint('#38BDF8')}>{T(KINDS[kind].name)}<span>{N(list.length)}</span></h2>
        <p>{T(['Whoever scans the QR sees these buttons.', 'من يمسح رمز QR يرى هذه الأزرار.'])}</p>
        <ul>
          {list.map((x) => <li key={x.id}><button type="button" style={tint(COLOR[x.priority])} aria-pressed={edit?.id === x.id} onClick={() => setEdit(x)}><span className="qrc"><GpmIcon name={x.icon} size={36} /></span><b>{T(x.name)}</b></button></li>)}
          <li><button type="button" className="add" aria-pressed={edit?.id === ''} onClick={() => setEdit(NEW)}><span className="qrc"><GpmIcon name="plus" size={34} /></span><b>{T(['Add issue', 'إضافة مشكلة'])}</b></button></li>
        </ul>
        <div className="qrt" role="status">{undo && <><span>{T([`${undo.name[0]} removed`, `تمت إزالة «${undo.name[1]}»`])}</span>{undo.list && <button type="button" onClick={() => { saveReadyIssues(undo.kind, undo.list!); setUndo(null); }}>{T(['Undo', 'تراجع'])}</button>}</>}</div>
      </section>
      {edit && <Editor key={`${kind}${edit.id}`} issue={edit} taken={(en) => readyIssues(kind).some((x) => x.id !== edit.id && x.name[0].toLowerCase() === en.toLowerCase())} onSave={save} onRemove={() => remove(edit)} onClose={() => setEdit(null)} />}
    </div>
  );
}
