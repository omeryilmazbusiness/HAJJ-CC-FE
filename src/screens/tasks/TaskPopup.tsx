/** One task: what it is, how far each place is, what happened and what was said about it. */
import { useEffect, useRef, useState } from 'react';
import { create, read } from '../../api/client';
import { decidePlace } from '../../api/tasks';
import { explain } from '../../api/problems';
import type { components } from '../../api/schema';
import { RadarLoader } from '../../components/RadarLoader';
import { namesOf, placeOf, refresh, useWork, type Task } from './data';
import { PRIO, STATUS, TYPE, isLate, planOf, span, spent, timeOf, when } from './look';
import { Facts, ICON, Icon, Popup, Status, tint } from './parts';

type Unit = components['schemas']['TaskUnit'];
type Entry = components['schemas']['TaskLogEntry'];
type Kind = 'late' | 'blk' | 'check' | 'prog' | 'pend' | 'done';
const KIND: Record<Kind, readonly [string, string]> = { late: ['Delayed', '#F59E0B'], blk: ['Blocked', '#FB7185'], check: ['To be checked', '#A5B4FC'], prog: ['In progress', '#38BDF8'], pend: ['Pending', '#94A3B8'], done: ['Done', '#34D399'] };
/** A place goes through three steps: started, sent in, checked. */
const STEP: Record<Unit['status'], number> = { open: 0, in_progress: 1, blocked: 1, ready_to_test: 2, done: 3, cancelled: 0 };
const SAID: Partial<Record<Entry['action'], string>> = { created: 'Task created', changed: 'Task changed', completed: 'Task completed', cancelled: 'Task cancelled' };
const AT: Partial<Record<Entry['action'], string>> = { started: 'started', blocked: 'blocked', submitted: 'sent in to be checked', verified: 'checked and done', returned: 'sent back' };

const ago = (at?: string | null) => (at ? `${span(Date.now() - Date.parse(at))} ago` : '');

type Proof = components['schemas']['TaskEvidence'];

/** The photos of the work at one place, and the decision about it. */
function Review({ task, unit, name, onDone }: { task: string; unit: string; name: string; onDone: () => void }) {
  const [proof, setProof] = useState<Proof[] | 'loading' | 'failed'>('loading'), [n, setN] = useState(0), [note, setNote] = useState(''), [missing, setMissing] = useState(false), [busy, setBusy] = useState(false), [fault, setFault] = useState('');
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let on = true;
    read('/api/v1/tasks/{id}/evidence', undefined, { id: task }).then((r) => { if (on) setProof(r.items.filter((e) => e.unit_id === unit && e.url).sort((a, b) => b.created_at.localeCompare(a.created_at))); }, () => { if (on) setProof('failed'); });
    return () => { on = false; };
  }, [task, unit]);
  const decide = async (back: boolean) => {
    if (busy) return;
    if (back && !note.trim()) { setMissing(true); field.current?.focus(); return; }
    setBusy(true); setFault('');
    try { await decidePlace(task, unit, back ? note.trim() : undefined); await refresh(); onDone(); } catch (e) { setFault(explain(e)[0]); } finally { setBusy(false); }
  };
  const photos = typeof proof === 'object' ? proof.filter((e) => e.kind === 'photo') : [], photo = photos[Math.min(n, photos.length - 1)];
  return (
    <section className="mbrv" aria-label={`Check ${name}`}>
      <div className="mbrp">
        {photo ? <a href={photo.url} target="_blank" rel="noreferrer"><img src={photo.url} alt={`The work at ${name}`} /></a> : <p role="status">{proof === 'loading' ? 'Loading the photos' : proof === 'failed' ? 'The photos did not load' : 'No photo'}</p>}
        {photo && <time>{when(Date.parse(photo.created_at))}</time>}
        {photos.length > 1 && <nav aria-label="Photos">{photos.map((e, i) => <button key={e.id} type="button" aria-pressed={e === photo} aria-label={`Photo ${i + 1}`} onClick={() => setN(i)}>{i + 1}</button>)}</nav>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void decide(true); }}>
        <b>{name}</b>
        <label className={`mbs${missing ? ' err' : ''}`}><input ref={field} value={note} maxLength={1000} dir="auto" placeholder="What is missing?" aria-label="What is missing?" aria-invalid={missing} onChange={(e) => { setNote(e.target.value); setMissing(false); setFault(''); }} /></label>
        <small role={missing || fault ? 'alert' : undefined}>{fault || (missing ? 'Write what is missing to send it back' : 'Needed to send it back')}</small>
        <div><button type="submit" className="bk" disabled={busy}>Send back</button><button type="button" className="ok" disabled={busy || !photo} onClick={() => void decide(false)}>Approve</button></div>
      </form>
    </section>
  );
}

/** The places and the log of a task, read again whenever the task has changed. */
function useDetail(t: Task) {
  const [d, setD] = useState<{ units: Unit[]; log: Entry[] } | 'loading' | 'failed'>('loading'), [turn, setTurn] = useState(0);
  useEffect(() => {
    let on = true;
    Promise.all([read('/api/v1/tasks/{id}/units', undefined, { id: t.id }), read('/api/v1/tasks/{id}/log', undefined, { id: t.id })])
      .then(([units, log]) => { if (on) setD({ units: units.items, log: log.items }); }, () => { if (on) setD((x) => (typeof x === 'object' ? x : 'failed')); });
    return () => { on = false; };
  }, [t.id, t.version, turn]);
  return { d, again: () => { setD((x) => (typeof x === 'object' ? x : 'loading')); setTurn((n) => n + 1); }, add: (e: Entry) => setD((x) => (typeof x === 'object' ? { ...x, log: [...x.log, e] } : x)) };
}

function Comments({ id, log, onAdd }: { id: string; log: Entry[]; onAdd: (e: Entry) => void }) {
  const [txt, setTxt] = useState(''), [busy, setBusy] = useState(false), [fault, setFault] = useState('');
  const said = log.filter((e) => e.action === 'commented');
  const send = async () => {
    if (!txt.trim() || busy) return;
    setBusy(true); setFault('');
    try { onAdd(await create('/api/v1/tasks/{id}/comments', { note: txt.trim() }, { id })); setTxt(''); } catch (e) { setFault(explain(e)[0]); } finally { setBusy(false); }
  };
  return (
    <>
      <ul className="mbcmts">{said.map((e) => <li key={e.id}><b>{e.actor_name}</b><time>{when(Date.parse(e.created_at))}</time><p>{e.note}</p></li>)}</ul>
      {!said.length && <p className="mbem">No comments yet</p>}
      {fault && <p className="mbd why" role="alert">{fault}</p>}
      <form className="mbs mbcf" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <input value={txt} maxLength={1000} placeholder="Add a comment" aria-label="Add a comment" onChange={(e) => setTxt(e.target.value)} />
        <button type="submit" className="mbx" aria-label="Send comment" disabled={!txt.trim() || busy}><Icon d={ICON.send} /></button>
      </form>
    </>
  );
}

const TABS = [['overview', 'Overview'], ['places', 'Places'], ['tl', 'Timeline'], ['act', 'Comments']] as const;

/** With `check` it opens at the places that wait to be checked. */
export function TaskPopup({ t, who, check, onClose }: { t: Task; who?: string; check?: boolean; onClose: () => void }) {
  const [sec, setSec] = useState<(typeof TABS)[number][0]>(check ? 'places' : 'overview'), [only, setOnly] = useState<Kind | ''>(check ? 'check' : ''), [pick, setPick] = useState('');
  const { d, again, add } = useDetail(t), names = namesOf(useWork().places), plan = planOf(t), el = spent(t);
  const label = (u: Unit) => { const at = placeOf(u); return at.tent ? `Tent ${names.tent(at.tent)}` : names.of(at); };
  const units = typeof d === 'object' ? d.units.filter((u) => u.status !== 'cancelled').map((u) => {
    const k: Kind = u.status === 'done' ? 'done' : u.status === 'blocked' ? 'blk' : u.status === 'ready_to_test' ? 'check' : isLate(t) ? 'late' : u.status === 'in_progress' ? 'prog' : 'pend';
    const time = k === 'done' ? `Done ${ago(u.completed_at)}` : k === 'check' ? `Sent in ${ago(u.submitted_at)}` : k === 'late' ? `Overdue ${span(Date.now() - t.due)}` : k === 'prog' ? `Started ${ago(u.started_at)}` : KIND[k][0];
    return { id: u.id, name: label(u), k, time, why: u.block_reason || (u.status === 'in_progress' ? u.return_note : ''), step: STEP[u.status] };
  }).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })) : [];
  // Coming to check, the next place is open at once.
  const chosen = units.find((u) => u.id === pick) ?? (check && only === 'check' ? units.find((u) => u.k === 'check') : undefined), reasons = [...new Set(units.filter((u) => u.k === 'blk').map((u) => u.why))];
  const unitName = (id: string | null) => (typeof d === 'object' && id ? d.units.filter((u) => u.id === id).map(label)[0] ?? 'A place' : 'The work');
  const steps = typeof d === 'object' ? d.log.filter((e) => e.action !== 'commented').map((e) => ({
    id: e.id, at: Date.parse(e.created_at), note: e.note, by: e.actor_name,
    txt: e.action === 'assigned' ? (e.person_name ? `Assigned to ${e.person_name}` : 'Assigned to nobody') : SAID[e.action] ?? `${unitName(e.unit_id)} ${AT[e.action]}`,
  })) : [];
  // Tasks from before the log have no first entry.
  if (typeof d === 'object' && !d.log.some((e) => e.action === 'created')) steps.unshift({ id: 'made', at: t.made, note: '', by: '', txt: 'Task created' });

  return (
    <Popup label={t.title} col={STATUS[t.st]} onClose={onClose} head={<><b style={{ color: TYPE[t.trk][1] }}>{TYPE[t.trk][0]}</b><span>{t.no}</span></>}>
      <h2 className="mbpt">{t.title}</h2>
      <Status col={STATUS[t.st]}>{t.st}</Status>
      <div className="mbtabs">{TABS.map(([k, name]) => <button key={k} type="button" aria-pressed={sec === k} onClick={() => { setSec(k); setPick(''); }}>{name}</button>)}</div>
      <div className="mbpv" key={sec}>
        {sec === 'overview' && (
          <>
            {t.desc && <p className="mbd">{t.desc}</p>}
            {reasons.map((r) => <p key={r} className="mbd why">{r}</p>)}
            <div className="mbpg">
              <div><b>{t.pr}<small>%</small></b><span style={{ color: plan.col }}>{plan.name}</span></div>
              <span className="mbbar" title={el === undefined ? undefined : `Expected ${el}%`}><i style={{ width: `${t.pr}%`, background: plan.col }} />{el !== undefined && <u style={{ insetInlineStart: `${Math.min(el, 99.6)}%` }} />}</span>
              {el !== undefined && <small>Expected {el}%</small>}
            </div>
            <Facts rows={[
              ['Priority', t.prio, PRIO[t.prio]], ['Assignee', who ?? (t.who ? 'No longer in the team' : 'Nobody yet')], ['Location', t.at.camp || t.at.region ? `${t.sector} · ${t.place}` : t.place],
              ['Time limit', t.due ? span(t.due - t.made) : 'None'], [t.st === 'Done' ? 'Result' : 'Time left', timeOf(t) || (t.st === 'Done' ? 'Done' : 'No limit'), isLate(t) ? '#FB7185' : ''], ['Places', String(t.units)],
            ]} />
          </>
        )}
        {sec !== 'overview' && typeof d !== 'object' && (d === 'loading' ? <div className="tkwait"><RadarLoader /></div> : <div className="tkwait" role="alert"><p>This did not load.</p><button type="button" onClick={again}>Try again</button></div>)}
        {sec === 'places' && typeof d === 'object' && (
          <>
            <div className="mbct" role="group" aria-label="Filter places by status">{(Object.keys(KIND) as Kind[]).map((k) => ({ k, n: units.filter((u) => u.k === k).length })).filter((c) => c.n).map((c) => <button key={c.k} type="button" className={only === c.k ? 'on' : ''} aria-pressed={only === c.k} onClick={() => { setOnly(only === c.k ? '' : c.k); setPick(''); }} style={tint(KIND[c.k][1])}><i />{KIND[c.k][0]}<b>{c.n}</b></button>)}</div>
            <div className="mbtn">
              {units.filter((u) => !only || u.k === only).map((u) => (
                <button key={u.id} type="button" className={chosen === u ? 'on' : ''} disabled={!u.why && u.k !== 'check'} aria-pressed={chosen === u} aria-label={`${u.name}, ${KIND[u.k][0]}`} onClick={() => setPick(pick === u.id ? '' : u.id)} style={tint(KIND[u.k][1])}>
                  <b>{u.name}</b><small>{u.time}</small><span className="mbbar"><i style={{ width: `${(u.step / 3) * 100}%` }} /></span>
                </button>
              ))}
            </div>
            {only === 'check' && !units.some((u) => u.k === 'check') && <p className="mbem">Everything is checked</p>}
            {chosen?.k === 'check' ? <Review key={chosen.id} task={t.id} unit={chosen.id} name={chosen.name} onDone={() => { setPick(''); again(); }} /> : <div className="mbwhy" role="status">{chosen && <><b style={{ color: KIND[chosen.k][1] }}>{chosen.name} · {KIND[chosen.k][0]}</b><p>{chosen.why}</p></>}</div>}
          </>
        )}
        {sec === 'tl' && typeof d === 'object' && <ol className="mbtl">{steps.map((e) => <li key={e.id}><i /><b>{e.txt}{(e.note || e.by) && <small>{[e.note, e.by].filter(Boolean).join(' · ')}</small>}</b><span>{when(e.at)}</span></li>)}</ol>}
        {sec === 'act' && typeof d === 'object' && <Comments id={t.id} log={d.log} onAdd={add} />}
      </div>
    </Popup>
  );
}
