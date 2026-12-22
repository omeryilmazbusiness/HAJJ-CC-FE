// @ts-nocheck
/* eslint-disable */
import { Fragment } from 'react';
import './camp.css';
import { css } from '../../dashboard/css';
import { Stage } from '../../dc/Stage';
import { GpmHeader } from '../../shell/GpmHeader';
import { useEngine } from '../../dc/useEngine';
import type { ShellProps } from '../../dc/types';
import { CampChecklistEngine } from './engine';

export function CampChecklist(shell: ShellProps) {
  const eng = useEngine(() => new CampChecklistEngine({ lang: shell.lang, onToggleLang: () => shell.onToggleLang() }));
  if (eng.state.lang !== undefined && eng.state.lang !== shell.lang) eng.state.lang = shell.lang;
  const v = eng.renderVals();
  const { ann, camBtns, camTxt, clearAll, dTree, dir, drClose, drCls, drExp, drToggle, fCount, fbCls, glFail, keepOpen, matchN, md, mdClose, mdMode, mdReset, overdueN, pl, pr, rem, resume, rootCls, rootSty, selAll, setCanvasL, setCanvasR, setHSL, setHSR, setICanvas, setVSL, setVSR, showTxt, spotLbl, spotOn, spotPct, spotToggle, stats, stop, sw, t, zIn, zOut } = v;
  return (
    <Stage className="sc-camp" onNavigate={shell.onNavigate}>

<div dir={dir} className={rootCls} style={css(rootSty)}>
<GpmHeader {...shell} active="camp" />
<main className="wall" dir="ltr"><section className="fr" dir={dir} aria-label={pl.aria}><canvas ref={setCanvasL} role="img" aria-label={t.glAria}></canvas><div className="vig"></div>
<div className="ft"><div className="ftl"><button type="button" className={fbCls} aria-label={t.panel} title={t.panel} aria-expanded={drExp} onClick={drToggle}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6"></path></svg>{fCount && (<><i className="fbd"></i></>)}</button><div className="ftt"><span className="sec" style={css(`color:${pl.ac}`)}><i style={css(`background:${pl.ac}`)}></i>{pl.sector}</span><span className="sub">{pl.sub}</span></div></div><div className="rd"><span className="rdv">{pl.ready}</span><span className="rdl">{t.readyLbl}</span></div></div>
{pl.none && (<><div className="empty"><b>{t.noSel}</b><span>{t.noSelHint}</span></div></>)}<div className="vs" ref={setVSL} role="slider" aria-orientation="vertical" aria-label={t.fwd} tabIndex="0"><i className="vln"></i><i className="vth"></i></div><div className="hs" ref={setHSL} role="slider" aria-orientation="horizontal" aria-label={t.pan} tabIndex="0"><i className="hln"></i><i className="hth"></i></div><div className="bk" aria-hidden="true"></div></section><div className="gp" aria-hidden="true"><i></i><svg width="14" height="36" viewBox="0 0 14 36" style={css("position:absolute;left:0;top:calc(50% - 18px)")}><path d="M7 2L12 18 7 34 2 18z" fill="#0A0F1B" stroke="rgba(176,210,236,.5)" strokeWidth="1"></path><path d="M7 2L2 18 7 34z" fill="#38BDF8"></path><path d="M7 2L12 18 7 34z" fill="#F59E0B"></path></svg></div><section className="fr" dir={dir} aria-label={pr.aria}><canvas ref={setCanvasR} role="img" aria-label={t.glAria}></canvas><div className="vig"></div>
<div className="ft"><div className="ftl"><div className="ftt"><span className="sec" style={css(`color:${pr.ac}`)}><i style={css(`background:${pr.ac}`)}></i>{pr.sector}</span><span className="sub">{pr.sub}</span></div></div><div className="rd"><span className="rdv">{pr.ready}</span><span className="rdl">{t.readyLbl}</span></div></div>
{pr.none && (<><div className="empty"><b>{t.noSel}</b><span>{t.noSelHint}</span></div></>)}<div className="vs" ref={setVSR} role="slider" aria-orientation="vertical" aria-label={t.fwd} tabIndex="0"><i className="vln"></i><i className="vth"></i></div><div className="hs" ref={setHSR} role="slider" aria-orientation="horizontal" aria-label={t.pan} tabIndex="0"><i className="hln"></i><i className="hth"></i></div><div className="bk" aria-hidden="true"></div></section></main>
<div className="sb"><div className="sbs">{stats.map((s: any, _i: number) => (<Fragment key={_i}><div className="fsi"><span className="fsv" style={css(`color:${s.col}`)}>{s.v}</span><span className="fsl"><i className="dot" style={css(`background:${s.col};width:7px;height:7px`)}></i>{s.l}</span></div></Fragment>))}<div className="ov"><span className="ovl">{t.overdue}</span><span className="ovv">{overdueN}</span></div></div>
<div className="sbc">{camBtns.map((m: any, _i: number) => (<Fragment key={_i}><button type="button" className={m.cls} aria-pressed={m.pr} title={m.label} onClick={m.on}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={m.d}></path></svg><span>{m.label}</span></button></Fragment>))}</div>
<div className="sbr"><span className="t">{showTxt}</span><span className="t" style={css("color:#64748B")}>{camTxt}</span><button type="button" className="spb" aria-pressed={spotOn} onClick={spotToggle} title={t.spotTip}><span className="spt">{spotLbl}</span><i className="spl"><i style={css(`width:${spotPct}%`)}></i></i></button></div></div><div className="mqw" role="region" aria-label={t.mqLbl}><div className="mqp"><span className="mql" style={css("color:#38BDF8")}><i className="dot" style={css("background:#38BDF8;width:7px;height:7px")}></i>{t.rem}</span><div className="mqv"><div className="mqt">{rem.map((m: any, _i: number) => (<Fragment key={_i}><span className="mqi"><b>{m.b}</b>{m.t}</span></Fragment>))}</div></div></div><i className="mqd"></i><div className="mqp"><span className="mql" style={css("color:#F59E0B")}><i className="dot" style={css("background:#F59E0B;width:7px;height:7px")}></i>{t.ann}</span><div className="mqv"><div className="mqt">{ann.map((m: any, _i: number) => (<Fragment key={_i}><span className="mqi"><b>{m.b}</b>{m.t}</span></Fragment>))}</div></div></div></div>
<aside className={drCls} role="dialog" aria-label={t.panel}>
<div className="drh"><span className="drt">{t.panel}</span><button type="button" className="x" aria-label={t.close} onClick={drClose}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button></div>
<div className="act"><button type="button" className="ab p" onClick={selAll}>{t.selAll}</button><button type="button" className="ab g" onClick={clearAll}>{t.clrAll}</button></div>
<div className="drb">{dTree.map((c: any, _i: number) => (<Fragment key={_i}><div className={c.cls} style={css(c.sty)}><button type="button" className="rmain" aria-pressed={c.pr} onClick={c.on}><i className="lb"></i><span className="nm">{c.name}</span><small>{c.n}</small></button><button type="button" className={c.chv} aria-label={c.name} aria-expanded={c.ex} onClick={c.tg}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg></button></div></Fragment>))}</div>
<div className="drf"><b>{matchN}</b>{t.matching}</div></aside>
{md.open && (<><div className="mo" onClick={mdClose}><div className="mdl" role="dialog" aria-modal="true" aria-label={md.id} onClick={stop}>
{md.auto && (<><i className="autp" style={css(`width:${md.autoPct}%`)}></i></>)}<div className="mh"><div><h2 className="mt">{md.id}</h2><span className="msub">{md.sub}</span></div><div className="mhr">{md.auto && (<><button type="button" className="aut" onClick={keepOpen} title={t.keep}><span className="autl">{md.autoLbl}</span><span className="autk">{t.keep}</span></button></>)}<span className="pill" style={css(md.pillSty)}><i className="dot" style={css(md.pdot)}></i>{md.pill}</span><button type="button" className="x" aria-label={t.tClose} title={t.tClose} onClick={mdClose}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button></div></div>
<div className="mb">
<div className="ml">
<div className="sl">{t.tProg}</div>
<div className="ovr"><span className="ovn">{md.ov}</span><span className="ovp"><b>{t.tOverall}</b><span style={css(md.planSty)}>{md.plan}</span></span></div>
{md.tracks.map((k: any, _i: number) => (<Fragment key={_i}><div className="tk"><div className="tkh"><span>{k.name}</span><b>{k.v}</b></div><div className="bar"><i style={css(k.sty)}></i></div></div></Fragment>))}
{md.fault && (<><div className="flt"><div className="sl" style={css("color:#FB7185;padding:0")}>{t.tFault}</div><div className="fx">{md.faultTxt}</div>{md.ovd && (<><div className="ovl2"><b>{t.tOvr}</b><span>{md.ovdTxt}</span></div></>)}</div></>)}
<div className="sl" style={css("margin-top:16px")}>{t.tOwn}</div>
{md.map.map((o: any, _i: number) => (<Fragment key={_i}><button type="button" className={`ow${o.sel}`} onClick={o.on}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={o.col} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={o.d}></path></svg><span className="own">{o.name}</span><span className="owc">{o.who}</span><i className="dot" style={css(`background:${o.col};width:6px;height:6px`)} title={o.st}></i></button></Fragment>))}
<div className="mg"><div className="av" style={css(md.mgrBg)}><img src={md.photo} alt={md.mgrName} width="64" height="64" /><i></i></div><div className="mgt"><span className="sl" style={css("padding:0")}>{t.tMgr}</span><b>{md.mgrName}</b><span>{md.mgrRole} · {md.mgrCamp}</span><span className="mgn">{md.mgrNote} · {md.mgrExt}</span></div></div>
</div>
<div className="mc"><div className="vp"><canvas ref={setICanvas} role="img" aria-label={t.glAria}></canvas><div className="vig2"></div><div className="bk" aria-hidden="true"></div>
<div className="lg"><span><i className="dot" style={css("background:#34D399")}></i>{t.tOk}</span><span><i className="dot" style={css("background:#F59E0B")}></i>{t.tWr}</span><span><i className="dot" style={css("background:#FB7185")}></i>{t.tBd}</span></div>
<div className="zc"><button type="button" className="zb" aria-label={t.tZin} title={t.tZin} onClick={zIn}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg></button><button type="button" className="zb" aria-label={t.tZout} title={t.tZout} onClick={zOut}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14"></path></svg></button></div>
<div className="ctl">{mdMode.map((m: any, _i: number) => (<Fragment key={_i}><button type="button" className={m.cls} onClick={m.on}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={m.d}></path></svg>{m.label}</button></Fragment>))}<button type="button" className="cb" onClick={mdReset}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 109-9M3 4v5h5"></path></svg>{t.tReset}</button></div>
<div className="hnt">{t.tHint}</div></div></div>
<div className="mr"><div className="sl">{t.tChk}</div>{md.list.map((c: any, _i: number) => (<Fragment key={_i}><button type="button" className={c.cls} onClick={c.on}><span className="cn">{c.num}</span><span className="cx"><b>{c.name}</b><small>{c.note}</small></span><span className="cs" style={css(`color:${c.col}`)}>{c.st}</span></button></Fragment>))}</div>
</div>
<div className="mf"><span className="lu">{md.last}</span><span style={css("flex:1")}></span><button type="button" className="bt2 g">{t.tExport}</button><button type="button" className="bt2 p" onClick={mdClose}>{t.tConfirm}</button></div>
<div className="bk" aria-hidden="true"></div>
</div></div></>)}


</div>

    </Stage>
  );
}

export default CampChecklist;
