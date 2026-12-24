/** Dashboard 2: the map of the Tents screen, as a radar or in daylight, with the real camps, the places in their tents, the tents with an issue and the contractors beside it. */
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import './dashboard2.css';
import { Stage } from '../dc/Stage';
import type { ShellProps } from '../dc/types';
import { GpmHeader } from '../shell/GpmHeader';
import { Soft } from '../shell/Soft';
import { CompanyLogo } from '../screens/contractor/logos';
import { useIssues } from '../screens/qms/issues';
import { PRIORITY, STATUS } from '../screens/qms/ui';
import { MODES, SiteMapView, useSiteView } from '../screens/site/SiteMapView';
import { TentDetail } from '../screens/site/TentDetail';
import { CAMPS, COUNTRIES, SECTORS, SECTOR_NAMES, TENTS, areaOf, countryOf, openIssues, words, type Words } from '../screens/site/data';
import { Icon, tint, useDialog } from '../screens/site/ui';
import { ViewSwitch, type TentsView } from '../screens/tents/ViewSwitch';
import { byContractor, faultsOf, logoOf, type ContractorFaults, type Fault } from './faults';

/** Named in dashboard2.css, because the radar has its own set of colours. */
const SKY = 'var(--sky)', OK = 'var(--ok)', WARN = 'var(--warn)', BAD = 'var(--bad)';
const LOOKS: readonly TentsView[] = ['radar', 'real'];
/** The view in use, kept while the user moves between screens; a new visit starts with the radar. */
let lastLook: TentsView = 'radar';
const ALL = CAMPS.map((_, i) => i);
/** The map moves aside for the cards, which are at the end of the line. */
const MAP_SHIFT = -0.2;
/** Clear of the cards, the countries, the title and the figures below. */
const room = (x: number, y: number) => x > 60 && x < 1370 && y > (x < 620 ? 200 : 110) && y < 880;

const bar = (c: string, value: number) => ({ '--c': c, '--v': `${value}%` }) as CSSProperties;
const span = ({ T, N }: Words, min: number) => N(`${Math.floor(min / 60)}${T('h', 'س')} ${String(min % 60).padStart(2, '0')}${T('m', 'د')}`);
const limitText = (w: Words, f: Fault) => (f.elapsed > f.limit
  ? w.T(`${span(w, f.elapsed - f.limit)} over the limit`, `تجاوز المهلة بمقدار ${span(w, f.elapsed - f.limit)}`)
  : w.T(`${span(w, f.limit - f.elapsed)} left`, `متبقٍ ${span(w, f.limit - f.elapsed)}`));
const limitColor = (f: Fault) => (f.elapsed > f.limit ? BAD : f.elapsed > f.limit * 0.75 ? WARN : OK);
const used = (f: Fault) => Math.min(100, Math.round((f.elapsed / f.limit) * 100));

const sum = (camps: readonly number[], of: (camp: number) => number) => camps.reduce((a, c) => a + of(c), 0);
/** Pilgrims without a place in the tents of the sector. */
const shortOf = (camps: readonly number[], sector: number) => sum(camps, (c) => areaOf(c, sector).shortfall);
/** Share of the pilgrims who have a place. Only a full house reads 100%. */
const placedOf = (camps: readonly number[], sector: number) => {
  const all = sum(camps, (c) => CAMPS[c].pilgrims);
  return Math.floor(((all - shortOf(camps, sector)) / all) * 100);
};
const placedColor = (p: number) => (p < 100 ? WARN : OK);

function Logo({ of }: { of: ContractorFaults['name'] }) {
  const id = logoOf(of);
  return id ? <CompanyLogo id={id} /> : null;
}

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
        <div className="fh"><span className="pri" style={tint(PRIORITY[issue.priority].c)}><i />{w.tent(fault.tent)}</span><bdi>{N(issue.id)}</bdi></div>
        <h2>{X(issue.title)}</h2>
        <p className="rep">{X(issue.report)}</p>
        <dl className="fcts">{facts.map(([name, v, c]) => <div key={name}><dt>{name}</dt><dd style={c ? tint(c) : undefined}>{v}</dd></div>)}</dl>
        <i className="bar" style={bar(limitColor(fault), used(fault))} />
        <section>
          <h3>{T('Responsible contractor', 'المقاول المسؤول')}</h3>
          <div className="firm"><Logo of={contractor.name} /><b>{X(contractor.name)}</b></div>
          <dl className="nums">
            {([[T('Issues', 'المشكلات'), contractor.faults.length], [T('Critical', 'حرجة'), contractor.critical], [T('Over the limit', 'تجاوزت المهلة'), late]] as const).map(([name, v]) => <div key={name}><dt>{name}</dt><dd>{N(v)}</dd></div>)}
          </dl>
          <p className="where">{contractor.faults.map((f) => <span key={f.tent}>{w.place(f.tent)}{T(', ', '، ')}{w.tent(f.tent)}</span>)}</p>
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

export function Dashboard2(shell: ShellProps) {
  const w = useMemo(() => words(shell.lang), [shell.lang]);
  const { T, N, X, n, ar } = w;
  const sector = Math.max(0, SECTORS.indexOf(shell.sector));
  /** Open window: a tent, or the issue of a tent. */
  const [open, setOpen] = useState(-1);
  const [openFault, setOpenFault] = useState(-1);
  /** The tent with an issue on the card: the last one that the drone filmed or the user picked. */
  const [held, setHeld] = useState(-1);
  const [now, setNow] = useState(Date.now);
  const all = useIssues();
  const issues = useMemo(() => openIssues(all), [all]);
  const faults = useMemo(() => faultsOf(issues, now), [issues, now]);
  const contractors = useMemo(() => byContractor(faults), [faults]);
  const [look, setLook] = useState(lastLook);
  const holo = look !== 'real';
  const map = useSiteView(issues, sector);
  const { mode, country, camp, tour, spot } = map;

  useEffect(() => {
    const id = window.setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 60000);
    return () => window.clearInterval(id);
  }, []);
  const [closeTent] = useState(() => () => setOpen(-1));
  const [closeFault] = useState(() => () => setOpenFault(-1));

  if (spot >= 0 && spot !== held) setHeld(spot);
  const tent = tour.includes(held) ? held : tour[0] ?? -1;
  const fault = faults.find((f) => f.tent === tent);
  const shownFault = faults.find((f) => f.tent === openFault);
  const firmOf = (f: Fault) => contractors.find((c) => c.faults.includes(f))!;
  /** The country whose camps are listed: the one selected, else that of the tent on the card. */
  const listed = country >= 0 ? country : fault ? countryOf(fault.camp) : 0;
  const { camps } = COUNTRIES[listed];

  const pickTent = (t: number) => {
    shell.onSector(SECTORS[TENTS[t].sector]);
    map.pickTent(t);
    setHeld(t);
  };
  const step = (by: number) => pickTent(tour[(tour.indexOf(tent) + by + tour.length) % tour.length]);

  const inView = camp >= 0 ? [camp] : country >= 0 ? COUNTRIES[country].camps : ALL;
  const short = shortOf(inView, sector);
  const stats: [string, string, string?][] = [
    [T('Tents', 'الخيام'), n(sum(inView, (c) => areaOf(c, sector).tents_total))],
    [T('Pilgrims', 'الحجاج'), n(sum(inView, (c) => CAMPS[c].pilgrims))],
    [T('Without a place', 'بلا مكان'), n(short), short ? 'amber' : ''],
    [T('QMS issues', 'مشكلات الجودة'), n(tour.length), tour.length ? 'red' : ''],
  ];
  const title = country < 0 ? X(SECTOR_NAMES[sector]) : `${X(COUNTRIES[country].name)}${camp >= 0 ? `${T(', ', '، ')}${N(CAMPS[camp].code)}` : ''}`;
  const dir = ar ? 'rtl' : 'ltr';

  return (
    <Stage className={`sc-site ${holo ? 'holo' : 'real'} sc-dash2`} onNavigate={shell.onNavigate}>
      <div dir={dir} className={`scr ${ar ? 'rtl' : ''}`}>
        <GpmHeader {...shell} active="dash2" />
        <main>
          <SiteMapView w={w} view={map} issues={issues} look={look} shift={MAP_SHIFT} room={room} paused={open >= 0 || openFault >= 0} onOpen={setOpen} />

          <ViewSwitch view={look} lang={shell.lang} only={LOOKS} onView={(v) => { lastLook = v; setLook(v); }} />
          <nav className="regs" aria-label={T('Countries', 'الدول')}>
            <div>
              {SECTORS.map((s, i) => <button key={s} type="button" className="sec" aria-pressed={i === sector && country < 0} onClick={() => { map.showAll(); shell.onSector(s); }}>{X(SECTOR_NAMES[i])}</button>)}
            </div>
            <div>
              {COUNTRIES.map((k, i) => {
                const p = placedOf(k.camps, sector);
                return <button key={k.key} type="button" aria-pressed={country === i} onClick={() => map.pickCountry(i)}><i style={tint(k.color)} />{X(k.name)}{p < 100 && <span>{N(`${p}%`)}</span>}</button>;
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

          <div className="cards">
            <section aria-label={T('Pilgrims with a place', 'حجاج لهم مكان')}>
              <h2 style={tint(SKY)}>{T('Pilgrims with a place', 'حجاج لهم مكان')}<span>{X(COUNTRIES[listed].name)}</span><b>{N(`${placedOf(camps, sector)}%`)}</b></h2>
              <div className="cmps">
                {camps.map((c) => {
                  const p = placedOf([c], sector);
                  const missing = shortOf([c], sector);
                  return (
                    <button key={`${sector}-${c}`} type="button" aria-pressed={camp === c} style={tint(placedColor(p))} onClick={() => map.pickCamp(c)}>
                      <span>{N(CAMPS[c].code)}</span>
                      <strong>{N(p)}<small>{N('%')}</small></strong>
                      <i className="bar" style={bar(placedColor(p), p)} />
                      {missing > 0 && <em>{T(`${n(missing)} short`, `ينقص ${n(missing)}`)}</em>}
                    </button>
                  );
                })}
              </div>
            </section>

            <section aria-label={T('Tent with a QMS issue', 'خيمة بها مشكلة جودة')}>
              <h2 style={tint(BAD)}>
                {T('QMS issues', 'مشكلات الجودة')}
                {fault && <span>{N(tour.indexOf(tent) + 1)} / {N(tour.length)}</span>}
                {tour.length > 1 && (
                  <span className="turn">
                    <button type="button" aria-label={T('Previous tent', 'الخيمة السابقة')} onClick={() => step(-1)}><Icon d="M15 5l-7 7 7 7" /></button>
                    <button type="button" aria-label={T('Next tent', 'الخيمة التالية')} onClick={() => step(1)}><Icon d="M9 5l7 7-7 7" /></button>
                  </span>
                )}
              </h2>
              {fault ? (
                <button key={tent} type="button" className="issue" aria-haspopup="dialog" onClick={() => setOpenFault(tent)}>
                  <span className="top"><strong>{w.tent(tent)}</strong><span className="pri" style={tint(PRIORITY[fault.issue.priority].c)}><i />{X(PRIORITY[fault.issue.priority].t)}</span></span>
                  <span className="what">{X(fault.issue.title)}</span>
                  <span className="grid">
                    <span><small>{T('Camp', 'المخيم')}</small>{w.place(tent)}</span>
                    <span><small>{T('Responsible contractor', 'المقاول المسؤول')}</small>{X(fault.issue.contractor)}</span>
                  </span>
                  <i className="bar" style={bar(limitColor(fault), used(fault))} />
                  <span className="time"><span>{T('Elapsed', 'المنقضي')} <b>{span(w, fault.elapsed)}</b></span><span style={tint(limitColor(fault))}>{limitText(w, fault)}</span></span>
                </button>
              ) : <p className="none">{T('No open QMS issue here', 'لا توجد مشكلة جودة مفتوحة هنا')}</p>}
            </section>

            <section className="cons" aria-label={T('Contractor faults', 'أعطال المقاولين')}>
              <h2 style={tint(WARN)}>{T('Contractor faults', 'أعطال المقاولين')}<span className="cols"><i>{T('Issues', 'المشكلات')}</i><i>{T('Critical', 'حرجة')}</i></span></h2>
              <ul>
                {contractors.map((c) => (
                  <li key={c.name[0]}>
                    <button type="button" className="crow" aria-haspopup="dialog" aria-current={fault?.issue.contractor[0] === c.name[0]} onClick={() => setOpenFault(c.faults[0].tent)}>
                      <Logo of={c.name} />
                      <span className="nm"><b>{X(c.name)}</b><small>{[...new Set(c.faults.map((f) => X(f.issue.category)))].join(T(', ', '، '))}</small></span>
                      <span className="n">{N(c.faults.length)}</span><span className={`n${c.critical ? ' bad' : ' nil'}`}>{N(c.critical)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
            {holo && <div className="scan" aria-hidden="true"><i /></div>}
          </div>
        </main>
        <Soft>{open >= 0 && <TentDetail key={open} tent={open} holo={holo} issues={issues} w={w} onClose={closeTent} />}</Soft>
        <Soft>{shownFault && <FaultPopup fault={shownFault} contractor={firmOf(shownFault)} w={w} onLocate={() => { setOpenFault(-1); pickTent(shownFault.tent); }} onClose={closeFault} />}</Soft>
      </div>
    </Stage>
  );
}

export default Dashboard2;
