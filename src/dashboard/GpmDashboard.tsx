/** Dashboard 1: how the work, the issues and the contractors of a sector stand. The cards turn over one at a time. */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import './dashboard.css';
import type { ShellProps } from '../dc/types';
import { Stage } from '../dc/Stage';
import { useFirms } from '../screens/contractor/firms';
import { FirmLogo } from '../screens/contractor/logos';
import { useBoard } from '../screens/qms/issues';
import { FILES, GpmHeader } from '../shell/GpmHeader';
import { HAJJ } from '../shell/hajj';
import { GpmIcon } from '../shell/icons';
import { Soft } from '../shell/Soft';
import { useCompany } from '../shell/settings/company';
import { still } from '../shell/settings/store';
import { useBase } from './data';
import { Satisfaction } from './Satisfaction';
import { buildView, type Ctl, type DashState, type View } from './viewModel';

// The camp data is large: the page is up before the map.
const CampMap = lazy(() => import('./CampMap'));
const MY_MAPS = 'https://www.google.com/maps/d/u/0/edit?mid=1c1EqwMaawGCm5fhT33grVrGuDHo7leA&usp=sharing';
const RESET = { rfocus: 0, rhold: 0, chartI: -1, sp: 0, isx: 0, cpx: 0, rgx: 0 };
const INITIAL: DashState = { lang: 'en', sector: 'Arafat', rhover: false, spTick: 0, isTick: 0, cpTick: 0, rgTick: 0, ...RESET };
const css = (o: Record<string, string | number>) => o as CSSProperties;

function Head({ title, count, pager, col, go, children }: { title: string; count?: string; pager?: View['isPager']; col: string; go?: () => void; children?: ReactNode }) {
  return (
    <div className="hd" style={css({ '--c': col })}>
      <h2>{go ? <button type="button" onClick={go}>{title}<GpmIcon name="chevron" size={16} className="mir" /></button> : title}</h2>
      {children}
      {pager && pager.length > 0 && <span className="pg"><small>{count}</small>{pager.map((p, i) => <button key={i} type="button" aria-label={p.label} aria-current={p.cur} onClick={(e) => { e.stopPropagation(); p.on(); }} />)}</span>}
    </div>
  );
}
const Ring = ({ size, r, w = 3 }: { size: number; r: { col: string; off: string; pct: string }; w?: number }) => (
  <span className="ring" style={css({ width: size, height: size, '--c': r.col })}>
    <svg className="mir" width={size} height={size} viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="60" strokeWidth={w} />{+r.off < 376.99 && <circle className="arc" cx="70" cy="70" r="60" strokeWidth={w} strokeDasharray="376.99" strokeDashoffset={r.off} transform="rotate(-90 70 70)" />}</svg>
    <b>{r.pct}</b>
  </span>
);
const Bar = ({ w, col }: { w: number; col: string }) => <i className="br" aria-hidden="true"><i style={{ width: `${w}%`, background: col }} /></i>;
/** In place of a card that has nothing to show. */
const Note = ({ children }: { children: string }) => <p className="nt fld" style={css({ '--i': 0 })} role="status">{children}</p>;

/** One issue: what, where, who and how much of its time is gone. */
function Fault({ f, big, t }: { f: NonNullable<View['isc']>; big: string; t: View['t'] }) {
  return (
    <>
      <div className="fld top" style={css({ '--i': 0 })}>
        <span className="st" style={{ color: f.col }}><GpmIcon name="issue" size={20} />{f.sev}</span>
        {f.over && <span className="st late"><i />{t.overdue}</span>}
        <span className="st end">{f.status}</span>
      </div>
      <div className="fld" style={css({ '--i': 1 })}><b className="xl">{big}</b><p>{f.title}</p></div>
      <dl className="fld tri" style={css({ '--i': 2 })}>
        <div><dt>{t.colRegion}</dt><dd>{f.region}</dd></div><div><dt>{t.colCamp}</dt><dd>{f.camp}</dd></div><div><dt>{t.colTent}</dt><dd style={{ color: f.col }}>{f.tent}</dd></div>
      </dl>
      <dl className="fld duo" style={css({ '--i': 3 })}>
        <div><GpmIcon name={f.icon} size={34} color={f.col} /><span><dt>{t.colScope}</dt><dd>{f.scope}</dd></span></div>
        <div>{f.firm ? <FirmLogo name={f.firm} /> : <GpmIcon name="contractor" size={34} color="#64748B" />}<span><dt>{t.colContractor}</dt><dd>{f.firmText}</dd></span></div>
      </dl>
      <div className="fld ft" style={css({ '--i': 4 })}><Bar w={f.w} col={f.col} /><span>{t.elapsed} <b>{f.elapsed}</b></span><span style={{ color: f.over ? f.col : undefined }}>{f.sla}</span></div>
    </>
  );
}
/** The line runs in a circle, so few entries are repeated until they fill it. */
function Ticker({ label, col, items, runs }: { label: string; col: string; items: readonly string[]; runs: boolean }) {
  const half = runs ? Array.from({ length: Math.max(1, Math.ceil(8 / items.length)) }, () => items).flat() : items;
  return <div className={`tk${runs ? '' : ' calm'}`}><span style={{ color: col }}><i />{label}</span><div><p>{(runs ? [...half, ...half] : half).map((e, i) => <span key={i} aria-hidden={i >= items.length}>{e}</span>)}</p></div></div>;
}

export function GpmDashboard(shell: ShellProps & { mapStart?: number; still?: boolean }) {
  const { lang, onNavigate } = shell;
  const [state, setState] = useState<DashState>(() => ({ ...INITIAL, sector: shell.sector }));
  const stateRef = useRef<DashState>(state), ctlRef = useRef<Ctl | null>(null);
  const [said, setSaid] = useState(false);
  const [pick, setPick] = useState<{ country: number; n: number }>();
  const patch = useCallback((p: Partial<DashState>) => { stateRef.current = { ...stateRef.current, ...p }; setState(stateRef.current); }, []);

  if (!ctlRef.current) {
    const now = Date.now();
    ctlRef.current = { rm: !!shell.still || still(), nReg: 0, nSp: now + 7600, nIs: now + 6400, nCp: now + 8800, nRg: now + 5200, cpHover: false, rgHover: false, isHover: false, spHover: false, state: () => stateRef.current, patch };
  }
  const ctl = ctlRef.current;

  // The sector is picked in the header; every card starts again from its first entry.
  if (state.sector !== shell.sector) {
    const s = stateRef.current;
    stateRef.current = { ...s, ...RESET, sector: shell.sector, spTick: s.spTick + 1, isTick: s.isTick + 1, cpTick: s.cpTick + 1, rgTick: s.rgTick + 1 };
    setState(stateRef.current);
  }

  // One 500 ms heartbeat turns the cards over, one at a time; it rests while the tab is hidden or the pointer is on a card.
  useEffect(() => {
    if (ctl.rm) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const n = Date.now(), s = stateRef.current;
      if (n >= ctl.nRg) { ctl.nRg = n + 4200; if (!ctl.rgHover && !s.rhover) { const nx = (s.rgx + 1) % 4000; if (nx % 2) ctl.nRg = n + 7600; return patch({ rgx: nx, rgTick: s.rgTick + 1 }); } }
      if (n >= ctl.nIs) { ctl.nIs = n + 7200; if (!ctl.isHover) return patch({ isx: (s.isx + 1) % 5000, isTick: s.isTick + 1 }); }
      if (n >= ctl.nSp) { ctl.nSp = n + 7200; if (!ctl.spHover) return patch({ sp: (s.sp + 1) % 5000, spTick: s.spTick + 1 }); }
      if (n >= ctl.nCp) { ctl.nCp = n + 7800; if (!ctl.cpHover) return patch({ cpx: (s.cpx + 1) % 5000, cpTick: s.cpTick + 1 }); }
    }, 500);
    return () => window.clearInterval(id);
  }, [ctl, patch]);

  const base = useBase(), board = useBoard(), { firms, state: firmState } = useFirms(), { company: { limits } } = useCompany();
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(id); }, []);
  const v = useMemo(() => buildView({ ...state, lang }, ctl, { base, issues: board.issues, firms, limits, now, hajj: HAJJ.getTime() }), [state, lang, ctl, base, board, firms, limits, now]);
  const { t, tj, rgc, isc, cpc, spc } = v;
  /** Nothing is said before the answer is there. */
  const note = (of: 'loading' | 'ready' | 'failed', empty: string) => (of === 'loading' ? null : <Note>{of === 'failed' ? t.failed : empty}</Note>);
  const toQms = () => onNavigate(FILES.qms);
  const show = (country: number) => setPick((p) => ({ country, n: (p?.n ?? 0) + 1 }));

  return (
    <Stage className="d1" onNavigate={onNavigate}>
      <div dir={v.dir} className={`pg1 ${v.dir}`} style={{ fontFamily: v.font }}>
        <GpmHeader {...shell} active="main" />
        <main>
          <div className={`kpis ${v.tabCls}`} role="group" aria-label={t.kpiAria}>
            {v.kpis.map((k) => (
              <section key={k.icon} style={css({ '--c': k.col })}><h3>{k.more ? <button type="button" aria-haspopup="dialog" onClick={() => setSaid(true)}><GpmIcon name={k.icon} />{k.title}<GpmIcon name="chevron" size={14} className="mir" /></button> : <><GpmIcon name={k.icon} />{k.title}</>}</h3>
                <div><b>{k.v}{k.u && <small>{k.u}</small>}</b>
                  {k.spark && <svg viewBox="-2 -2 134 46" preserveAspectRatio="none" aria-hidden="true"><path d={k.spark.area} fill="url(#kf)" /><polyline points={k.spark.line} /></svg>}
                  {k.ring && <svg className="kr mir" viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="22" />{!k.ring.startsWith('0.0 ') && <circle className="ka" cx="27" cy="27" r="22" transform="rotate(-90 27 27)" strokeDasharray={k.ring} />}</svg>}</div>
                {k.bar !== undefined && <i className="kb" aria-hidden="true"><i style={{ width: `${k.bar}%` }} /></i>}
              </section>
            ))}
            <svg width="0" height="0" aria-hidden="true"><defs><linearGradient id="kf" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7DD3FC" stopOpacity=".16" /><stop offset="1" stopColor="#7DD3FC" stopOpacity="0" /></linearGradient></defs></svg>
          </div>

          <div className="r2">
            <section aria-label={t.regTitle} onMouseEnter={() => { ctl.rgHover = true; }} onMouseLeave={() => { ctl.rgHover = false; ctl.nRg = Date.now() + 2500; }}>
              <Head title={rgc ? `${t.regTitle} · ${rgc.name}` : t.regTitle} col={rgc?.col ?? '#38BDF8'} count={rgc ? v.rgCount : ''} pager={v.rgPager} />
              {!v.regions.length ? note(base.state, t.noRegions) : !rgc ? (
                <div key={`all${state.sector}`} className={`rings${v.regions.length > 8 ? ' many' : ''}`}>{v.regions.map((r, i) => <button key={r.id} type="button" className="fld" style={css({ '--i': i * .6 })} aria-label={r.aria} onMouseEnter={r.enter} onMouseLeave={r.leave} onClick={() => { v.rgPager[i].on(); if (r.land >= 0) show(r.land); }}><Ring size={v.regions.length > 8 ? 72 : 104} r={r} w={4} /><span>{r.name}</span></button>)}</div>
              ) : (
                <div key={`${state.rgTick}${rgc.id}`} className="one">
                  <div className="fld oh" style={css({ '--i': 0 })}><Ring size={160} r={rgc} /><div>{rgc.flag && <img src={rgc.flag} alt="" />}<dl>{rgc.figures.map(([label, value, cls]) => <div key={label}><dt>{label}</dt><dd className={cls}>{value}</dd></div>)}</dl></div></div>
                  {rgc.tracks.map((k, i) => <div key={k.name} className="fld tr" style={css({ '--i': i + 1 })}><span>{k.name}<b>{k.pct}</b></span><Bar w={k.w} col={k.col} /></div>)}
                </div>
              )}
            </section>
            <section aria-label={t.mapTitle}>
              <Head title={t.mapTitle} col="#7DD3FC" go={() => onNavigate(FILES.camp)}><a href={MY_MAPS} target="_blank" rel="noopener noreferrer">{t.myMaps}<GpmIcon name="link" size={16} className="mir" /></a></Head>
              <div className="mapbox"><Suspense fallback={null}><CampMap key={state.sector} sector={state.sector} lang={lang} pick={pick} start={shell.mapStart} still={shell.still} /></Suspense></div>
            </section>
            <section aria-label={tj.title}>
              <Head title={tj.title} col="#34D399"><span className="lgd">{tj.lg.map((l) => <span key={l.name}><i style={{ background: l.col }} />{l.name}</span>)}</span></Head>
              <svg className="tj" viewBox="0 0 495 206" role="img" aria-label={tj.title} onMouseMove={tj.move} onMouseLeave={tj.leave}>
                <defs><linearGradient id="fut" x1="0" x2="1"><stop offset="0" stopColor="#38BDF8" stopOpacity=".1" /><stop offset="1" stopColor="#38BDF8" stopOpacity="0" /></linearGradient></defs>
                <rect width="495" height="206" fill="transparent" /><rect x={tj.todayX} y="8" width={tj.futW} height="168" fill="url(#fut)" />
                {tj.grid.map((g) => <g key={g.l}><line x1="38" y1={g.y} x2="408" y2={g.y} stroke="rgba(255,255,255,.055)" /><text x="30" y={g.y + 3.5} textAnchor="end">{g.l}</text></g>)}
                <line x1={tj.todayX} y1="8" x2={tj.todayX} y2="176" stroke="rgba(226,232,240,.3)" /><text x={tj.projX} y="172">{tj.projL}</text>
                <line x1="38" y1={tj.tgtY} x2="408" y2={tj.tgtY} stroke="#F8FAFC" strokeOpacity=".6" strokeDasharray="2 4" /><text x="44" y={tj.tgtY - 5} fill="#E2E8F0">{tj.tgtL}</text>
                {tj.lines.map((l) => <g key={l.k} fill="none" stroke={l.col} strokeLinecap="round" strokeLinejoin="round"><path className="hist" d={l.hist} pathLength="1" strokeWidth="2" /><path d={l.proj} strokeWidth="2" strokeDasharray="1 5" /><circle cx={tj.todayX} cy={l.y0} r="3" fill={l.col} stroke="#080C14" strokeWidth="1.5" /><circle cx={l.x} cy={l.y1} r="3.4" fill="#080C14" strokeWidth="1.8" /><text x="418" y={l.ty + 4} fill={l.col} stroke="none" fontWeight="600">{l.lab}</text></g>)}
                {tj.xl.map((x) => <text key={x.x} x={x.x} y="196" textAnchor="middle">{x.l}</text>)}
                {!v.worked && base.state !== 'loading' && <text x="223" y="104" textAnchor="middle" style={{ fontSize: 14 }}>{base.state === 'failed' ? t.failed : t.noWork}</text>}
                {tj.hv && <><g style={{ transform: `translate(${tj.hv.x}px,0)` }}><line y1="8" y2="176" stroke="rgba(190,222,246,.55)" /></g><g style={{ transform: `translate(${tj.hv.bx}px,12px)` }}><rect width="120" height={24 + 14 * tj.hv.rows.length} rx="8" fill="#0F1626" /><text x="10" y="17">{tj.hv.sub}</text>{tj.hv.rows.map((r, i) => <text key={r.l} x="10" y={32 + 14 * i} fill={r.col}>{r.l}</text>)}</g></>}
              </svg>
              <table><thead><tr><th /><th>{tj.h.now}</th><th>{tj.h.gap}</th><th>{tj.h.req}</th><th>{tj.h.vel}</th><th>{tj.h.hajj}</th></tr></thead>
                <tbody>{tj.table.map((g) => <tr key={g.name}><th><i style={{ background: g.col }} />{g.name}</th><td className="w">{g.now}</td><td style={{ color: g.gapC }}>{g.gap}</td><td>{g.req}</td><td style={{ color: g.velC }}>{g.vel}</td><td style={{ color: g.hajjC }}>{g.hajj}</td></tr>)}</tbody></table>
            </section>
          </div>

          <div className="r3">
            <section aria-label={t.issues} onMouseEnter={() => { ctl.isHover = true; }} onMouseLeave={() => { ctl.isHover = false; ctl.nIs = Date.now() + 2500; }}>
              <Head title={t.issues} col={isc?.col ?? '#38BDF8'} count={isc ? v.isCount : ''} pager={v.isPager} go={toQms} />
              {isc ? <div className="flt" key={`${state.isTick}${isc.id}`}><Fault f={isc} big={isc.no} t={t} /></div> : (
                <div className="ilist" key="list">
                  <div><ul className="tls fld" style={css({ '--i': 0 })}>{v.tiles.map((x) => <li key={x.icon}><GpmIcon name={x.icon} size={24} color={x.col} /><b>{board.state === 'ready' ? x.n : '–'}</b><span>{x.label}</span></li>)}</ul>
                    {v.list.length ? <ul className="its">{v.list.map((x, i) => <li key={x.id} className="fld" style={css({ '--i': i + 1 })}><button type="button" onClick={v.isPager[i].on}><GpmIcon name={x.icon} color={x.col} size={24} /><span><b>{x.title}</b><small>{x.no} · {x.loc}</small></span><em>{x.age}</em></button></li>)}</ul> : note(board.state, t.noIssues)}</div>
                  <div className="cat fld" style={css({ '--i': 2 })}>{v.cats.length > 0 && <><h3>{t.catTitle}</h3><small className="cap">{t.catCap}</small>{v.cats.map((c) => <div key={c.name}><span>{c.name}<b style={{ color: c.col }}>{c.n}</b></span><Bar w={c.w} col={c.col} /></div>)}</>}</div>
                </div>
              )}
            </section>
            <section aria-label={t.conTitle} onMouseEnter={() => { ctl.cpHover = true; }} onMouseLeave={() => { ctl.cpHover = false; ctl.nCp = Date.now() + 2500; }}>
              <Head title={t.conTitle} col={cpc?.col ?? '#38BDF8'} count={v.cpCount} pager={v.cpPager} go={() => onNavigate(FILES.contractor)} />
              {!cpc ? note(firmState === 'ready' ? base.state : firmState, t.noFirms) : (
                <div className="con" key={`${state.cpTick}${cpc.id}`}>
                  <div className="fld ch" style={css({ '--i': 0 })}><FirmLogo name={cpc.name} /><span><b>{cpc.name}</b><small>{cpc.spec}</small></span></div>
                  <dl className="fld tri" style={css({ '--i': 1 })}>{cpc.stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd className="lg">{value}</dd></div>)}</dl>
                  <div className="fld cb" style={css({ '--i': 2 })}>
                    {cpc.open.length ? <ul>{cpc.open.map((k) => <li key={k.id}><span><b>{k.title}</b><em>{k.elapsed}</em></span><Bar w={k.w} col={k.col} /><small>{k.loc}</small></li>)}</ul> : <small className="fr">{t.firmFree}</small>}
                    <p style={{ color: cpc.col }}><b>{cpc.unf}</b><small>{t.cpUnf}</small></p>
                  </div>
                </div>
              )}
            </section>
            <section aria-label={t.spTitle} onMouseEnter={() => { ctl.spHover = true; }} onMouseLeave={() => { ctl.spHover = false; ctl.nSp = Date.now() + 2500; }}>
              <Head title={t.spTitle} col={spc?.col ?? '#38BDF8'} count={v.spCount} pager={v.spPager} go={toQms} />
              {spc ? <div className="flt" key={`${state.spTick}${spc.id}`}><Fault f={spc} big={spc.tent !== '–' ? spc.tent : spc.camp !== '–' ? spc.camp : spc.no} t={t} /></div> : note(board.state, t.noEsc)}
            </section>
          </div>
        </main>
        <Soft>{said && <Satisfaction v={v.sat} onClose={() => setSaid(false)} />}</Soft>
        <div className="tks" role="status" aria-label={t.tickAria}><Ticker label={t.waiting} col="#38BDF8" items={v.waiting} runs={v.waits} /><Ticker label={t.announce} col="#F59E0B" items={v.news} runs={v.newsy} /></div>
      </div>
    </Stage>
  );
}

export default GpmDashboard;
