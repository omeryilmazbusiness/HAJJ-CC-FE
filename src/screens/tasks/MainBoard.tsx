/** Main Board of Task Management: frameless lists per task type, with details in a popup. */
import { useState } from 'react';
import { askForNew } from '../../shell/control/ask';
import { Soft } from '../../shell/Soft';
import type { Program } from '../../api/tasks';
import type { Task, Work } from './data';
import { ImportPopup } from './Import';
import { PLANS, PRIO, RANK, STATUS, columns, planOf, spent } from './look';
import { Column, Filters, ICON, Icon, Over, Status } from './parts';
import { TaskPopup } from './TaskPopup';

/** How many tasks the last list has made; kept here because the actions stand in the head of the screen. */
export function MainActions({ work }: { work: Work }) {
  const [open, setOpen] = useState(false), [made, setMade] = useState(0);
  return (
    <div className="mbac">
      <span className="mbfl" role="status">{made > 0 && <><Status col="#34D399">{made} {made === 1 ? 'task' : 'tasks'} created</Status><button type="button" className="mbx" aria-label="Dismiss" onClick={() => setMade(0)}><Icon d={ICON.close} size={16} /></button></>}</span>
      <button type="button" onClick={() => setOpen(true)}><Icon d={ICON.upload} />Import Q&amp;Q</button>
      <button type="button" className="go" onClick={() => askForNew('task')}><Icon d={ICON.plus} />New Task</button>
      <Over>{open && <ImportPopup work={work} onMade={(n) => setMade((x) => x + n)} onClose={() => setOpen(false)} />}</Over>
    </div>
  );
}

const MANY = ['status', 'prio', 'plan', 'who', 'role'] as const;
type Chosen = Record<(typeof MANY)[number], string[]> & { sector: string; cmp: '' | 'tasks' | 'who' };
const NONE: Chosen = { status: [], prio: [], plan: [], who: [], role: [], sector: '', cmp: '' };

export function MainBoard({ work: { tasks, people } }: { work: Work }) {
  const [q, setQ] = useState(''), [menu, setMenu] = useState(false), [f, setF] = useState(NONE), [sorted, setSorted] = useState<Partial<Record<Program, boolean>>>({}), [open, setOpen] = useState('');
  const person = new Map(people.map((p) => [p.id, p])), rankOf = (t: Task) => person.get(t.who)?.g ?? '', find = q.trim().toLowerCase();
  const has = (l: string[], v: string) => !l.length || l.includes(v);
  const shown = tasks.filter((t) => (!f.sector || t.sector === f.sector) && has(f.status, t.st) && has(f.prio, t.prio) && has(f.plan, planOf(t).name) && has(f.who, t.who) && has(f.role, rankOf(t))
    && (!find || `${t.title} ${t.no} ${t.desc} ${t.place} ${person.get(t.who)?.name ?? ''}`.toLowerCase().includes(find)));
  const count = MANY.reduce((n, k) => n + f[k].length, 0) + Number(!!f.sector) + Number(!!f.cmp);

  const many = (k: (typeof MANY)[number], label: string, opts: [string, string][]) => ({ label, opts: opts.map(([v, name]) => ({ label: name, on: f[k].includes(v), go: () => setF((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] })) })) });
  const one = <K extends 'sector' | 'cmp'>(k: K, label: string, opts: [Chosen[K], string][]) => ({ label, opts: opts.map(([v, name]) => ({ label: name, on: f[k] === v, go: () => setF((x) => ({ ...x, [k]: x[k] === v ? '' : v })) })) });
  const same = (l: readonly string[]) => l.map((x): [string, string] => [x, x]);
  const busy = people.filter((p) => tasks.some((t) => t.who === p.id));
  const groups = [
    many('status', 'Status', same(Object.keys(STATUS))), many('prio', 'Priority', same(Object.keys(PRIO))), many('plan', 'Schedule', same(PLANS)),
    many('who', 'Assignee', [...busy.map((p): [string, string] => [p.id, p.name]), ...(tasks.some((t) => !t.who) ? [['', 'Nobody yet'] as [string, string]] : [])]),
    many('role', 'Role', [...new Set(busy.map((p) => p.g))].map((g) => [g, RANK[g].short])),
    one('sector', 'Sector', [['Arafat', 'Arafat'], ['Mina', 'Mina']]), one('cmp', 'Expected vs actual', [['tasks', 'All tasks'], ['who', 'By assignee']]),
  ].filter((g) => g.opts.length);

  /** Only tasks with a time limit can be early or late. */
  const compare = (list: readonly Task[], label: string) => {
    const timed = list.filter((t) => t.due); if (!timed.length) return [];
    const avg = (g: (t: Task) => number) => Math.round(timed.reduce((n, t) => n + g(t), 0) / timed.length), ex = avg((t) => spent(t)!), ac = avg((t) => t.pr), d = ac - ex;
    return [{ label, ex, ac, d: `${d > 0 ? '+' : ''}${d}%`, col: d >= -5 ? '#34D399' : d > -20 ? '#F59E0B' : '#FB7185' }];
  };
  const compared = f.cmp === 'tasks' ? compare(shown, 'All tasks') : f.cmp === 'who' ? busy.flatMap((p) => compare(shown.filter((t) => t.who === p.id), p.name)) : [];
  const cur = tasks.find((t) => t.id === open);

  return (
    <main className="mb">
      <div className="mbt" onKeyDown={(e) => { if (e.key === 'Escape') setMenu(false); }}>
        <label className="mbs"><Icon d={ICON.search} /><input type="search" value={q} placeholder="Search tasks" aria-label="Search tasks" onChange={(e) => setQ(e.target.value)} /></label>
        <div className="mbfw">
          <button type="button" className={`mbtb${menu || count ? ' on' : ''}`} aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon d={ICON.filter} />Filter{count > 0 && <span>{count}</span>}</button>
          <Soft>{menu && <Filters groups={groups} onClose={() => setMenu(false)} />}</Soft>
        </div>
        {count > 0 && <button type="button" className="mbtb" onClick={() => setF(NONE)}>Clear</button>}
        {shown.length !== tasks.length && <span className="mbn">{shown.length} of {tasks.length}</span>}
      </div>
      {compared.length > 0 && (
        <dl className="mbcm">
          {compared.map((k) => <div key={k.label}><dt>{k.label}</dt><dd><b style={{ color: k.col }}>{k.d}</b>{k.ac}% of {k.ex}% expected</dd></div>)}
        </dl>
      )}
      <div className="mbcs">{columns(shown, sorted, (k) => setSorted((x) => ({ ...x, [k]: !x[k] })), setOpen).map((c) => <Column key={c.key} c={c} />)}</div>
      <Over>{cur && <TaskPopup key={cur.id} t={cur} who={person.get(cur.who)?.name} onClose={() => setOpen('')} />}</Over>
    </main>
  );
}
