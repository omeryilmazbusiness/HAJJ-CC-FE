/** Dashboard 2: the map of the Tents screen, as a radar or in daylight, with the real camps. The cards beside it tell about one camp after the other. */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent } from 'react';
import './dashboard2.css';
import { Stage } from '../dc/Stage';
import type { ShellProps } from '../dc/types';
import { GpmHeader } from '../shell/GpmHeader';
import { Soft, Switch } from '../shell/Soft';
import { FirmLogo } from '../screens/contractor/logos';
import { useIssues } from '../screens/qms/issues';
import { PRIORITY, STATUS } from '../screens/qms/ui';
import { MODES, SiteMapView, useSiteView } from '../screens/site/SiteMapView';
import { useCampFirms } from '../screens/site/contractors';
import { SiteWait } from '../screens/site/SiteWait';
import { useSite } from '../screens/site/live';
import { TentDetail } from '../screens/site/TentDetail';
import { CAMPS, COUNTRIES, SECTORS, SECTOR_NAMES, TENTS, areaOf, countIssues, countryOf, openIssues, planned, words, type Words } from '../screens/site/data';
import { Icon, tint, useDialog } from '../screens/site/ui';
import { ViewSwitch, type TentsView } from '../screens/tents/ViewSwitch';
import { companyNow, useCompany } from '../shell/settings/company';
import { byContractor, faultsOf, type ContractorFaults, type Fault } from './faults';

/** Named in dashboard2.css, because the radar has its own set of colours. */
const SKY = 'var(--sky)', OK = 'var(--ok)', WARN = 'var(--warn)', BAD = 'var(--bad)';
const LOOKS: readonly TentsView[] = ['radar', 'real'];
/** The view in use, kept while the user moves between screens; a new visit starts with the radar. */
let lastLook: TentsView = 'radar';
const ALL = CAMPS.map((_, i) => i);
/** The order in which the cards go through the camps: country by country. */
const ROUND = COUNTRIES.flatMap((k) => k.camps);
/** Milliseconds that the cards stay with one camp; the beam of the radar takes the same time. */
const TURN = 9000;
/** The map moves aside for the cards, which are at the end of the line. */
const MAP_SHIFT = -0.2;
/** Clear of the cards, the countries, the title and the figures below. */
const room = (x: number, y: number) => x > 60 && x < 1370 && y > (x < 620 ? 200 : 110) && y < 880;

const bar = (c: string, value: number) => ({ '--c': c, '--v': `${value}%` }) as CSSProperties;
const span = ({ T, N }: Words, min: number) => N(`${Math.floor(min / 60)}${T('h', 'س')} ${String(min % 60).padStart(2, '0')}${T('m', 'د')}`);
const limitText = (w: Words, f: Fault) => (f.elapsed > f.limit
  ? w.T(`${span(w, f.elapsed - f.limit)} over the limit`, `تجاوز المهلة بمقدار ${span(w, f.elapsed - f.limit)}`)
  : w.T(`${span(w, f.limit - f.elapsed)} left`, `متبقٍ ${span(w, f.limit - f.elapsed)}`));
const limitColor = (f: Fault) => (f.elapsed > f.limit ? BAD : f.elapsed > (f.limit * companyNow().warn) / 100 ? WARN : OK);
const used = (f: Fault) => Math.min(100, Math.round((f.elapsed / f.limit) * 100));

const sum = (camps: readonly number[], of: (camp: number) => number) => camps.reduce((a, c) => a + of(c), 0);
/** Pilgrims without a place in the tents of the sector. */
const shortOf = (camps: readonly number[], sector: number) => sum(camps, (c) => areaOf(c, sector).shortfall);
/** Share of the pilgrims who have a place. Only a full house reads 100%; -1 when nobody has said how many come. */
const placedOf = (camps: readonly number[], sector: number) => {
  const all = sum(camps, (c) => planned(c, sector).pilgrims);
  return all ? Math.floor(((all - shortOf(camps, sector)) / all) * 100) : -1;
};
const placedColor = (p: number) => (p < 0 ? '#64748B' : p < 100 ? WARN : OK);

function FaultPopup({ fault, contractor, w, onLocate, onClose }: { fault: Fault; contractor: ContractorFaults; w: Words; onLocate: () => void; onClose: () => void }) {
  const { T, N, X } = w;
  const box = useDialog(onClose);
  const { issue } = fault;
  const late = contractor.faults.filter((f) => f.elapsed > f.limit).length;
  const facts: [string, string, string?][] = [
    [T('Priority', 'الأولوية'), X(PRIORITY[issue.priority].t), PRIORITY[issue.priority].c],
    [T('Status', 'الحالة'), X(STATUS[issue.status].t), STATUS[issue.status].c],
    [T('Country', 'الدولة'), X(COUNTRIES[countryOf(fault.camp)].name)],
    [T('Camp', 'المخيم'), `${N(CAMPS[fault.camp].code)}${T(', ', '، ')}${X(SECTOR_NAMES[TENTS[fault.tent].sector])}`],
    [T('Discipline', 'التخصص'), X(issue.category)],
    [T('Elapsed / SLA', 'المنقضي / المهلة'), `${span(w, fault.elapsed)} / ${span(w, fault.limit)}`, limitColor(fault)],
  ];
  return (
    <div className="pop" role="dialog" aria-modal="true" aria-label={X(issue.title)} tabIndex={-1} ref={box}>
      <div className="popbg" onClick={onClose} />
      <div className="popc small">
        <div className="fh"><span className="pri" style={tint(PRIORITY[issue.priority].c)}><i />{w.tent(fault.tent)}</span><bdi>{N(issue.no)}</bdi></div>
        <h2>{X(issue.title)}</h2>
        {issue.report && <p className="rep">{X(issue.report)}</p>}
        <dl className="fcts">{facts.map(([name, v, c]) => <div key={name}><dt>{name}</dt><dd style={c ? tint(c) : undefined}>{v}</dd></div>)}</dl>
        <i className="bar" style={bar(limitColor(fault), used(fault))} />
        <section>
          <h3>{contractor.firm ? T('Responsible contractor', 'المقاول المسؤول') : T('Without a contractor', 'بلا مقاول')}</h3>
          {contractor.firm && <div className="firm"><FirmLogo name={contractor.firm.name} /><b>{contractor.firm.name}</b></div>}
          <dl className="nums">
            {([[T('Issues', 'المشكلات'), contractor.faults.length], [T('Critical', 'حرجة'), contractor.critical], [T('Over the limit', 'تجاوزت المهلة'), late]] as const).map(([name, v]) => <div key={name}><dt>{name}</dt><dd>{N(v)}</dd></div>)}
          </dl>
          <p className="where">{[...new Set(contractor.faults.map((f) => f.tent))].slice(0, 12).map((t) => <span key={t}>{w.place(t)}{T(', ', '، ')}{w.tent(t)}</span>)}</p>
        </section>
        <div className="act">
          <button type="button" className="lnk" onClick={onClose}>{T('Close', 'إغلاق')}</button>
          <button type="button" className="go" onClick={onLocate}>{T('Show on the map', 'عرض على الخريطة')}</button>
        </div>
        <button type="button" className="x" aria-label={T('Close', 'إغلاق')} onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" size={22} /></button>
      </div>
    </div>
  );
}

/** Calls `next` when `turn` has been shown for TURN milliseconds. While it does not run, the time left is kept. */
function useTurns(turn: string, running: boolean, next: () => void) {
  const left = useRef({ turn, ms: TURN }), go = useRef(next);
  useEffect(() => { go.current = next; });
  useEffect(() => {
    if (left.current.turn !== turn) left.current = { turn, ms: TURN };
    if (!running) return;
    const mine = left.current, from = performance.now(), id = window.setTimeout(() => go.current(), mine.ms);
    return () => { window.clearTimeout(id); mine.ms = Math.max(0, mine.ms - (performance.now() - from)); };
  }, [turn, running]);
}

export function Dashboard2(shell: ShellProps) {
  const site = useSite(), ar = shell.lang === 'ar', [look, setLook] = useState(lastLook);
  return (
    <Stage className={`sc-site ${look !== 'real' ? 'holo' : 'real'} sc-dash2`} onNavigate={shell.onNavigate}>
      <div dir={ar ? 'rtl' : 'ltr'} className={`scr ${ar ? 'rtl' : ''}`}>
        <GpmHeader {...shell} active="dash2" />
        {site.state === 'ready' ? <Board key={site.version} {...shell} look={look} onLook={(v) => { lastLook = v; setLook(v); }} /> : <main><SiteWait site={site} lang={shell.lang} /></main>}
      </div>
    </Stage>
  );
}

function Board({ look, onLook, ...shell }: ShellProps & { look: TentsView; onLook: (v: TentsView) => void }) {
  const w = useMemo(() => words(shell.lang), [shell.lang]);
  const { T, N, X, n } = w;
  const sector = Math.max(0, SECTORS.indexOf(shell.sector));
  /** Open window: a tent, or an issue. */
  const [open, setOpen] = useState(-1);
  const [openFault, setOpenFault] = useState('');
  const [now, setNow] = useState(Date.now);
  const all = useIssues();
  const issues = useMemo(() => openIssues(all), [all]);
  const { company: { limits } } = useCompany();
  const faults = useMemo(() => faultsOf(issues, now, limits), [issues, now, limits]);
  const contractors = useMemo(() => byContractor(faults), [faults]);
  const holo = look !== 'real';
  const map = useSiteView(issues, sector);
  const { mode, country, camp, contacts, tour, spot } = map;

  useEffect(() => {
    const id = window.setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 60000);
    return () => window.clearInterval(id);
  }, []);
  const [closeTent] = useState(() => () => setOpen(-1));
  const [closeFault] = useState(() => () => setOpenFault(''));

  const shownFault = faults.find((f) => f.issue.id === openFault);
  const firmOf = (f: Fault) => contractors.find((c) => c.faults.includes(f))!;

  /** The camp that the cards have reached, whether the user stopped them, and whether the user is reading them. */
  const [at, setAt] = useState(ROUND[0]);
  const [stopped, setStopped] = useState(false);
  const [reading, setReading] = useState(false);
  /** The filmed tent that the user stepped away from. */
  const [left, setLeft] = useState(-1);
  /** The cards follow the camera to a tent with an issue; else they go through the camps in view. */
  const filmed = spot >= 0 && spot !== left && !(stopped && mode === 'auto') ? spot : -1;
  const round = country >= 0 ? COUNTRIES[country].camps : ROUND;
  const shown = camp >= 0 ? camp : filmed >= 0 ? TENTS[filmed].camp : round.includes(at) ? at : round[0];
  const listed = countryOf(shown);
  const turns = camp < 0 && round.length > 1;
  const running = turns && filmed < 0 && !stopped && !reading && open < 0 && !openFault;
  const step = (by: number) => {
    const list = camp >= 0 ? COUNTRIES[listed].camps : round;
    const next = list[(list.indexOf(shown) + by + list.length) % list.length];
    if (camp >= 0) map.pickCamp(next);
    else { setLeft(spot); setAt(next); }
  };
  const turn = `${sector}-${shown}`;
  useTurns(turn, running, () => step(1));

  const area = areaOf(shown, sector);
  const placed = placedOf([shown], sector);
  const troubled = contacts.filter((t) => TENTS[t].camp === shown);
  const [picked, setPicked] = useState(-1);
  const tent = troubled.includes(filmed) ? filmed : troubled.includes(picked) ? picked : troubled[0] ?? -1;
  const fault = faults.find((f) => f.tent === tent);
  const turnTent = (by: number) => { setLeft(spot); setAt(shown); setPicked(troubled[(troubled.indexOf(tent) + by + troubled.length) % troubled.length]); };
  const { state: known, firms } = useCampFirms(shown, sector, issues);
  const plan = planned(shown, sector);
  const facts: [string, string][] = [
    [T('Pilgrims', 'الحجاج'), plan.pilgrims ? n(plan.pilgrims) : '–'],
    [T('Official places', 'الأماكن الرسمية'), plan.official_places ? n(plan.official_places) : '–'],
    [T('Tents', 'الخيام'), n(area.tents_total)],
    [T('Ground per pilgrim', 'الأرض لكل حاج'), area.m2_per_pilgrim_parcel ? `${n(area.m2_per_pilgrim_parcel, 2)} ${T('m²', 'م²')}` : '–'],
  ];

  const pickTent = (t: number) => {
    shell.onSector(SECTORS[TENTS[t].sector]);
    setLeft(-1);
    map.pickTent(t);
  };

  const inView = camp >= 0 ? [camp] : country >= 0 ? COUNTRIES[country].camps : ALL;
  const short = shortOf(inView, sector);
  const stats: [string, string, string?][] = [
    [T('Tents', 'الخيام'), n(sum(inView, (c) => areaOf(c, sector).tents_total))],
    [T('Pilgrims', 'الحجاج'), n(sum(inView, (c) => planned(c, sector).pilgrims))],
    [T('Without a place', 'بلا مكان'), n(short), short ? 'amber' : ''],
    [T('QMS issues', 'مشكلات الجودة'), n(countIssues(issues, tour)), tour.length ? 'red' : ''],
  ];
  const title = country < 0 ? X(SECTOR_NAMES[sector]) : `${X(COUNTRIES[country].name)}${camp >= 0 ? `${T(', ', '، ')}${N(CAMPS[camp].code)}` : ''}`;

  return (
    <>
        <main>
          <SiteMapView w={w} view={map} issues={issues} look={look} shift={MAP_SHIFT} marked={shown} room={room} paused={open >= 0 || !!openFault} onOpen={setOpen} />

          <ViewSwitch view={look} lang={shell.lang} only={LOOKS} onView={onLook} />
          <nav className="regs" aria-label={T('Countries', 'الدول')}>
            <div>
              {SECTORS.map((s, i) => <button key={s} type="button" className="sec" aria-pressed={i === sector && country < 0} onClick={() => { map.showAll(); shell.onSector(s); }}>{X(SECTOR_NAMES[i])}</button>)}
            </div>
            <div>
              {COUNTRIES.map((k, i) => {
                const p = placedOf(k.camps, sector);
                return <button key={k.key} type="button" aria-pressed={country === i} onClick={() => map.pickCountry(i)}><i style={tint(k.color)} />{X(k.name)}{p >= 0 && p < 100 && <span>{N(`${p}%`)}</span>}</button>;
              })}
            </div>
          </nav>

          <div className="head"><p>{country < 0 ? T(`${CAMPS.length} camps, Hajj 2027`, `${N(CAMPS.length)} مخيمًا، حج ٢٠٢٧`) : X(SECTOR_NAMES[sector])}</p><h1>{title}</h1></div>

          <div className="foot">
            <dl>{stats.map(([name, v, c]) => <div key={name}><dt>{name}</dt><dd className={c}>{v}</dd></div>)}</dl>
            <div className="cams" role="group" aria-label={T('Camera', 'الكاميرا')}>
              {MODES.map((m) => <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => map.pickMode(m.id)}><Icon d={m.d} />{X(m.name)}</button>)}
            </div>
          </div>
          <p className="src" dir="ltr">© OpenStreetMap contributors, Overture Maps. Heights: SRTM</p>

          <div
            className={`cards${running ? '' : ' held'}`}
            style={{ '--turn': `${TURN}ms` } as CSSProperties}
            onPointerEnter={() => setReading(true)}
            onPointerLeave={() => setReading(false)}
            onFocus={(e: FocusEvent<HTMLDivElement>) => { if (e.target.matches(':focus-visible')) setReading(true); }}
            onBlur={(e: FocusEvent<HTMLDivElement>) => { if (!e.currentTarget.contains(e.relatedTarget) && !e.currentTarget.matches(':hover')) setReading(false); }}
          >
            <div className="who">
              <Switch id={turn}><div className="name">
                <h2 style={tint(COUNTRIES[listed].color)}><i />{w.camp(shown)}</h2>
                <p>{X(COUNTRIES[listed].name)}{T(', ', '، ')}{X(SECTOR_NAMES[sector])}</p>
              </div></Switch>
              <div className="turn" role="group" aria-label={T('Camps', 'المخيمات')}>
                <button type="button" aria-label={T('Previous camp', 'المخيم السابق')} onClick={() => step(-1)}><Icon d="M15 5l-7 7 7 7" /></button>
                {turns && <button type="button" aria-label={stopped ? T('Go through the camps', 'تنقّل بين المخيمات') : T('Stop at this camp', 'توقف عند هذا المخيم')} onClick={() => { setAt(shown); setStopped(!stopped); }}><Icon d={stopped ? 'M8 5l11 7-11 7z' : 'M9 5v14M15 5v14'} /></button>}
                <button type="button" aria-label={T('Next camp', 'المخيم التالي')} onClick={() => step(1)}><Icon d="M9 5l7 7-7 7" /></button>
              </div>
              <i key={`t${turn}`} className={`until${turns && filmed < 0 ? '' : ' off'}`} />
            </div>

            <Switch id={turn}><div className="one">
              <section aria-label={T('Pilgrims with a place', 'حجاج لهم مكان')}>
                <h3 style={tint(SKY)}>{T('Pilgrims with a place', 'حجاج لهم مكان')}</h3>
                <div className="full" style={tint(placedColor(placed))}>
                  <strong>{placed < 0 ? '–' : <>{N(placed)}<small>{N('%')}</small></>}</strong>
                  {area.shortfall > 0 && <em>{T(`${n(area.shortfall)} without a place`, `${n(area.shortfall)} بلا مكان`)}</em>}
                  <i className="bar" style={bar(placedColor(placed), Math.max(0, placed))} />
                </div>
                <dl className="facts">{facts.map(([name, v]) => <div key={name}><dt>{name}</dt><dd>{v}</dd></div>)}</dl>
              </section>

              <section aria-label={T('QMS issues', 'مشكلات الجودة')}>
                <h3 style={tint(BAD)}>
                  {T('QMS issues', 'مشكلات الجودة')}
                  {troubled.length > 1 && (
                    <span className="turn">
                      {N(troubled.indexOf(tent) + 1)} / {N(troubled.length)}
                      <button type="button" aria-label={T('Previous tent', 'الخيمة السابقة')} onClick={() => turnTent(-1)}><Icon d="M15 5l-7 7 7 7" /></button>
                      <button type="button" aria-label={T('Next tent', 'الخيمة التالية')} onClick={() => turnTent(1)}><Icon d="M9 5l7 7-7 7" /></button>
                    </span>
                  )}
                </h3>
                {fault ? (
                  <button key={tent} type="button" className="issue" aria-haspopup="dialog" onClick={() => setOpenFault(fault.issue.id)}>
                    <span className="top"><strong>{w.tent(tent)}</strong><span className="pri" style={tint(PRIORITY[fault.issue.priority].c)}><i />{X(PRIORITY[fault.issue.priority].t)}</span></span>
                    <span className="what">{X(fault.issue.title)}{fault.issue.contractor && <small>{fault.issue.contractor.name}</small>}</span>
                    <i className="bar" style={bar(limitColor(fault), used(fault))} />
                    <span className="time"><span>{T('Elapsed', 'المنقضي')} <b>{span(w, fault.elapsed)}</b></span><span style={tint(limitColor(fault))}>{limitText(w, fault)}</span></span>
                  </button>
                ) : <p className="none">{T('No open QMS issue in this camp', 'لا توجد مشكلة جودة مفتوحة في هذا المخيم')}</p>}
              </section>

              <section className="cons" aria-label={T('Contractors of the camp', 'مقاولو المخيم')}>
                <h3 style={tint(WARN)}>{T('Contractors', 'المقاولون')}<span className="cols"><i>{T('Tents', 'الخيام')}</i><i>{T('Issues', 'المشكلات')}</i></span></h3>
                <ul tabIndex={0} aria-label={T('Contractors of the camp', 'مقاولو المخيم')}>
                  {!firms.length && <li className="none" role="status">{known === 'loading' ? T('Loading…', 'جارٍ التحميل…') : known === 'failed' ? T('The contractors could not be loaded.', 'تعذّر تحميل المقاولين.') : T('No contractor works in this camp yet.', 'لا يعمل أي مقاول في هذا المخيم بعد.')}</li>}
                  {firms.map(({ firm, tents, issues: own }) => {
                    const row = <><FirmLogo name={firm.name} /><span className="nm"><b>{firm.name}</b><small>{firm.work}</small></span><span className="n">{N(tents)}</span><span className={`n${own.length ? ' bad' : ' nil'}`}>{N(own.length)}</span></>;
                    return <li key={firm.id}>{own.length ? <button type="button" className="crow" aria-haspopup="dialog" onClick={() => setOpenFault(own[0].id)}>{row}</button> : <div className="crow">{row}</div>}</li>;
                  })}
                </ul>
              </section>
            </div>
            </Switch>
            {holo && <div className="scan" aria-hidden="true"><i key={turn} /></div>}
          </div>
        </main>
        <Soft>{open >= 0 && <TentDetail key={open} tent={open} holo={holo} issues={issues} w={w} onClose={closeTent} />}</Soft>
        <Soft>{shownFault && <FaultPopup fault={shownFault} contractor={firmOf(shownFault)} w={w} onLocate={() => { setOpenFault(''); pickTent(shownFault.tent); }} onClose={closeFault} />}</Soft>
    </>
  );
}

export default Dashboard2;
