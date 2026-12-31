import { Soft, Switch } from '../../shell/Soft';
import { useEffect, useMemo, useState } from 'react';
import './qms.css';
import { Stage } from '../../dc/Stage';
import type { ShellProps } from '../../dc/types';
import { GpmHeader } from '../../shell/GpmHeader';
import { IssueDetail } from './IssueDetail';
import { ReadyIssues } from './ReadyIssues';
import { Suspicious, useWaiting } from './Suspicious';
import { RadarLoader } from '../../components/RadarLoader';
import { lastOf, refresh, roundOf, useBoard, type Action, type Issue, type Text } from './issues';
import { ACTION, Cover, Dot, ICON, Icon, LocaleScope, PRIORITY, STATUS, ZONE, makeLocale, tint, useL } from './ui';

type View = 'board' | 'log' | 'ready' | 'suspicious';
type FilterKey = 'zone' | 'country' | 'priority';
type Filters = Partial<Record<FilterKey, string>>;

const RANK = { critical: 0, high: 1, medium: 2 };
type Group = { key: FilterKey; t: Text; opts: [string, Text][] };
/** The countries are those that have an issue. */
const groupsOf = (issues: readonly Issue[]): Group[] => [
  { key: 'zone', t: ['Sector', 'القطاع'], opts: Object.entries(ZONE) },
  { key: 'country', t: ['Country', 'الدولة'], opts: [...new Map(issues.map((x) => [x.country[0], x.country]))].sort((a, b) => a[0].localeCompare(b[0])) },
  { key: 'priority', t: ['Priority', 'الأولوية'], opts: Object.entries(PRIORITY).map(([k, p]) => [k, p.t]) },
];
const valueOf = (x: Issue, key: FilterKey) => (key === 'country' ? x.country[0] : x[key]);
const LOG_ACTIONS: Action[] = ['submitted', 'returned', 'approved', 'blocked'];

/** Time the issue entered the state that it waits in. */
const pendingSince = (x: Issue) => lastOf(x, x.status === 'blocked' ? 'blocked' : 'submitted')?.at ?? 0;

function Crit({ issue }: { issue: Issue }) {
  const { T } = useL();
  if (issue.priority !== 'critical') return null;
  const label = T(['Critical priority', 'أولوية حرجة']);
  return <span className="qcr" role="img" aria-label={label} title={label}><Icon d={ICON.alert} size={16} /></span>;
}

function ApprovalCard({ issue, onOpen }: { issue: Issue; onOpen: (id: string) => void }) {
  const { T, N, place, since } = useL();
  const round = roundOf(issue);
  return (
    <button type="button" className="qca" onClick={() => onOpen(issue.id)}>
      <span className="qim">
        <Cover issue={issue} size={72} />
        {[...issue.after, ...issue.before].some((x) => x.video) && <i><Icon d={ICON.play} size={14} fill /></i>}
      </span>
      <b>{T(issue.title)}<Crit issue={issue} /></b>
      <span className="qmt">
        <span>{place(issue)}</span>
        {round > 1 && <span className="qrd">{T(['Submission', 'الإرسال'])} #{N(round)}</span>}
        <time title={T(['Waiting', 'مدة الانتظار'])}>{since(pendingSince(issue))}</time>
      </span>
    </button>
  );
}

function BlockedRow({ issue, onOpen }: { issue: Issue; onOpen: (id: string) => void }) {
  const { T, place, since } = useL();
  const why = lastOf(issue, 'blocked')?.note;
  return (
    <button type="button" className="qrw" onClick={() => onOpen(issue.id)}>
      <Cover issue={issue} size={34} />
      <span>
        <b>{T(issue.title)}<Crit issue={issue} /></b>
        {why && <em>{T(why)}</em>}
        <small>{place(issue)}</small>
      </span>
      <time title={T(['Blocked for', 'مدة التعثر'])}>{since(pendingSince(issue))}</time>
      <Icon d={ICON.chevron} size={16} />
    </button>
  );
}

function Log({ issues, onOpen }: { issues: readonly Issue[]; onOpen: (id: string) => void }) {
  const { T, N, when } = useL();
  const [only, setOnly] = useState<Action | null>(null);
  const all = useMemo(() => issues.flatMap((issue) => issue.log.map((e) => ({ issue, e }))).sort((a, b) => b.e.at - a.e.at), [issues]);
  const rows = only ? all.filter((r) => r.e.action === only) : all;
  return (
    <section className="qlg" aria-label={T(['Log', 'السجل'])}>
      <div className="qlf" role="group" aria-label={T(['Filter the log', 'تصفية السجل'])}>
        <button type="button" aria-pressed={!only} onClick={() => setOnly(null)}>{T(['All', 'الكل'])}<span>{N(all.length)}</span></button>
        {LOG_ACTIONS.map((a) => <button key={a} type="button" aria-pressed={only === a} onClick={() => setOnly(a)}>{T(ACTION[a].t)}<span>{N(all.filter((r) => r.e.action === a).length)}</span></button>)}
      </div>
      <ul>
        {rows.map(({ issue, e }) => (
          <li key={issue.id + e.id}>
            <button type="button" onClick={() => onOpen(issue.id)} style={tint(ACTION[e.action].c)}>
              <time>{when(e.at)}</time>
              <span><Dot of={ACTION[e.action]} />{!!e.round && <small>#{N(e.round)}</small>}</span>
              <span className="qlt"><b>{T(issue.title)}</b><small>{N(issue.no)}</small></span>
              <span className="qln">{e.note && <bdi>{T(e.note)}</bdi>}</span>
              <span className="qlb">{T(e.by)}</span>
              <Icon d={ICON.chevron} size={16} />
            </button>
          </li>
        ))}
      </ul>
      {!rows.length && <p className="qem">{T(['No entries', 'لا توجد سجلات'])}</p>}
    </section>
  );
}

function FilterMenu({ groups, value, onChange, onClose }: { groups: readonly Group[]; value: Filters; onChange: (f: Filters) => void; onClose: () => void }) {
  const { T } = useL();
  return (
    <>
      <div className="qfb" onClick={onClose} />
      <div className="qfm" role="dialog" aria-label={T(['Filter issues', 'تصفية المشكلات'])}>
        {groups.map((g) => g.opts.length > 0 && (
          <div key={g.key} role="group" aria-label={T(g.t)}>
            <span>{T(g.t)}</span>
            {g.opts.map(([k, t]) => <button key={k} type="button" aria-pressed={value[g.key] === k} onClick={() => onChange({ ...value, [g.key]: value[g.key] === k ? undefined : k })}>{T(t)}</button>)}
          </div>
        ))}
      </div>
    </>
  );
}

function Board() {
  const { T, N, place } = useL();
  const { state, issues } = useBoard(), groups = useMemo(() => groupsOf(issues), [issues]);
  const [view, setView] = useState<View>('board'), [waiting, readWaiting] = useWaiting();
  const [openId, setOpenId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState<Filters>({});
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState<{ no: string; action: 'approved' | 'returned' } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const needle = q.trim().toLowerCase();
  const matches = (x: Issue) => groups.every(({ key }) => !filters[key] || valueOf(x, key) === filters[key])
    && (!needle || [x.no, ...x.title, x.contractor?.name ?? '', ...x.category, ...ZONE[x.zone] ?? [], ...x.country, `camp ${x.camp} tent ${x.tent}`, place(x)].join(' ').toLowerCase().includes(needle));
  const found = issues.filter(matches);
  // The GPM works on these two groups only. Decided issues stay reachable through the log.
  const queue = (status: 'awaiting' | 'blocked') => found.filter((x) => x.status === status && (status === 'awaiting' || x.heldBy === 'gpm')).sort((a, b) => RANK[a.priority] - RANK[b.priority] || pendingSince(a) - pendingSince(b));
  const awaiting = queue('awaiting');
  const stuck = queue('blocked');
  const active = Object.values(filters).filter(Boolean).length;

  const open = issues.find((x) => x.id === openId);
  if (open) {
    return (
      <Switch id={open.id}><IssueDetail
        key={open.id} issue={open}
        siblings={view === 'log' ? [] : open.status === 'blocked' ? stuck : awaiting}
        backLabel={view === 'log' ? T(['Log', 'السجل']) : T(['QMS Issue Board', 'لوحة مشكلات الجودة'])}
        onOpen={setOpenId} onBack={() => setOpenId(null)}
        onDecided={(action) => { setToast({ no: open.no, action }); setOpenId(null); }}
      /></Switch>
    );
  }

  const views: [View, string][] = [['board', T(['Board', 'اللوحة'])], ['log', T(['Log', 'السجل'])], ['ready', T(['Ready issues', 'المشكلات الجاهزة'])]];
  // Only when there is something to decide about.
  if (waiting.issues.length || view === 'suspicious') views.push(['suspicious', `${T(['Suspicious', 'مشبوهة'])} ${N(waiting.issues.length)}${waiting.more ? '+' : ''}`]);
  return (
    <Switch id="board"><main className="qb">
      <div className="qtl">
        <h1>{T(['QMS Issue Board', 'لوحة مشكلات الجودة'])}</h1>
        <div className="qtb" role="group">{views.map(([k, label]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>{label}</button>)}</div>
        <div className="qts" role="status">{toast && <><Dot of={{ ...STATUS[toast.action], t: [`${toast.no} ${STATUS[toast.action].t[0].toLowerCase()}`, `${STATUS[toast.action].t[1]} · ${toast.no}`] }} /><span>{T(['Added to the log', 'أُضيف إلى السجل'])}</span></>}</div>
        {(view === 'board' || view === 'log') && <>
        <label className="qse"><Icon d={ICON.search} /><input type="search" value={q} placeholder={T(['Search issues', 'بحث في المشكلات'])} aria-label={T(['Search issues', 'بحث في المشكلات'])} onChange={(e) => setQ(e.target.value)} /></label>
        <div className="qfw" onKeyDown={(e) => { if (e.key === 'Escape') setMenu(false); }}>
          <button type="button" className={`qft${menu || active ? ' on' : ''}`} aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon d={ICON.filter} />{T(['Filter', 'تصفية'])}{active > 0 && <span>{N(active)}</span>}</button>
          <Soft>{menu && <FilterMenu groups={groups} value={filters} onChange={setFilters} onClose={() => setMenu(false)} />}</Soft>
        </div>
        </>}
      </div>
      {view === 'ready' ? <ReadyIssues /> : view === 'suspicious' ? <Suspicious waiting={waiting} onDone={async () => { await readWaiting(); void refresh(); }} /> : state !== 'ready' ? (
        <div className="qwt">{state === 'loading' ? <RadarLoader /> : <><p role="alert">{T(['The issues could not be loaded', 'تعذر تحميل المشكلات'])}</p><button type="button" onClick={() => void refresh()}>{T(['Try again', 'حاول مرة أخرى'])}</button></>}</div>
      ) : view === 'log' ? <Log issues={found} onOpen={setOpenId} /> : (
        <div className="qcs">
          <section aria-label={T(STATUS.awaiting.t)} style={tint(STATUS.awaiting.c)}>
            <h2>{T(STATUS.awaiting.t)}<span>{N(awaiting.length)}</span></h2>
            <div className="qgr">{awaiting.map((x) => <ApprovalCard key={x.id} issue={x} onOpen={setOpenId} />)}</div>
            {!awaiting.length && <p className="qem">{T(['Nothing is waiting for your review', 'لا يوجد ما ينتظر مراجعتك'])}</p>}
          </section>
          <section aria-label={T(STATUS.blocked.t)} style={tint(STATUS.blocked.c)}>
            <h2>{T(STATUS.blocked.t)}<span>{N(stuck.length)}</span></h2>
            <div className="qls">{stuck.map((x) => <BlockedRow key={x.id} issue={x} onOpen={setOpenId} />)}</div>
            {!stuck.length && <p className="qem">{T(['No blocked issues', 'لا توجد مشكلات متعثرة'])}</p>}
          </section>
        </div>
      )}
    </main></Switch>
  );
}

export function QmsIssueBoard(shell: ShellProps) {
  const ar = shell.lang === 'ar';
  const locale = useMemo(() => makeLocale(ar), [ar]);
  return (
    <Stage className="sc-qms" onNavigate={shell.onNavigate}>
      <div dir={ar ? 'rtl' : 'ltr'} className={ar ? 'qr rtl' : 'qr'}>
        <GpmHeader {...shell} active="qms" />
        <LocaleScope value={locale}><Board /></LocaleScope>
      </div>
    </Stage>
  );
}

export default QmsIssueBoard;
