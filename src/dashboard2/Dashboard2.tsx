/** Dashboard 2: the 3D tent map of the Tents screen, with camp readiness, the tents with an issue and the contractors beside it. */
import { useEffect, useMemo, useState } from 'react';
import '../screens/camp/camp.css';
import './dashboard2.css';
import { Stage } from '../dc/Stage';
import type { ShellProps } from '../dc/types';
import { GpmHeader } from '../shell/GpmHeader';
import { REGIONS, SECTORS, SECTOR_NAMES, SHARED, TENTS_PER_REGION, TENTS_PER_SECTOR, locate, meanReadiness, openIssues, tally } from '../screens/camp/camps';
import { CAMERAS, TentMap, useMapView } from '../screens/camp/TentMap';
import { BAD, Icon, OK, Popup, SECTOR_COLORS, SKY, SharedPopup, TentPopup, WARN, bar, color, readinessColor, words, type Words } from '../screens/camp/tentViews';
import { CompanyLogo } from '../screens/contractor/logos';
import { useIssues } from '../screens/qms/issues';
import { PRIORITY, STATUS } from '../screens/qms/ui';
import { byContractor, faultsOf, logoOf, type ContractorFaults, type Fault } from './faults';

/** The map moves aside for the cards, which are at the end of the line. */
const MAP_SHIFT = -0.12;

/** Same steps as readinessColor. */
const level = (w: Words, p: number) => (p >= 80 ? w.T('On track', 'على المسار') : p >= 60 ? w.T('Watch', 'مراقبة') : w.T('Behind', 'متأخر'));
const limitText = (w: Words, f: Fault) => (f.elapsed > f.limit
  ? w.T(`${w.span(f.elapsed - f.limit)} over the limit`, `تجاوز المهلة بمقدار ${w.span(f.elapsed - f.limit)}`)
  : w.T(`${w.span(f.limit - f.elapsed)} left`, `متبقٍ ${w.span(f.limit - f.elapsed)}`));
const limitColor = (f: Fault) => (f.elapsed > f.limit ? BAD : f.elapsed > f.limit * 0.75 ? WARN : OK);
const used = (f: Fault) => Math.min(100, Math.round((f.elapsed / f.limit) * 100));

function Logo({ of }: { of: ContractorFaults['name'] }) {
  const id = logoOf(of);
  return id ? <CompanyLogo id={id} /> : null;
}

function FaultPopup({ fault, contractor, w, onLocate, onClose }: { fault: Fault; contractor: ContractorFaults; w: Words; onLocate: () => void; onClose: () => void }) {
  const { T, N, X } = w;
  const { issue } = fault;
  const late = contractor.faults.filter((f) => f.elapsed > f.limit).length;
  const facts: [string, string, string?][] = [
    [T('Priority', 'الأولوية'), X(PRIORITY[issue.priority].t), PRIORITY[issue.priority].c],
    [T('Status', 'الحالة'), X(STATUS[issue.status].t), STATUS[issue.status].c],
    [T('Region', 'المنطقة'), X(REGIONS[fault.region].name)],
    [T('Camp', 'المخيم'), N(fault.camp + 1)],
    [T('Discipline', 'التخصص'), X(issue.category)],
    [T('Elapsed / SLA', 'المنقضي / المهلة'), `${w.span(fault.elapsed)} / ${w.span(fault.limit)}`, limitColor(fault)],
  ];
  return (
    <Popup label={X(issue.title)} w={w} small onClose={onClose}>
      <div className="fh"><span className="st" style={color(PRIORITY[issue.priority].c)}><i />{w.tent(fault.tent)}</span><bdi>{issue.id}</bdi></div>
      <h2>{X(issue.title)}</h2>
      <p className="rep">{X(issue.report)}</p>
      <dl className="fcts">{facts.map(([name, v, c]) => <div key={name}><dt>{name}</dt><dd style={c ? color(c) : undefined}>{v}</dd></div>)}</dl>
      <i className="bar" style={bar(limitColor(fault), used(fault))} />
      <section>
        <h3>{T('Responsible contractor', 'المقاول المسؤول')}</h3>
        <div className="firm"><Logo of={contractor.name} /><b>{X(contractor.name)}</b></div>
        <dl className="nums">
          {([[T('Issues', 'المشكلات'), contractor.faults.length], [T('Critical', 'حرجة'), contractor.critical], [T('Over the limit', 'تجاوزت المهلة'), late]] as const).map(([name, v]) => <div key={name}><dt>{name}</dt><dd>{N(v)}</dd></div>)}
        </dl>
        <p className="where">{contractor.faults.map((f) => <span key={f.tent}>{X(REGIONS[f.region].name)}{T(', ', '، ')}{w.camp(f.camp)}{T(', ', '، ')}{w.tent(f.tent)}</span>)}</p>
      </section>
      <div className="act">
        <button type="button" className="lnk" onClick={onClose}>{T('Close', 'إغلاق')}</button>
        <button type="button" className="go" onClick={onLocate}>{T('Show on the map', 'عرض على الخريطة')}</button>
      </div>
    </Popup>
  );
}

export function Dashboard2(shell: ShellProps) {
  const w = words(shell.lang);
  const { T, N, X, pct, rtl } = w;
  const sector = Math.max(0, SECTORS.indexOf(shell.sector));
  const [region, setRegion] = useState(-1);
  const [camp, setCamp] = useState(-1);
  /** Shared tent in view: index into SHARED. */
  const [focus, setFocus] = useState(-1);
  /** Open window: a tent, a kind of shared tent, or the issue of a tent. */
  const [open, setOpen] = useState(-1);
  const [openKind, setOpenKind] = useState(-1);
  const [openFault, setOpenFault] = useState(-1);
  /** The last tent with an issue that the drone filmed: the card keeps it until the next one. */
  const [filmed, setFilmed] = useState(-1);
  const [now, setNow] = useState(Date.now);
  const all = useIssues();
  const issues = useMemo(() => openIssues(all), [all]);
  const faults = useMemo(() => faultsOf(issues, now), [issues, now]);
  const contractors = useMemo(() => byContractor(faults), [faults]);

  useEffect(() => {
    const id = window.setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 60000);
    return () => window.clearInterval(id);
  }, []);

  // The header can change the sector too: a place in the other sector is then no longer selected.
  const reg = region >= 0 && locate(region * TENTS_PER_REGION).sector === sector ? region : -1;
  if (reg !== region) { setRegion(-1); setCamp(-1); }
  const near = focus >= 0 && SHARED[focus].sector === sector ? focus : -1;
  if (near !== focus) setFocus(-1);

  const map = useMapView({ issues, sector, reg, near, camp });
  const { act, camera, flying, shown, spot, tour } = map;
  if (flying && act >= 0 && act !== filmed) setFilmed(act);

  const tent = !flying && act >= 0 ? act : tour.includes(filmed) ? filmed : tour[0] ?? -1;
  const fault = faults.find((f) => f.tent === tent);
  const shownFault = faults.find((f) => f.tent === openFault);
  const firmOf = (f: Fault) => contractors.find((c) => c.faults.includes(f))!;
  /** The region whose camps are listed: the one selected, else that of the tent on the card. */
  const listed = reg >= 0 ? reg : fault?.region ?? sector * 4;

  const goRegion = (r: number, c: number) => { setFocus(-1); shell.onSector(SECTORS[r >> 2]); setRegion(r); setCamp(c); map.settle(); };
  const pickSector = (s: number) => { setFocus(-1); setRegion(-1); setCamp(-1); shell.onSector(SECTORS[s]); map.settle(); };
  const pickRegion = (r: number) => {
    // With one camp or a shared tent in view, the region in use brings its own view back first.
    if (reg === r && near < 0 && camp < 0) pickSector(r >> 2);
    else goRegion(r, -1);
  };
  const pickCamp = (c: number) => {
    const here = faults.find((f) => f.region === listed && f.camp === c);
    // The card shows the issue of the camp, when it has one.
    if (here) { setFilmed(here.tent); map.setTarget(here.tent); }
    goRegion(listed, reg === listed && camp === c ? -1 : c);
  };
  const pickTent = (t: number) => {
    const at = locate(t);
    setFocus(-1);
    setCamp(-1);
    if (reg >= 0 && reg !== at.region) setRegion(-1);
    shell.onSector(SECTORS[at.sector]);
    map.pickTent(t);
  };
  const step = (by: number) => pickTent(tour[(tour.indexOf(tent) + by + tour.length) % tour.length]);

  const count = reg >= 0 ? tally(reg * TENTS_PER_REGION, (reg + 1) * TENTS_PER_REGION, issues) : tally(sector * TENTS_PER_SECTOR, (sector + 1) * TENTS_PER_SECTOR, issues);
  const stats: [string, number, string][] = [
    [T('Ready', 'جاهزة'), count.ready, OK],
    [T('At risk', 'معرّضة للخطر'), count.risk, WARN],
    [T('QMS issues', 'مشكلات الجودة'), count.issue, BAD],
  ];
  const place = locate(Math.max(0, act));
  const title = near >= 0 ? w.place(SHARED[near])
    : spot ? `${X(REGIONS[place.region].name)}${T(', ', '، ')}${w.camp(place.camp)}`
    : reg >= 0 ? `${X(REGIONS[reg].name)}${camp >= 0 ? `${T(', ', '، ')}${w.camp(camp)}` : ''}`
    : X(SECTOR_NAMES[sector]);
  // The public areas carry a pin; with a region selected, its shared tents do.
  const pinned = SHARED.flatMap((t, i) => (t.sector === sector && i !== shown && (reg >= 0 ? t.region === reg && (camp < 0 || t.camp === camp) && t.type < 9 : t.region < 0) ? [i] : []));
  const inner = rtl ? 'rtl' : 'ltr';

  return (
    <Stage className="sc-camp sc-dash2" onNavigate={shell.onNavigate}>
      <div dir={inner} className={`scr ${inner}`}>
        <GpmHeader {...shell} active="dash2" />
        <main>
          <TentMap
            w={w}
            issues={issues}
            view={map}
            shift={MAP_SHIFT}
            pinned={pinned}
            paused={open >= 0 || openKind >= 0 || openFault >= 0}
            // Clear of the cards, the regions, the title and the figures below.
            room={(x, y) => x > 90 && x < 1360 && y > (x < 620 ? 200 : 110) && y < 890}
            onRegion={pickRegion}
            onArea={setFocus}
            onTent={setOpen}
            onKind={setOpenKind}
          />

          <nav className="regs" aria-label={T('Regions', 'المناطق')}>
            {SECTORS.map((s, si) => (
              <div key={s}>
                <button type="button" className="sec" style={color(SECTOR_COLORS[si])} aria-pressed={si === sector && reg < 0} onClick={() => pickSector(si)}>{X(SECTOR_NAMES[si])}</button>
                {REGIONS.map((r, i) => (i >> 2 === si && (
                  <button key={r.name[0]} type="button" aria-pressed={reg === i} onClick={() => pickRegion(i)}>
                    {X(r.name)}<span style={color(readinessColor(meanReadiness(r)))}>{pct(meanReadiness(r))}</span>
                  </button>
                )))}
              </div>
            ))}
          </nav>

          <div className="head" style={color(SECTOR_COLORS[sector])}><p>{T('Camp tents', 'خيام المخيم')}</p><h1>{title}</h1></div>

          <div className="foot">
            <dl>{stats.map(([name, v, c]) => <div key={name}><dt style={color(c)}><i className="dot" />{name}</dt><dd>{N(v)}</dd></div>)}</dl>
            {!map.failed && (
              <div className="tabs" role="group" aria-label={T('Camera', 'الكاميرا')}>
                {CAMERAS.map((m) => <button key={m.id} type="button" aria-pressed={camera === m.id && near < 0} onClick={() => { setFocus(-1); setCamp(-1); map.pickCamera(m.id); }}><Icon d={m.d} />{X(m.name)}</button>)}
              </div>
            )}
          </div>

          <div className="cards">
            <section aria-label={T('Camp readiness', 'جاهزية المخيمات')}>
              <h2 style={color(SKY)}>{T('Camp readiness', 'جاهزية المخيمات')}<span>{X(REGIONS[listed].name)}</span><b>{pct(meanReadiness(REGIONS[listed]))}</b></h2>
              <div className="cmps">
                {REGIONS[listed].camps.map((p, c) => (
                  <button key={`${listed}-${c}`} type="button" aria-pressed={reg === listed && camp === c} style={color(readinessColor(p))} onClick={() => pickCamp(c)}>
                    <span>{w.camp(c)}</span>
                    <strong>{N(p)}<small>{N('%')}</small></strong>
                    <i className="bar" style={bar(readinessColor(p), p)} />
                    <em>{level(w, p)}</em>
                  </button>
                ))}
              </div>
            </section>

            <section aria-label={T('Tent with a QMS issue', 'خيمة بها مشكلة جودة')}>
              <h2 style={color(BAD)}>
                {T('QMS issues', 'مشكلات الجودة')}
                {fault && <span>{N(tour.indexOf(tent) + 1)} / {N(tour.length)}</span>}
                {tour.length > 1 && (
                  <span className="turn">
                    <button type="button" aria-label={T('Previous tent', 'الخيمة السابقة')} onClick={() => step(-1)}><Icon d="M15 5l-7 7 7 7" width={2} /></button>
                    <button type="button" aria-label={T('Next tent', 'الخيمة التالية')} onClick={() => step(1)}><Icon d="M9 5l7 7-7 7" width={2} /></button>
                  </span>
                )}
              </h2>
              {fault ? (
                <button key={tent} type="button" className="iss" aria-haspopup="dialog" onClick={() => setOpenFault(tent)}>
                  <span className="top"><strong>{w.tent(tent)}</strong><span className="st" style={color(PRIORITY[fault.issue.priority].c)}><i />{X(PRIORITY[fault.issue.priority].t)}</span></span>
                  <span className="what">{X(fault.issue.title)}</span>
                  <span className="grid">
                    <span><small>{T('Region', 'المنطقة')}</small>{X(REGIONS[fault.region].name)}{T(', ', '، ')}{w.camp(fault.camp)}</span>
                    <span><small>{T('Affected scope', 'نطاق العمل المتأثر')}</small>{X(fault.issue.category)}</span>
                    <span className="wide"><small>{T('Responsible contractor', 'المقاول المسؤول')}</small>{X(fault.issue.contractor)}</span>
                  </span>
                  <i className="bar" style={bar(limitColor(fault), used(fault))} />
                  <span className="time"><span>{T('Elapsed', 'المنقضي')} <b>{w.span(fault.elapsed)}</b></span><span style={color(limitColor(fault))}>{limitText(w, fault)}</span></span>
                </button>
              ) : <p className="none">{T('No open QMS issue here', 'لا توجد مشكلة جودة مفتوحة هنا')}</p>}
            </section>

            <section className="cons" aria-label={T('Contractor faults', 'أعطال المقاولين')}>
              <h2 style={color(WARN)}>{T('Contractor faults', 'أعطال المقاولين')}<span className="cols"><i>{T('Issues', 'المشكلات')}</i><i>{T('Critical', 'حرجة')}</i></span></h2>
              <ul>
                {contractors.map((c) => (
                  <li key={c.name[0]}>
                    <button type="button" className="row" aria-haspopup="dialog" aria-current={fault?.issue.contractor[0] === c.name[0]} onClick={() => setOpenFault(c.faults[0].tent)}>
                      <Logo of={c.name} />
                      <span className="nm"><b>{X(c.name)}</b><small>{[...new Set(c.faults.map((f) => X(f.issue.category)))].join(T(', ', '، '))}</small></span>
                      <span className="n">{N(c.faults.length)}</span><span className={`n${c.critical ? ' bad' : ' nil'}`}>{N(c.critical)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </main>
        {open >= 0 && <TentPopup tent={open} issues={issues} w={w} onClose={() => setOpen(-1)} />}
        {openKind >= 0 && <SharedPopup type={openKind} w={w} onType={setOpenKind} onClose={() => setOpenKind(-1)} />}
        {shownFault && <FaultPopup fault={shownFault} contractor={firmOf(shownFault)} w={w} onLocate={() => { setOpenFault(-1); pickTent(shownFault.tent); }} onClose={() => setOpenFault(-1)} />}
      </div>
    </Stage>
  );
}

export default Dashboard2;
