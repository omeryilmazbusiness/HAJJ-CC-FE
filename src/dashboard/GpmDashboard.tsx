// @ts-nocheck
/* eslint-disable */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './dashboard.css';
import type { ShellProps } from '../dc/types';
import { Stage } from '../dc/Stage';
import { CompanyLogo } from '../screens/contractor/logos';
import { FILES, GpmHeader } from '../shell/GpmHeader';
import { GpmIcon } from '../shell/icons';
import { buildView, type Ctl, type DashState } from './viewModel';

// The camp data is large: the page is up before the map.
const CampMap = lazy(() => import('./CampMap'));
const MY_MAPS = 'https://www.google.com/maps/d/u/0/edit?mid=1c1EqwMaawGCm5fhT33grVrGuDHo7leA&usp=sharing';
const RESET = { rfocus: 0, rhold: 0, chartI: -1, sp: 0, isx: 0, cpx: 0, rgx: 0 };
const INITIAL: DashState = { lang: 'en', sector: 'Arafat', rhover: false, spTick: 0, isTick: 0, cpTick: 0, rgTick: 0, ...RESET };

const Head = ({ title, count, pager, col, go, children }: any) => (
  <div className="hd" style={{ '--c': col }}>
    <h2>{go ? <button type="button" onClick={go}>{title}<GpmIcon name="chevron" size={16} className="mir" /></button> : title}</h2>
    {children}
    {pager && <span className="pg"><small>{count}</small>{pager.map((p: any) => <button key={p.label} type="button" aria-label={p.label} aria-current={p.cur} onClick={(e) => { e.stopPropagation(); p.on(e); }} />)}</span>}
  </div>
);
const Ring = ({ size, r, w = 3 }: any) => (
  <span className="ring" style={{ width: size, height: size, '--c': r.col }}>
    <svg className="mir" width={size} height={size} viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="60" strokeWidth={w} /><circle className="arc" cx="70" cy="70" r="60" strokeWidth={w} strokeDasharray="376.99" strokeDashoffset={r.off} transform="rotate(-90 70 70)" /></svg>
    <b>{r.pct}</b>
  </span>
);
const Bar = ({ w, col }: any) => <i className="br" aria-hidden="true"><i style={{ width: `${w}%`, background: col }} /></i>;

/** One issue: what, where, who and how much of its time is gone. */
function Fault({ f, big, t }: any) {
  return (
    <>
      <div className="fld top" style={{ '--i': 0 }}>
        <span className="st" style={{ color: f.col }}><GpmIcon name="issue" size={20} />{f.sev}</span>
        {f.over && <span className="st late"><i />{t.overdueTask}</span>}
        <span className="st end">{f.status}</span>
      </div>
      <div className="fld" style={{ '--i': 1 }}><b className="xl">{big}</b><p>{f.title}</p></div>
      <dl className="fld tri" style={{ '--i': 2 }}>
        <div><dt>{t.colRegion}</dt><dd>{f.rg}</dd></div><div><dt>{t.colCamp}</dt><dd>{f.camp}</dd></div><div><dt>{t.colTent}</dt><dd style={{ color: f.col }}>{f.tent}</dd></div>
      </dl>
      <dl className="fld duo" style={{ '--i': 3 }}>
        <div><GpmIcon name={f.icon} size={34} color={f.col} /><span><dt>{t.colScope}</dt><dd>{f.scope}</dd></span></div>
        <div><CompanyLogo id={f.logo} /><span><dt>{t.colContractor}</dt><dd>{f.contractor}</dd></span></div>
      </dl>
      <div className="fld ft" style={{ '--i': 4 }}><Bar w={f.w} col={f.col} /><span>{t.elapsed} <b>{f.elapsed}</b></span><span style={{ color: f.over ? f.col : undefined }}>{f.sla}</span></div>
    </>
  );
}
const Ticker = ({ label, col, icon, items }: any) => (
  <div className="tk"><span style={{ color: col }}><i />{label}</span><div><p>{items.map((e: any, i: number) => <span key={i}>{e.txt}</span>)}</p></div></div>
);

export function GpmDashboard(shell: ShellProps & { mapStart?: number; still?: boolean }) {
  const { lang, onNavigate } = shell;
  const [state, setState] = useState<DashState>(() => ({ ...INITIAL, sector: shell.sector }));
  const stateRef = useRef<DashState>(state), ctlRef = useRef<Ctl | null>(null);
  const [pick, setPick] = useState<{ country: number; n: number }>();
  const patch = useCallback((p: Partial<DashState>) => { stateRef.current = { ...stateRef.current, ...p }; setState(stateRef.current); }, []);

  if (!ctlRef.current) {
    const now = Date.now();
    ctlRef.current = { rm: !!shell.still || window.matchMedia('(prefers-reduced-motion: reduce)').matches, dc: {}, nReg: 0, nSp: now + 7600, nIs: now + 6400, nCp: now + 8800, nRg: now + 5200, cpHover: false, rgHover: false, isHover: false, spHover: false, state: () => stateRef.current, patch };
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

  const v = useMemo(() => buildView({ ...state, lang }, ctl), [state, lang, ctl]);
  const { t, tj, rgc, isc, cpc, spc } = v;
  const toQms = () => onNavigate(FILES.qms);
  const show = (country: number) => setPick((p) => ({ country, n: (p?.n ?? 0) + 1 }));

  return (
    <Stage className="d1" onNavigate={onNavigate}>
      <div dir={v.dir} className={`pg1 ${v.dir}`} style={{ fontFamily: v.font }}>
        <GpmHeader {...shell} active="main" />
        <main>
          <div className={`kpis ${v.tabCls}`} role="group" aria-label={t.kpiAria}>
            <section style={{ '--c': '#38BDF8' }}><h3><GpmIcon name="camp" />{v.k6.title}</h3><div><b>{v.k6.v}<small>{v.k6.u}</small></b></div><i className="kb" aria-hidden="true"><i style={{ width: v.k6.w }} /></i></section>
            {v.kpis.map((k: any) => (
              <section key={k.title} style={{ '--c': k.col }}><h3><GpmIcon name={k.icon} />{k.title}</h3>
                <div><b>{k.v}<small>{k.u}</small></b><svg viewBox="-2 -2 134 46" preserveAspectRatio="none" aria-hidden="true"><path d={k.sarea} fill="url(#kf)" /><polyline points={k.spts} /></svg></div></section>
            ))}
            <section style={{ '--c': '#34D399' }}><h3><GpmIcon name="sla" />{v.k5.title}</h3><div><b>{v.k5.v}<small>{v.k5.u}</small></b><svg className="kr mir" viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="22" /><circle className="ka" cx="27" cy="27" r="22" transform="rotate(-90 27 27)" strokeDasharray={v.k5.ring} /></svg></div></section>
            <svg width="0" height="0" aria-hidden="true"><defs><linearGradient id="kf" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7DD3FC" stopOpacity=".16" /><stop offset="1" stopColor="#7DD3FC" stopOpacity="0" /></linearGradient></defs></svg>
          </div>

          <div className="r2">
            <section aria-label={t.regTitle} onMouseEnter={v.rgEnter} onMouseLeave={v.rgLeave}>
              <Head title={v.rgOne ? `${t.regTitle} · ${rgc.name}` : t.regTitle} col={v.rgOne ? rgc.col : '#38BDF8'} count={v.rgOne ? v.rgCount : ''} pager={v.rgPager.map((p: any) => ({ ...p, cur: v.rgOne && p.cur }))} />
              {!v.rgOne ? (
                <div key={`all${state.sector}`} className="rings">{v.regions.map((r: any, i: number) => <button key={r.name} type="button" className="fld" style={{ '--i': i * .6 }} aria-label={r.aria} onMouseEnter={r.enter} onMouseLeave={r.leave} onClick={() => { v.rgPager[i].on(); show(i); }}><Ring size={104} r={r} w={4} /><span>{r.name}</span></button>)}</div>
              ) : (
                <div key={v.rgFx + rgc.name} className="one">
                  <div className="fld oh" style={{ '--i': 0 }}><Ring size={160} r={rgc} /><div><img src={rgc.flag} alt="" /><dl><div><dt>{rgc.tentsL}</dt><dd className="lg">{rgc.tents}</dd></div><div><dt>{rgc.rdyL}</dt><dd>{rgc.rdy}</dd></div><div><dt>{rgc.critL}</dt><dd className={rgc.hot ? 'hot' : ''}>{rgc.crit}</dd></div></dl></div></div>
                  {rgc.tracks.map((k: any, i: number) => <div key={k.name} className="fld tr" style={{ '--i': i + 1 }}><span>{k.name}<b>{k.pct}</b></span><Bar w={k.w} col={k.col} /></div>)}
                </div>
              )}
            </section>
            <section aria-label={t.mapTitle}>
              <Head title={t.mapTitle} col="#7DD3FC" go={() => onNavigate(FILES.camp)}><a href={MY_MAPS} target="_blank" rel="noopener noreferrer">{t.myMaps}<GpmIcon name="link" size={16} className="mir" /></a></Head>
              <div className="mapbox"><Suspense fallback={null}><CampMap key={state.sector} sector={state.sector} lang={lang} pick={pick} start={shell.mapStart} still={shell.still} /></Suspense></div>
            </section>
            <section aria-label={tj.title}>
              <Head title={tj.title} col="#34D399"><span className="lgd">{tj.lg.map((l: any) => <span key={l.name}><i style={{ background: l.col }} />{l.name}</span>)}</span></Head>
              <svg className="tj" viewBox="0 0 495 206" role="img" aria-label={tj.title} onMouseMove={tj.move} onMouseLeave={tj.leave}>
                <defs><linearGradient id="fut" x1="0" x2="1"><stop offset="0" stopColor="#38BDF8" stopOpacity=".1" /><stop offset="1" stopColor="#38BDF8" stopOpacity="0" /></linearGradient></defs>
                <rect width="495" height="206" fill="transparent" /><rect x={tj.todayX} y="8" width={tj.futW} height="168" fill="url(#fut)" />
                {tj.grid.map((g: any) => <g key={g.l}><line x1="38" y1={g.y} x2="408" y2={g.y} stroke="rgba(255,255,255,.055)" /><text x="30" y={g.ty} textAnchor="end">{g.l}</text></g>)}
                <line x1={tj.todayX} y1="8" x2={tj.todayX} y2="176" stroke="rgba(226,232,240,.3)" /><text x={tj.projX} y="21">{tj.projL}</text>
                <line x1="38" y1={tj.tgtY} x2="408" y2={tj.tgtY} stroke="#F8FAFC" strokeOpacity=".6" strokeDasharray="2 4" /><text x="44" y={tj.tgtTy} fill="#E2E8F0">{tj.tgtL}</text>
                {tj.lines.map((l: any) => <g key={l.lab} fill="none" stroke={l.col} strokeLinecap="round" strokeLinejoin="round"><path className="hist" d={l.hist} pathLength="1" strokeWidth="2" /><path d={l.proj} strokeWidth="2" strokeDasharray="1 5" /><circle cx={tj.todayX} cy={l.ty0} r="3" fill={l.col} stroke="#080C14" strokeWidth="1.5" /><circle cx={l.ex} cy={l.ey} r="3.4" fill="#080C14" strokeWidth="1.8" /><text x="418" y={l.ty} fill={l.col} stroke="none" fontWeight="600">{l.lab}</text></g>)}
                {tj.xl.map((x: any) => <text key={x.l} x={x.x} y="196" textAnchor="middle">{x.l}</text>)}
                {tj.hv && <><g style={{ transform: tj.hv.x }}><line y1="8" y2="176" stroke="rgba(190,222,246,.55)" /></g><g style={{ transform: tj.hv.bx }}><rect width="120" height="66" rx="8" fill="#0F1626" /><text x="10" y="17">{tj.hv.sub}</text><text x="10" y="32" fill="#38BDF8">{tj.hv.a}</text><text x="10" y="46" fill="#E2E8F0">{tj.hv.b}</text><text x="10" y="60" fill="#34D399">{tj.hv.c}</text></g></>}
              </svg>
              <table><thead><tr><th /><th>{tj.h.now}</th><th>{tj.h.gap}</th><th>{tj.h.req}</th><th>{tj.h.vel}</th><th>{tj.h.hajj}</th></tr></thead>
                <tbody>{tj.gst.map((g: any) => <tr key={g.name}><th><i style={{ background: g.col }} />{g.name}</th><td className="w">{g.cur}</td><td style={{ color: g.gapC }}>{g.gap}</td><td>{g.req}</td><td style={{ color: g.velC }}>{g.vel}</td><td style={{ color: g.projC }}>{g.proj}</td></tr>)}</tbody></table>
            </section>
          </div>

          <div className="r3">
            <section aria-label={t.issues} onMouseEnter={v.isEnter} onMouseLeave={v.isLeave}>
              <Head title={t.issues} col={v.isOne ? isc.col : '#38BDF8'} count={v.isOne ? v.isCount : ''} pager={v.isPager} go={toQms} />
              {v.isOne ? <div className="flt" key={v.isFx + isc.id}><Fault f={isc} big={isc.id} t={t} /></div> : (
                <div className="ilist" key="list">
                  <div><ul className="tls fld" style={{ '--i': 0 }}>{v.tiles.map((x: any) => <li key={x.label}><GpmIcon name={x.icon} size={24} color={x.col} /><b>{x.n}</b><span>{x.label}</span></li>)}</ul>
                    <ul className="its">{v.issueItems.map((x: any, i: number) => <li key={x.id} className="fld" style={{ '--i': i + 1 }}><button type="button" onClick={v.isPager[i].on}><GpmIcon name={x.icon} color={x.col} size={24} /><span><b>{x.title}</b><small>{x.id} · {x.loc}</small></span><em>{x.age}</em></button></li>)}</ul></div>
                  <div className="cat fld" style={{ '--i': 2 }}><h3><GpmIcon name="spark" size={20} color="#38BDF8" />{t.aiTitle}</h3><small className="cap">{t.aiCap}</small>{v.cats.map((c: any) => <div key={c.name}><span>{c.name}<b style={{ color: c.col }}>{c.n}</b></span><Bar w={c.w} col={c.col} /></div>)}</div>
                </div>
              )}
            </section>
            <section aria-label={t.conTitle} onMouseEnter={v.cpEnter} onMouseLeave={v.cpLeave}>
              <Head title={t.conTitle} col={cpc.col} count={v.cpCount} pager={v.cpPager} go={() => onNavigate(FILES.contractor)} />
              <div className="con" key={v.cpFx + cpc.name}>
                <div className="fld ch" style={{ '--i': 0 }}><CompanyLogo id={cpc.logo} /><span><b>{cpc.name}</b><small>{cpc.spec}</small></span></div>
                <dl className="fld tri" style={{ '--i': 1 }}>{cpc.stats.map((x: any) => <div key={x.lab}><dt>{x.lab}</dt><dd className="lg">{x.v}</dd></div>)}</dl>
                <div className="fld cb" style={{ '--i': 2 }}>
                  <ul>{cpc.tasks.map((k: any) => <li key={k.title}><span><b>{k.title}</b><em>{k.pct}</em></span><Bar w={k.w} col={cpc.col} /><small>{k.loc}</small></li>)}</ul>
                  <p style={{ color: cpc.col }}><b>{cpc.unf}</b><small>{t.cpUnf}</small></p>
                </div>
              </div>
            </section>
            <section aria-label={t.spTitle} onMouseEnter={v.spEnter} onMouseLeave={v.spLeave}>
              <Head title={t.spTitle} col={spc.col} count={v.spCount} pager={v.spPager} go={toQms} />
              <div className="flt" key={v.spFx + spc.id}><Fault f={spc} big={spc.tent} t={t} /></div>
            </section>
          </div>
        </main>
        <div className="tks" role="status" aria-label={t.tickAria}><Ticker label={t.myRem} col="#38BDF8" items={v.remItems} /><Ticker label={t.announce} col="#F59E0B" items={v.annItems} /></div>
      </div>
    </Stage>
  );
}

export default GpmDashboard;
