// @ts-nocheck
/* eslint-disable */
import { Fragment } from 'react';
import './contractor.css';
import { css } from '../../dashboard/css';
import { Stage } from '../../dc/Stage';
import { GpmHeader } from '../../shell/GpmHeader';
import { useEngine } from '../../dc/useEngine';
import type { ShellProps } from '../../dc/types';
import { ContractorCommandEngine } from './engine';

export function ContractorCommand(shell: ShellProps) {
  const eng = useEngine(() => new ContractorCommandEngine({ lang: shell.lang, onToggleLang: () => shell.onToggleLang() }));
  if (eng.state.lang !== undefined && eng.state.lang !== shell.lang) eng.state.lang = shell.lang;
  const v = eng.renderVals();
  const { activeN, ann, ap, c, dir, fSecs, fSts, figMode, hold, listN, menuCls, menuExp, noRows, onQ, q, qaCur, qaPg, qaSeg, qas, qrD, rem, rootCls, rootSty, rows, selAp, setFig, t, toast, toggleMenu, unhold } = v;
  return (
    <Stage className="sc-contractor" onNavigate={shell.onNavigate}>

<div dir={dir} className={rootCls} style={css(rootSty)}>
<GpmHeader {...shell} active="contractor" />
<main className="kc" dir={dir}>
<aside className="kl" aria-label={t.rail}>
<div className="kso"><label className="ks2"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></svg><input type="text" className="kin" value={q} placeholder={t.search} aria-label={t.search} onChange={onQ} /></label><button type="button" className={`kfb ${menuCls}`} aria-expanded={menuExp} aria-label={t.filterT} title={t.filterT} onClick={toggleMenu}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16l-6 7.5V19l-4-2v-4.5L4 5z"></path></svg><b className="kmc">{activeN}</b></button></div>
<div className={`kfp ${menuCls}`}><div className="kfpi"><div className="kfg"><span className="kfl">{t.fSt}</span><div className="kfr">{fSts.map((f: any, _i: number) => (<Fragment key={_i}><button type="button" className={f.cls} aria-pressed={f.pr} onClick={f.on}>{f.t}</button></Fragment>))}</div></div>
<div className="kfg"><span className="kfl">{t.fSec}</span><div className="kfr">{fSecs.map((f: any, _i: number) => (<Fragment key={_i}><button type="button" className={f.cls} aria-pressed={f.pr} onClick={f.on}>{f.t}</button></Fragment>))}</div></div></div></div>
<span className="kh">{t.quick}<em>{qaPg}</em></span>
<div className="kqc2" onMouseEnter={hold} onMouseLeave={unhold}><button type="button" className={`kqcard ${ap}`} onClick={qaCur.on} aria-label={qaCur.t}><i className="kbeam"></i><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={qaCur.d}></path></svg><span className="kqx"><span className="kqname">{qaCur.t}</span><span className="kqsub">{qaCur.sub}</span></span><b className="kqnum">{qaCur.n}</b><i className="kprog"></i></button><div className="kqseg">{qaSeg.map((s: any, _i: number) => (<Fragment key={_i}><button type="button" className={s.cls} aria-label={s.t} onClick={s.on}><i></i></button></Fragment>))}</div></div>
<span className="kh">{t.others}<em>{listN}</em></span>
<div className="kls">{rows.map((r: any, _i: number) => (<Fragment key={_i}><button type="button" className={r.cls} aria-pressed={r.pr} onClick={r.on}><i className="kb" style={css(`background:${r.col}`)}></i><span className="kx"><span className="kn">{r.name}</span><span className="ksp">{r.spec}</span></span><span className="kct"><span className="kc1">{r.cmp}<small>{t.cmpS}</small></span><span className="kc1">{r.qms}<small>QMS</small></span>{r.ovd && (<><span className="kov">{t.overdue} {r.ovn}</span></>)}</span></button></Fragment>))}{noRows && (<><div className="kem">{t.none}</div></>)}</div>
<div className="kfoot"><span className="kts">{toast}</span></div>
</aside>
<section className="kst" aria-label={c.name}>
<div className="kprof"><canvas ref={setFig} role="img" aria-label={t.figAria}></canvas><i className="kbk"></i>
<a className="kqr" href="tel:+905458543625" aria-label={t.qrLabel} title={t.qrLabel}><svg viewBox="0 0 33 33" width="104" height="104" shapeRendering="crispEdges" aria-hidden="true"><rect width="33" height="33" rx="3" fill="#F8FAFC"></rect><path d={qrD} fill="#080C14" transform="translate(4 4)"></path></svg><span className="kqt2"><span className="kqa2">{t.qrScan}</span><span className="kqb2">{t.qrLabel}</span></span></a>
<div className="kinf"><span className="kcap">{t.fig}</span><h1 className="kname2">{c.lead}</h1><div className="kt2">{c.title}</div><div className="kco2">{c.co}</div>
<div className="kgd"><div className="kgi"><span className="kml">{t.idRole}</span><span className="kgv">{c.code}</span><span className="kgs">{c.rolePos}</span></div><div className="kgi"><span className="kml">{t.slaRate}</span><span className="kgv">{c.sla} <u>{c.slaRate}</u></span><i className="kbar"><i style={css(`width:${c.slaN}%;background:${c.slaCol}`)}></i></i></div><div className="kgi"><span className="kml">{t.statusT}</span><span className="kgv" style={css(`color:${c.stCol}`)}><i className="dot" style={css(`background:${c.stCol}`)}></i>{c.stT}</span></div><div className="kgi"><span className="kml">{t.license}</span><span className="kgv sm">{c.lic}</span></div></div></div></div>
<div className="kro"><div className="kch"><span className="kh2">{t.respo}</span>{c.hasOvd && (<><span className="kov kovb">{t.overdue} · {c.ovd}</span></>)}</div><div className="krg"><div className="kmt"><span className="kml">{t.sites}</span><span className="kbig2">{c.sites}</span><i className="kbar"><i style={css("width:70%;background:#38BDF8")}></i></i></div><div className="kmt"><span className="kml">{t.openT}</span><span className="kbig2">{c.tasksA}</span><i className="kbar"><i style={css("width:55%;background:#F59E0B")}></i></i></div><div className="kmt"><span className="kml">{t.slaRemT}</span><span className="kbig2" style={css(`color:${c.slaRemCol}`)}>{c.slaRem}</span><i className="kbar"><i style={css(`width:${c.slaN}%;background:${c.slaRemCol}`)}></i></i></div></div></div>
<div className="krc"><span className="kh2">{t.chainT}</span><div className="krl">{c.chain.map((h: any, _i: number) => (<Fragment key={_i}><div className="krn2"><i className="kdot" style={css(`background:${h.col}`)}></i><span className="krr">{h.role}</span><span className="krp">{h.name}</span></div></Fragment>))}</div></div>
</section>
<section className={`kr ${selAp}`} aria-label={t.details} onMouseEnter={hold} onMouseLeave={unhold}>
<div className="krh2 kan"><span className="kh2">{t.details}</span><h2 className="kco">{c.co}</h2><div className="klead"><span className="kln">{c.lead}</span><span className="klt">{c.title}</span></div>
<div className="kkd"><div><span className="kml">{t.contract}</span><b>{c.contract}</b></div><div><span className="kml">{t.license}</span><b>{c.lic}</b></div><div><span className="kml">{t.scope}</span><b>{c.tents}</b></div></div>
<div className="kchs">{c.chips.map((p: any, _i: number) => (<Fragment key={_i}><span className="kchp"><i className="kdot" style={css(`background:${p.col}`)}></i>{p.name}</span></Fragment>))}</div></div>
<div className="kmet kan"><div className="kmt"><span className="kml">{t.sla}</span><span className="kbig">{c.sla}</span><i className="kbar"><i style={css(`width:${c.slaN}%;background:${c.slaCol}`)}></i></i></div><div className="kmt"><span className="kml">{t.rspT}</span><span className="kbig">{c.rsp}</span><i className="kbar"><i style={css(`width:${c.rspN}%;background:#38BDF8`)}></i></i></div><div className="kmt"><span className="kml">{t.cmplT}</span><span className="kbig">{c.cmpl}</span><i className="kbar"><i style={css(`width:${c.cmplN}%;background:#34D399`)}></i></i></div></div>
<div className="kgrid2">
<div className="kcard kan"><div className="kch"><span className="kh2" style={css("color:#38BDF8")}>{t.curT}</span><span className="kpg">{c.curN}</span></div><div className="ktk">{c.cur.map((k: any, _i: number) => (<Fragment key={_i}><div className={k.cls}><span className="kqid">{k.id}</span><span className="kqt">{k.t}</span><span className="kdm"><span className="kst2" style={css("color:#38BDF8")}>{k.status}</span><span className="kdue2">{k.due}</span></span></div></Fragment>))}{c.noCur && (<><div className="kem">{t.noCur}</div></>)}</div></div>
<div className="kcard kcov kan"><div className="kch"><span className="kh2" style={css("color:#FB7185")}>{t.ovdT}</span><span className="kpg" style={css("color:#FB7185")}>{c.ovN}</span></div><div className="ktk">{c.ovl.map((k: any, _i: number) => (<Fragment key={_i}><div className={k.cls}><span className="kqid">{k.id}</span><span className="kqt">{k.t}</span><span className="kdm"><span className="kov">{t.overdue}</span><span className="kdue2" style={css("color:#FB7185")}>{k.delay}</span></span></div></Fragment>))}{c.noOvl && (<><div className="kem" style={css("color:#34D399")}>{t.noOvl}</div></>)}</div></div>
<div className="kcard kwide kan"><div className="kch"><span className="kh2">{t.campsT}</span><span className="kpg">{c.campN}</span></div><div className="kcmp">{c.camps.map((m: any, _i: number) => (<Fragment key={_i}><div className={m.cls}><span className="kcs" style={css(`color:${m.col}`)}>{m.sec}</span><span className="kcn">{m.camp}</span><span className="kcr">{m.region}</span><span className="kct2">{m.type}</span><span className="kci">{m.ids}</span></div></Fragment>))}</div></div>
<div className="kcard kwide kan"><div className="kch"><span className="kh2">{t.qmsItems}</span><span className="kpg">{c.qPg}</span></div><div className="kq">{c.qmsL.map((q: any, _i: number) => (<Fragment key={_i}><div className={q.cls}><span className="kqid">{q.id}</span><span className="kqt">{q.t}</span>{q.ovd && (<><span className="kov">{t.overdue}</span></>)}</div></Fragment>))}</div></div>
</div>
</section>
</main>
<div className="mqw" role="region" aria-label={t.mqLbl}><div className="mqp"><span className="mql" style={css("color:#38BDF8")}><i className="dot" style={css("background:#38BDF8;width:7px;height:7px")}></i>{t.rem}</span><div className="mqv"><div className="mqt">{rem.map((m: any, _i: number) => (<Fragment key={_i}><span className="mqi"><b>{m.b}</b>{m.t}</span></Fragment>))}</div></div></div><i className="mqd"></i><div className="mqp"><span className="mql" style={css("color:#F59E0B")}><i className="dot" style={css("background:#F59E0B;width:7px;height:7px")}></i>{t.ann}</span><div className="mqv"><div className="mqt">{ann.map((m: any, _i: number) => (<Fragment key={_i}><span className="mqi"><b>{m.b}</b>{m.t}</span></Fragment>))}</div></div></div></div>

</div>


    </Stage>
  );
}

export default ContractorCommand;
