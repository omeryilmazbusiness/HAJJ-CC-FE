/** The profile of a person: what the system knows, and what the GPM can change about it. Who reports to whom follows from the places where people work. */
import { useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { explain } from '../../api/problems';
import { changeUser, createUser, removeUser, type RoleKey } from '../../api/users';
import { RANKS, namesOf, refresh, type Person, type Place, type Rank, type Task, type Work } from './data';
import { Badge, Face, RANK } from './look';
import { Facts, Popup, Status } from './parts';

function Field({ label, wide, children, ...input }: { label: string; wide?: boolean; children?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className={wide ? 'wide' : ''}><span className="mblb">{label}</span>{children ?? <input {...input} />}</label>;
}

const LEVEL = { gm: 'sector', sup: 'region', cm: 'camp', am: 'tent' } as const, NAME = { sector: 'Sector', region: 'Region', camp: 'Camp', tent: 'Tent' } as const, STEPS = ['sector', 'region', 'camp', 'tent'] as const;
/** The choice of a place, as deep as the role reaches. What is above `from` stands already. */
function Where({ g, at, from = 0, work: { places }, onChange }: { g: RoleKey; at: Place; from?: number; work: Work; onChange: (at: Place) => void }) {
  const names = namesOf(places), to = STEPS.indexOf(LEVEL[g]), byName = (a: [string, string], b: [string, string]) => a[1].localeCompare(b[1], 'en', { numeric: true });
  const LIST: Record<keyof Place, () => [string, string][]> = {
    sector: () => places.sectors.map((s) => [s.id, names.sector(s.id)]), region: () => places.regions.filter((r) => r.sector_id === at.sector).map((r) => [r.id, r.name]),
    camp: () => places.camps.filter((c) => c.region_id === at.region).map((c) => [c.id, c.name]), tent: () => places.tents.filter((t) => t.camp_id === at.camp).map((t) => [t.id, names.tent(t.id)]),
  };
  return STEPS.slice(from, to + 1).map((k, i) => (
    <Field key={k} label={NAME[k]}>
      <select value={at[k]} disabled={i + from > 0 && !at[STEPS[i + from - 1]]} onChange={(e) => onChange({ ...at, ...Object.fromEntries(STEPS.slice(i + from + 1).map((x) => [x, ''])), [k]: e.target.value })}>
        <option value="">Choose</option>{LIST[k]().sort(byName).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
      </select>
    </Field>
  ));
}

const clean = (s: string) => s.trim().replace(/\s+/g, ' '), digits = (s: string) => s.replace(/[\s()-]/g, '');
/** What is wrong with a name, a phone number or an email address, before anything is sent. */
function wrong(name: string, phone: string, email: string) {
  if (clean(name).length < 3) return 'The full name needs at least 3 letters.';
  if (!/^(\+|00)[1-9]\d{6,14}$/.test(digits(phone))) return 'Enter the phone number with its country code, such as +966501234567.';
  return email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim()) ? 'This is not an email address.' : '';
}

const TABS = [['ov', 'Overview'], ['ed', 'Edit'], ['rk', 'Rank'], ['mg', 'Manage']] as const;

export function ProfilePopup({ p, work, tasks, issues, onDone, onClose }: { p: Person; work: Work; tasks: readonly Task[]; issues: number; onDone: (said: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('ov'), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [sure, setSure] = useState(false);
  const [d, setD] = useState({ name: p.name, phone: p.phone, email: p.email, at: p.at });
  /** The next step down needs a place inside the present one. */
  const below = RANKS[RANKS.indexOf(p.g) + 1] as RoleKey | undefined, above = RANKS[RANKS.indexOf(p.g) - 1] as Rank | undefined, inside = { ...p.at };
  const [down, setDown] = useState(inside), [n, setN] = useState({ name: '', phone: '', email: '', at: inside }), [first, setFirst] = useState<{ name: string; password: string } | null>(null);
  const alive = useRef(true), root = p.g === 'gpm', { people } = work, boss = people.find((x) => x.id === p.boss), kids = people.filter((x) => x.boss === p.id), names = namesOf(work.places);
  const leave = () => { alive.current = false; onClose(); };
  /** One change at a time. Everything is read again after it, because the tree may look different. */
  const run = async (what: () => Promise<unknown>, said: string, then?: () => void) => {
    if (busy) return;
    setBusy(true); setErr('');
    try { await what(); await refresh(true); onDone(said); if (alive.current) then?.(); } catch (e) { setErr(explain(e)[0]); void refresh(true); } finally { setBusy(false); }
  };
  const at = (g: RoleKey, x: Place) => x[LEVEL[g]];

  const save = () => {
    const bad = wrong(d.name, d.phone, d.email), role = p.g as RoleKey, about = clean(d.name) !== p.name || digits(d.phone) !== p.phone || d.email.trim() !== p.email, moved = !root && !p.several && at(role, d.at) !== at(role, p.at);
    if (bad) { setErr(bad); return; }
    if (moved && !at(role, d.at)) { setErr(`Choose the ${LEVEL[role]}.`); return; }
    if (!about && !moved) { setErr('No changes to save.'); return; }
    void run(() => changeUser(p, { ...(about && { about: { name: clean(d.name), phone: digits(d.phone), email: d.email.trim() } }), ...(moved && { work: { role, at: at(role, d.at) } }) }), 'Profile saved', () => setTab('ov'));
  };
  const move = (g: RoleKey, place: Place) => {
    if (!at(g, place)) { setErr(`Choose the ${LEVEL[g]}.`); return; }
    void run(() => changeUser(p, { work: { role: g, at: at(g, place) } }), `${p.name} is ${RANK[g].full} now`, () => setTab('ov'));
  };
  const add = () => {
    const bad = wrong(n.name, n.phone, n.email);
    if (bad) { setErr(bad); return; }
    if (!below || !at(below, n.at)) { setErr(`Choose the ${LEVEL[below!]}.`); return; }
    void run(async () => { const made = await createUser({ name: clean(n.name), phone: digits(n.phone), email: n.email.trim(), work: { role: below, at: at(below, n.at) } }); setFirst({ name: made.user.full_name, password: made.temporary_password }); }, 'Profile created', () => setN({ name: '', phone: '', email: '', at: inside }));
  };
  const done = tasks.length ? `${Math.round(tasks.reduce((s, t) => s + t.pr, 0) / tasks.length)}%` : '–', open = tasks.filter((t) => t.st !== 'Done').length;

  return (
    <Popup label={`Profile of ${p.name}`} col={RANK[p.g].col} onClose={leave} head={<b>Profile</b>}>
      <div className="psph">
        <Face name={p.name} photo={p.photo} col={RANK[p.g].col} />
        <div>
          <h2>{p.name}</h2>
          <span className="psro" style={{ color: RANK[p.g].col }}><Badge g={p.g} />{RANK[p.g].full}<Status col={p.on ? '#34D399' : '#F59E0B'}>{p.on ? 'Active' : 'Suspended'}</Status></span>
        </div>
      </div>
      <div className="mbtabs">{TABS.map(([k, label]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => { setTab(k); setErr(''); setSure(false); }}>{label}</button>)}</div>
      <div className="mbpv pspv" key={tab}>
        {tab === 'ov' && (
          <>
            <dl className="psst">{[['Direct reports', kids.length], ['Open tasks', open], ['Open issues', issues], ['Completion', done]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            <Facts rows={[['Title', RANK[p.g].full], ['Reports to', boss?.name ?? '–'], ['Sector', p.zone], ['Region', p.region], ['Works at', p.scope], ['Phone', p.phone || '–'], ['Email', p.email || '–']]} />
            {kids.length > 0 && <div className="pssc"><span className="mblb">Direct reports</span><p>{kids.map((k) => k.name).join(' · ')}</p></div>}
          </>
        )}
        {tab === 'ed' && (
          <>
            <div className="psfm">
              <Field label="Full name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
              <Field label="Phone" value={d.phone} inputMode="tel" onChange={(e) => setD({ ...d, phone: e.target.value })} />
              <Field label="Email" wide value={d.email} inputMode="email" placeholder="Optional" onChange={(e) => setD({ ...d, email: e.target.value })} />
              {!root && !p.several && <Where g={p.g as RoleKey} at={d.at} work={work} onChange={(x) => setD({ ...d, at: x })} />}
            </div>
            {p.several && <p className="mbem">{p.name} works in several places, so the place cannot be changed here.</p>}
            <div className="mbac end"><button type="button" disabled={busy} onClick={() => { setD({ name: p.name, phone: p.phone, email: p.email, at: p.at }); setErr(''); }}>Reset</button><button type="button" className="go" disabled={busy} onClick={save}>Save changes</button></div>
          </>
        )}
        {tab === 'rk' && (
          <>
            <ol className="psld">{RANKS.map((g) => <li key={g} className={g === p.g ? 'on' : ''} aria-current={g === p.g || undefined}><i />{RANK[g].short}</li>)}</ol>
            {root ? <p className="mbem">The General Project Manager is the top rank and cannot be changed.</p> : p.several ? <p className="mbem">{p.name} works in several places, so the rank cannot be changed here.</p> : (
              <>
                {above && above !== 'gpm' && <div className="psac"><div><h3>Promote to {RANK[above].full}</h3><p>{above === 'gm' ? names.sector(p.at.sector) : above === 'sup' ? names.region(p.at.region) : names.camp(p.at.camp)}</p></div><button type="button" disabled={busy} onClick={() => move(above, p.at)}>Promote</button></div>}
                {below && <div className="psac"><div><h3>Demote to {RANK[below].full}</h3><div className="psfm"><Where g={below} at={down} from={STEPS.indexOf(LEVEL[below])} work={work} onChange={setDown} /></div></div><button type="button" disabled={busy} onClick={() => move(below, down)}>Demote</button></div>}
              </>
            )}
          </>
        )}
        {tab === 'mg' && (
          <>
            {first ? (
              <div className="pspw" role="status"><h3>{first.name} can sign in now</h3><p>First password, shown only this once:</p><b>{first.password}</b><div className="mbac end"><button type="button" className="go" onClick={() => setFirst(null)}>Done</button></div></div>
            ) : below && (
              <>
                <h3>New {RANK[below].full}</h3>
                <div className="psfm">
                  <Field label="Full name" value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} /><Field label="Phone" value={n.phone} inputMode="tel" placeholder="+966…" onChange={(e) => setN({ ...n, phone: e.target.value })} />
                  <Field label="Email" value={n.email} inputMode="email" placeholder="Optional" onChange={(e) => setN({ ...n, email: e.target.value })} /><Where g={below} at={n.at} from={STEPS.indexOf(LEVEL[below])} work={work} onChange={(x) => setN({ ...n, at: x })} />
                </div>
                <div className="mbac end"><button type="button" className="go" disabled={busy} onClick={add}>Create profile</button></div>
              </>
            )}
            {!root && !first && (
              <>
                <div className="psac"><div><h3>{p.on ? 'Suspend profile' : 'Reactivate profile'}</h3><p>{p.on ? 'The person can no longer sign in. Tasks stay assigned.' : 'The person can sign in again.'}</p></div><button type="button" disabled={busy} onClick={() => void run(() => changeUser(p, { active: !p.on }), p.on ? 'Profile suspended' : 'Profile reactivated')}>{p.on ? 'Suspend' : 'Reactivate'}</button></div>
                <div className="psac red">
                  <div><h3>Delete profile</h3><p>{sure ? `${kids.length ? `${kids.length} direct report${kids.length > 1 ? 's' : ''} will report one step up. ` : ''}${open ? `${open} open task${open > 1 ? 's' : ''} will need somebody else.` : 'No open tasks are affected.'}` : 'Closes the account and frees the place.'}</p></div>
                  {sure ? <><button type="button" onClick={() => setSure(false)}>Cancel</button><button type="button" className="del" disabled={busy} onClick={() => void run(() => removeUser(p.id), 'Profile deleted', leave)}>Confirm delete</button></> : <button type="button" className="del" onClick={() => setSure(true)}>Delete</button>}
                </div>
              </>
            )}
          </>
        )}
      </div>
      <p className="pser" role="alert">{err}</p>
    </Popup>
  );
}
