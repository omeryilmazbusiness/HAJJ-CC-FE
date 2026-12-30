/** Personnel Spotlight: the people as a tree, and one person at a time with their tasks. */
import { useEffect, useRef, useState } from 'react';
import type { Program } from '../../api/tasks';
import { Soft } from '../../shell/Soft';
import { useIssues, type Issue } from '../qms/issues';
import { qrPath, SIZE } from '../qr/encode';
import { waitingFor, type Person, type Task, type Work } from './data';
import { Badge, Face, RANK, columns, isLate, when } from './look';
import { Column, Facts, Filters, ICON, Icon, Over, Popup, Status, tint } from './parts';
import { ProfilePopup } from './Profile';
import { TaskPopup } from './TaskPopup';
import './spotlight.css';

interface Chosen { sector: string; role: string; tasks: string; issues: string }
const NONE: Chosen = { sector: '', role: '', tasks: '', issues: '' };
const telOf = (phone: string) => phone.replace(/^\+966(\d{2})(\d{3})(\d{4})$/, '+966 $1 $2 $3');
const URGENT = { critical: ['Critical', '#FB7185'], high: ['High', '#F59E0B'], medium: ['Medium', '#94A3B8'] } as const;
const STAND: Record<Issue['status'], string> = { open: 'Open', returned: 'Sent back', awaiting: 'In review', blocked: 'Blocked', approved: 'Completed', rejected: 'Rejected' };

function IssuePopup({ x, who, onClose }: { x: Issue; who: string; onClose: () => void }) {
  return (
    <Popup label={x.title[0]} col="#FB7185" onClose={onClose} head={<><b>QMS issue</b><span>{x.no}</span></>}>
      <h2 className="mbpt">{x.title[0]}</h2>
      <Status col="#FB7185">{STAND[x.status]}</Status>
      {x.report && <p className="mbd psds">{x.report[0]}</p>}
      <Facts rows={[['Priority', ...URGENT[x.priority]], ['Waits for', who], ['Location', [x.zone, x.camp ? `Camp ${x.camp}` : x.country[0], x.tent ? `Tent ${String(x.tent).padStart(3, '0')}` : ''].filter(Boolean).join(' · ')], ['Category', x.category[0]], ['Reported', when(x.reported)]]} />
      <a className="mbq" href="#" data-nav="04_QMS_Kanban_Issue_Board.dc.html">QMS Issue Board<Icon d={ICON.chevron} size={16} /></a>
    </Popup>
  );
}

function One({ p, boss, tasks, issues, onTask, onIssue, onProfile }: { p: Person; boss?: Person; tasks: Task[]; issues: readonly Issue[]; onTask: (id: string) => void; onIssue: (id: string) => void; onProfile: () => void }) {
  const [only, setOnly] = useState(''), [sorted, setSorted] = useState<Partial<Record<Program, boolean>>>({});
  const avg = tasks.length ? Math.round(tasks.reduce((n, t) => n + t.pr, 0) / tasks.length) : undefined, late = tasks.filter((t) => isLate(t) && t.st !== 'Done');
  const alerts = issues.length ? issues.map((x) => ({ key: x.id, t: x.title[0], go: () => onIssue(x.id) })) : late.map((t) => ({ key: t.id, t: t.title, go: () => onTask(t.id) })), col = RANK[p.g].col;
  return (
    <div className="psn">
      <div className="psh">
        <button type="button" className="psa" style={tint(col)} aria-haspopup="dialog" aria-label={`Profile of ${p.name}`} onClick={onProfile}>
          <svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="101" /><path d="M224 120A104 104 0 0 1 120 224" /></svg>
          <Face name={p.name} photo={p.photo} col={col} />
        </button>
        <div className="psi">
          <span className="psro" style={{ color: col }}><Badge g={p.g} />{RANK[p.g].full}{!p.on && <Status col="#F59E0B">Suspended</Status>}</span>
          <h2>{p.name}</h2>
          <p>{p.zone} · {p.scope}</p>
          {boss && <p className="psrp">Reports to <b>{boss.name}</b></p>}
        </div>
        {p.phone && (
          <a className="psqr" href={`tel:${p.phone}`} aria-label={`Call ${telOf(p.phone)}`}>
            <svg viewBox={`-4 -4 ${SIZE + 8} ${SIZE + 8}`} width="136" height="136" shapeRendering="crispEdges" aria-hidden="true"><rect x="-4" y="-4" width={SIZE + 8} height={SIZE + 8} fill="#0B1322" /><path d={qrPath(`tel:${p.phone}`)} fill="#7DD3FC" /></svg>
            <span><Icon d={ICON.phone} />Scan to Call</span>
            <b>{telOf(p.phone)}</b>
          </a>
        )}
      </div>
      <div className="psm">
        <div style={tint('#38BDF8')}><span className="mblb">Completion</span><b>{avg ?? '–'}{avg !== undefined && <small>%</small>}</b><span className="mbbar"><i style={{ width: `${avg ?? 0}%` }} /></span></div>
        {([['In Progress', '#38BDF8'], ['Blocked', '#FB7185']] as const).map(([st, c]) => (
          <button key={st} type="button" className={only === st ? 'on' : ''} style={tint(c)} aria-pressed={only === st} title={`Show only ${st}`} onClick={() => setOnly(only === st ? '' : st)}><span className="mblb">{st}</span><b>{tasks.filter((t) => t.st === st).length}</b><span className="mbbar"><i style={{ width: only === st ? '100%' : 0 }} /></span></button>
        ))}
        <div className="psal" style={tint(alerts.length ? '#FB7185' : '#34D399')}>
          <span className="mblb">{!issues.length && late.length ? 'Overdue' : 'Open issues'}</span>
          {alerts.slice(0, 3).map((a) => <button key={a.key} type="button" aria-haspopup="dialog" onClick={a.go}><i />{a.t}<Icon d={ICON.chevron} size={14} /></button>)}
          {alerts.length > 3 && <span className="psmo">{alerts.length - 3} more</span>}
          {!alerts.length && <Status col="#34D399">All clear</Status>}
        </div>
      </div>
      <div className="mbcs">{columns(tasks.filter((t) => !only || t.st === only), sorted, (k) => setSorted((x) => ({ ...x, [k]: !x[k] })), onTask).map((k) => <Column key={k.key} c={k} />)}</div>
    </div>
  );
}

export function Spotlight({ work }: { work: Work }) {
  const { people, tasks } = work, issues = useIssues(), list = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState(''), [menu, setMenu] = useState(false), [f, setF] = useState(NONE), [open, setOpen] = useState<Record<string, boolean>>(() => Object.fromEntries(people.filter((p) => p.depth < 2).map((p) => [p.id, true])));
  const [at, setAt] = useState(people[0]?.id ?? ''), [play, setPlay] = useState(true), [pop, setPop] = useState<{ task?: string; issue?: string; profile?: boolean }>({}), [toast, setToast] = useState('');
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(''), 2600); return () => window.clearTimeout(id); }, [toast]);
  const byId = new Map(people.map((p) => [p.id, p])), held = new Map(people.map((p) => [p.id, waitingFor(p, issues)])), of = (p: Person) => tasks.filter((t) => t.who === p.id);
  const filtered = Object.values(f).some(Boolean), active = filtered || !!q.trim();
  const match = (p: Person) => (!q.trim() || `${p.name} ${RANK[p.g].full} ${p.zone} ${p.region} ${p.scope} ${p.phone}`.toLowerCase().includes(q.trim().toLowerCase())) && (!f.sector || p.zone.includes(f.sector)) && (!f.role || p.g === f.role)
    && (!f.tasks || of(p).some((t) => (f.tasks === 'late' ? isLate(t) && t.st !== 'Done' : t.st === f.tasks))) && (!f.issues || (held.get(p.id)!.length > 0) === (f.issues === 'with'));
  const up = (p: Person): Person[] => { const b = byId.get(p.boss); return b ? [b, ...up(b)] : []; };
  const seen = active ? people.filter(match) : people.filter((p) => up(p).every((b) => open[b.id]));
  // Whoever is shown may have left the team or the search: then the first one comes.
  const cur = (active ? seen.find((p) => p.id === at) ?? seen[0] : undefined) ?? byId.get(at) ?? people[0];
  const go = (id: string) => { const p = byId.get(id); if (!p) return; setAt(id); setOpen((x) => ({ ...x, ...Object.fromEntries(up(p).map((b) => [b.id, true])) })); };
  /** The sequence leaves out the Amirs, unless they are looked for. */
  const order = (active ? seen : people.filter((p) => p.g !== 'am')), pos = order.findIndex((p) => p.id === cur?.id);
  const step = (d: 1 | -1) => {
    if (!order.length) return;
    if (pos >= 0) { go(order[(pos + d + order.length) % order.length].id); return; }
    const mine = people.indexOf(cur), next = order.findIndex((p) => people.indexOf(p) > mine), gap = next < 0 ? order.length : next;
    go(order[(d > 0 ? gap : gap - 1 + order.length) % order.length].id);
  };
  useEffect(() => { list.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [cur?.id]);
  const one = (k: keyof Chosen, label: string, opts: [string, string][]) => ({ label, opts: opts.map(([v, name]) => ({ label: name, on: f[k] === v, go: () => setF((x) => ({ ...x, [k]: x[k] === v ? '' : v })) })) });
  const task = tasks.find((t) => t.id === pop.task), issue = issues.find((x) => x.id === pop.issue), close = () => setPop({});
  if (!cur) return <div className="tkwait"><p>Nobody works in the team yet. Add people in the control panel.</p></div>;

  return (
    <main className="ps">
      <aside className="psl" aria-label="Personnel">
        <div className="psq" onKeyDown={(e) => { if (e.key === 'Escape') setMenu(false); }}>
          <label className="mbs"><Icon d={ICON.search} /><input type="search" value={q} placeholder="Search people" aria-label="Search people" onChange={(e) => setQ(e.target.value)} /></label>
          <button type="button" className={`mbx${menu || filtered ? ' on' : ''}`} aria-label="Filter people" title="Filter" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon d={ICON.filter} size={20} /></button>
          <Soft>{menu && <Filters label="Filter people" onClose={() => setMenu(false)} groups={[
            one('sector', 'Sector', [['Arafat', 'Arafat'], ['Mina', 'Mina']]), one('role', 'Role', Object.entries(RANK).map(([k, r]) => [k, r.short])),
            one('tasks', 'Tasks', [['In Progress', 'In Progress'], ['Blocked', 'Blocked'], ['late', 'Overdue']]), one('issues', 'Issues', [['with', 'With issues'], ['clean', 'No issues']]),
          ]} />}</Soft>
        </div>
        {filtered && <button type="button" className="psc" onClick={() => setF(NONE)}>Clear filters</button>}
        <div className="psp" ref={list}>
          {seen.map((p) => { const n = held.get(p.id)!.length; return (
            <div key={p.id} className={`psr${p.id === cur.id ? ' on' : ''}${p.on ? '' : ' off'}`} style={{ paddingInlineStart: active ? 0 : p.depth * 14 }}>
              {!active && p.kids > 0 ? <button type="button" className="pst" aria-expanded={!!open[p.id]} aria-label={`Reports of ${p.name}`} onClick={() => setOpen((x) => ({ ...x, [p.id]: !x[p.id] }))}><Icon d={ICON.chevron} size={16} /></button> : <span className="pst" />}
              <button type="button" className="psb" aria-pressed={p.id === cur.id} onClick={() => go(p.id)}>
                <Face name={p.name} photo={p.photo} col={RANK[p.g].col} />
                <span><b>{p.name}</b><small style={{ color: RANK[p.g].col }}>{RANK[p.g].short}</small></span>
                {n > 0 && <em title={`${n} open ${n > 1 ? 'issues' : 'issue'}`}><Icon d={ICON.alert} size={14} />{n}</em>}
              </button>
            </div>
          ); })}
          {!seen.length && <p className="mbem">No one matches</p>}
        </div>
      </aside>
      <section className="psv" aria-label={cur.name}>
        <div className="psx">
          <button type="button" className="mbx" aria-label="Previous person" title="Previous" onClick={() => step(-1)}><Icon d={ICON.prev} /></button>
          <button type="button" className="mbx" aria-label={play ? 'Pause sequence' : 'Resume sequence'} title={play ? 'Pause' : 'Play'} onClick={() => setPlay(!play)}><Icon d={play ? ICON.pause : ICON.play} /></button>
          <button type="button" className="mbx" aria-label="Next person" title="Next" onClick={() => step(1)}><Icon d={ICON.chevron} /></button>
          <span>{pos < 0 ? '' : `${pos + 1} / ${order.length}`}</span>
          {/* The line is the clock of the sequence: when it is full, the next person comes. */}
          <i className={!play || menu || pop.task || pop.issue || pop.profile ? 'held' : ''}><u key={cur.id} onAnimationEnd={() => step(1)} /></i>
          <button type="button" className="psd" aria-haspopup="dialog" onClick={() => setPop({ profile: true })}>Profile details</button>
        </div>
        <One key={cur.id} p={cur} boss={byId.get(cur.boss)} tasks={of(cur)} issues={held.get(cur.id)!} onTask={(id) => setPop({ task: id })} onIssue={(id) => setPop({ issue: id })} onProfile={() => setPop({ profile: true })} />
      </section>
      <Over>{issue && <IssuePopup x={issue} who={cur.name} onClose={close} />}</Over>
      <Over>{task && <TaskPopup key={task.id} t={task} who={byId.get(task.who)?.name} onClose={close} />}</Over>
      <Over>{pop.profile && <ProfilePopup key={[cur.id, cur.g, ...Object.values(cur.at)].join()} p={cur} work={work} tasks={of(cur)} issues={held.get(cur.id)!.length} onDone={setToast} onClose={close} />}</Over>
      <div className="psto" role="status">{toast && <Status col="#34D399">{toast}</Status>}</div>
    </main>
  );
}
