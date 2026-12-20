// @ts-nocheck
/* eslint-disable */
import { Fragment, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type MouseEvent } from 'react';
import './dashboard2.css';
import { css } from '../dashboard/css';
import { Dashboard2Engine } from './engine';

export interface Dashboard2Props {
  lang: 'en' | 'ar';
  onToggleLang: () => void;
  onNavigate?: (dashboardId: string) => void;
  userName: string;
  userEmail?: string | null;
  signingOut: boolean;
  onSignOut: (allDevices: boolean) => void;
}

const STAGE_W = 1920;
const STAGE_H = 1080;
const LABELS = {
  en: { signOut: 'Sign out', signOutAll: 'Sign out of all devices' },
  ar: { signOut: 'تسجيل الخروج', signOutAll: 'تسجيل الخروج من جميع الأجهزة' },
} as const;
const noNav = (e: MouseEvent) => e.preventDefault();
const fitScale = () => Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);

/** Dashboard 2 · Camp Tents & Contractors (3D WebGL scene, critical-tent carousel, contractor board). */
export function Dashboard2({ lang, onToggleLang, onNavigate, userName, userEmail, signingOut, onSignOut }: Dashboard2Props) {
  const [, rerender] = useReducer((n: number) => (n + 1) | 0, 0);
  const propsRef = useRef<Dashboard2Props>(null as any);
  propsRef.current = { lang, onToggleLang } as any;
  const engRef = useRef<Dashboard2Engine | null>(null);
  if (!engRef.current) {
    // The engine reads the current locale callbacks through a stable proxy so the instance never goes stale.
    engRef.current = new Dashboard2Engine({ lang, onToggleLang: () => propsRef.current.onToggleLang() });
  }
  const eng = engRef.current;
  const [scale, setScale] = useState(fitScale);
  const [opOpen, setOpOpen] = useState(false);

  useLayoutEffect(() => {
    eng._l = rerender;
    return () => { eng._l = null; };
  }, [eng]);

  // One 300 ms ticker + Escape handler owned by the engine; released on unmount (GL is released by the canvas ref).
  useEffect(() => {
    eng.start();
    return () => eng.stop();
  }, [eng]);

  useLayoutEffect(() => {
    let raf = 0;
    const onResize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setScale(fitScale())); };
    window.addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }, []);

  useEffect(() => {
    if (!opOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [opOpen]);

  if (eng.state.lang !== lang) eng.state.lang = lang;
  const v = eng.renderVals();
  const { opIni, opLabel } = v;
  const L = LABELS[lang];
  const toggleOp = () => setOpOpen((o) => !o);
  const closeOp = () => setOpOpen(false);
  const { arSty, cSty, campCards, campsHead, cons, cur, dashItems, dir, dsCls, dsExp, dsLeave, dsT, dsToggle, enSty, fCls, glFail, hEnter, hLeave, hb, keyCur, legend, md, modeBtns, navRest, openCur, pager, pgCount, reg, rootCls, rootSty, setCanvas, slide, slideTicks, slideToggle, t, toggleLang, zones } = v;
  const profileNode = (<span className={`op d2-op${opOpen ? ' open' : ''}`} onMouseLeave={closeOp} aria-live="off" style={css("position:relative;display:flex;align-items:center;gap:0;min-height:48px;color:#A3B1C6")}><span className="opw" style={css("position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center")}><svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" style={css("position:absolute;inset:0;overflow:visible")}><circle cx="22" cy="22" r="20.5" fill="none" stroke="rgba(176,210,236,.18)" strokeWidth=".7"></circle><g className="opo"><circle cx="22" cy="22" r="18" fill="none" stroke="rgba(176,210,236,.4)" strokeWidth="2.4" strokeDasharray=".7 3.35"></circle></g><g className="opa"><circle cx="22" cy="22" r="20.5" fill="none" stroke="#4AB5D4" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="26 103"></circle></g></svg><span className="opi" style={css("position:relative;font-size:12px;font-weight:600;letter-spacing:.08em;color:#E2E8F0")}>{opIni}</span><i className="dot" aria-hidden="true" style={css("position:absolute;bottom:5px;inset-inline-end:5px;width:5px;height:5px;background:#46B98D;animation:d2-pulse 3.6s infinite 1.2s")}></i></span><svg className="opc mir" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={css("margin-inline-start:2px")}><path d="M6 9l6 6 6-6"></path></svg><button type="button" className="d2-opbtn" aria-haspopup="menu" aria-expanded={opOpen} aria-label={opLabel} title={opLabel} onClick={toggleOp} /><div className="d2-menu" role="menu" aria-label={opLabel}><div className="d2-who"><b>{userName}</b>{userEmail && <span>{userEmail}</span>}</div><button type="button" role="menuitem" className="d2-item" disabled={signingOut} onClick={() => onSignOut(false)}>{L.signOut}</button><button type="button" role="menuitem" className="d2-item" disabled={signingOut} onClick={() => onSignOut(true)}>{L.signOutAll}</button></div></span>);

  const ox = (window.innerWidth - STAGE_W * scale) / 2;
  const oy = (window.innerHeight - STAGE_H * scale) / 2;

  return (
    <div className="d2">
      <div className="d2-stage" style={{ transform: `translate(${ox}px, ${oy}px) scale(${scale})` }}>
<div dir={dir} className={rootCls} style={css(rootSty)}>
{md.open && (<><div className="mbk" onClick={md.close} role="presentation"><div className="mdl" role="dialog" aria-modal="true" aria-labelledby="mdt" onClick={md.stop}><i className="bk" aria-hidden="true" style={css("--bk:rgba(240,138,143,.5)")}></i><i className="ssl"></i>
<div style={css("display:flex;justify-content:space-between;align-items:center")}><span style={css("display:flex;align-items:center;gap:10px")}><span className="dot" style={css("width:9px;height:9px;background:#E45A5F;animation:d2-pulse 3.2s infinite")}></span><span className="spl" style={css("letter-spacing:.14em")}>{md.id}</span></span><button type="button" className="mx" onClick={md.close} aria-label={md.l.close}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button></div>
<div style={css("margin-top:14px;display:flex;flex-direction:column;gap:6px")}><span id="mdt" style={css("font-size:46px;line-height:50px;font-weight:300;letter-spacing:-.02em;color:#F8FAFC")}>{md.tent}</span><span style={css("font-size:16px;color:#D5DCE8")}>{md.title}</span></div>
<div className="mgr"><section style={css("display:flex;flex-direction:column;gap:18px;min-width:0")}><span className="spl mh">{md.l.issue}</span>
<div className="mkv"><span><span className="spl">{md.l.sev}</span><span className="mpill" style={css(md.sevSty)}>{md.sev}</span></span><span><span className="spl">{md.l.scope}</span><span className="mv" style={css("display:flex;align-items:center;gap:8px")}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F08A8F" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={md.scopeD}></path></svg>{md.scope}</span></span>
<span><span className="spl">{md.l.region}</span><span className="mv">{md.region}</span></span><span><span className="spl">{md.l.camp}</span><span className="mv">{md.camp}</span></span><span><span className="spl">{md.l.tent}</span><span className="mv" style={css("color:#F08A8F")}>{md.tent}</span></span><span><span className="spl">{md.l.sla}</span><span className="mv"><span style={css(md.slaSty)}>{md.elapsed}</span> / {md.sla}</span></span></div>
<span className="cb" aria-hidden="true"><i style={css(md.barSty)}></i></span>
<div style={css("display:flex;flex-direction:column;gap:6px")}><span className="spl">{md.l.sum}</span><p style={css("font-size:14px;line-height:22px;color:#CBD5E1")}>{md.summary}</p></div></section>
<i className="mdv" aria-hidden="true"></i>
<section style={css("display:flex;flex-direction:column;gap:18px;min-width:0")}><span className="spl mh">{md.l.contr}</span>
<div style={css("display:flex;align-items:center;gap:16px")}><span style={css("width:52px;height:52px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.06);font-size:15px;font-weight:600;color:#E2E8F0")}>{md.cini}</span><span style={css("display:flex;flex-direction:column;gap:4px;min-width:0")}><span style={css("font-size:20px;font-weight:500;color:#F8FAFC")}>{md.contractor}</span><span className="cap">{md.trade}</span></span></div>
<div className="mkv" style={css("grid-template-columns:repeat(3,minmax(0,1fr))")}><span><span className="spl">{md.l.faults}</span><span className="mv" style={css("font-size:26px;font-weight:300")}>{md.faults}</span></span><span><span className="spl">{md.l.crit}</span><span className="mv" style={css("font-size:26px;font-weight:300;color:#F08A8F")}>{md.crit}</span></span><span><span className="spl">{md.l.camps}</span><span className="mv" style={css("font-size:26px;font-weight:300")}>{md.camps}</span></span></div>
<div className="mkv" style={css("grid-template-columns:minmax(0,1fr)")}><span><span className="spl">{md.l.esc}</span><span className="mv" style={css(md.escSty)}>{md.esc}</span></span><span><span className="spl">{md.l.open}</span><span className="mv">{md.tents}</span></span><span><span className="spl">{md.l.where}</span><span className="mv" style={css("font-size:13px;line-height:20px;color:#CBD5E1")}>{md.campList}</span></span></div></section></div>
<div style={css("display:flex;justify-content:flex-end;align-items:center;gap:12px;margin-top:26px")}><span className="cap" style={css("margin-inline-end:auto")}>{md.l.esck}</span><button type="button" className="mbt" onClick={md.locate}>{md.l.locate}</button><button type="button" className="mbt p" onClick={md.close}>{md.l.close}</button></div>
</div></div></>)}<div style={css("height:100%;display:flex;flex-direction:column")}>
<header style={css("position:relative;height:56px;flex:none;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:0 24px;border-bottom:1px solid rgba(255,255,255,.06);background:#0A0F1C;z-index:40")}><span style={css("font-size:17px;font-weight:800;letter-spacing:.2em")}>HAJJ 360</span><nav aria-label="Global quick navigation" style={css("display:flex;align-items:center;gap:6px")}><div className={dsCls} onMouseLeave={dsLeave}><button type="button" className="dsb" aria-haspopup="true" aria-expanded={dsExp} aria-label={dsT.switcher} title={dsT.switcher} onClick={dsToggle}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"></path></svg></button><div className="dsp" role="menu" aria-label={dsT.switcher}><span className="dst">{dsT.title}</span>{dashItems.map((dsh: any, _i: number) => (<Fragment key={_i}><a role="menuitem" href="#" onClick={(e: MouseEvent) => { e.preventDefault(); onNavigate && onNavigate(dsh.id); }} className={dsh.cls} aria-current={dsh.cur}><span className="dsn">{dsh.n}</span><span className="dsx"><span className="dsl">{dsh.label}</span><span className="dss">{dsh.sub}</span></span></a></Fragment>))}</div></div>{navRest.map((n: any, _i: number) => (<Fragment key={_i}><a href="#" onClick={noNav} aria-label={n.label} title={n.label} style={css(n.sty)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={n.d}></path></svg></a></Fragment>))}</nav><i className="hscan" aria-hidden="true"></i><div style={css("display:flex;align-items:center;gap:18px;justify-self:end")}><span className="dot" role="img" aria-label={t.live} style={css("width:10px;height:10px;background:#46B98D;animation:d2-pulse 3.2s infinite")}></span><button type="button" onClick={toggleLang} aria-label={t.langLabel} title={t.langLabel} style={css("display:flex;align-items:center;gap:8px;min-height:36px;padding:0 12px;border:0;border-radius:999px;background:rgba(255,255,255,.04);cursor:pointer;font-weight:600;font-size:13px;line-height:16px;font-family:inherit;transition:background .2s")}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={css("flex:none")}><path d="M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"></path></svg><span style={css(enSty)}>EN</span><span style={css("width:1px;height:14px;background:rgba(255,255,255,.18)")}></span><span style={css(arSty)}>عربي</span></button>{profileNode}</div></header>
<div style={css("flex:1;min-height:0;padding:8px;display:grid;grid-template-columns:minmax(0,1fr) 470px;gap:8px")}>
<section className="card" onMouseEnter={hEnter} onMouseLeave={hLeave} aria-label={t.sceneTitle} style={css("display:flex;flex-direction:column;padding:6px 6px 6px;min-width:0;overflow:hidden")}><i className="bk" aria-hidden="true"></i>
<div style={css("display:flex;justify-content:space-between;align-items:center;gap:16px;flex:none;position:relative;z-index:2;padding:2px 8px 0")}>
<h2 className="h2">{t.sceneTitle}</h2>
<div className="rgw" role="group" aria-label={t.sbarLbl}>{hb.items.map((it: any, _i: number) => (<Fragment key={_i}><button type="button" className={it.cls} style={css(it.sty)} title={it.title} onClick={it.on}><span>{it.label}</span><b className="tn" style={css(it.pSty)}>{it.sub}</b></button></Fragment>))}</div></div>
<div style={css("position:relative;flex:1;min-height:0;margin-top:6px")}><div style={css("position:absolute;inset:0;border-radius:6px;overflow:hidden;background:radial-gradient(120% 95% at 50% 55%,#0F1826 0%,#0A0E15 72%)")}><canvas ref={setCanvas} role="img" aria-label={t.glAria} style={css("position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab")}></canvas>
<div aria-hidden="true" style={css("position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 30px 2px rgba(10,14,21,.65);border-radius:6px")}></div>
{hb.noArafat && (<><div style={css("position:absolute;inset:0;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:radial-gradient(120% 95% at 50% 55%,#0F1826 0%,#0A0E15 72%)")}><span style={css("font-size:22px;font-weight:300;color:#E2E8F0")}>{t.minaNone}</span><span className="cap" style={css("font-size:13px")}>{t.minaHint}</span></div></>)}{glFail && (<><div style={css("position:absolute;inset:0;display:flex;align-items:center;justify-content:center")}><span className="cap" style={css("font-size:14px")}>{t.glFail}</span></div></>)}
<div role="group" aria-label={t.presets} style={css("position:absolute;top:14px;inset-inline-start:14px;z-index:3;display:flex;align-items:center;gap:1px;padding:3px;border-radius:999px;background:rgba(10,14,21,.42);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 0 0 1px rgba(255,255,255,.08)")}>{modeBtns.map((mb: any, _i: number) => (<Fragment key={_i}><button type="button" className="pbtn" aria-pressed={mb.cur} title={mb.label} onClick={mb.on} style={css(mb.sty)}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={css("flex:none")}><path d={mb.d}></path></svg><span>{mb.label}</span></button></Fragment>))}</div>
<button type="button" className="sld" onClick={slideToggle} aria-label={slide.aria} style={css("position:absolute;top:14px;inset-inline-end:14px;z-index:3")}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4AB5D4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mir"><path d={slide.icon}></path></svg><span className="sdl">{slide.label}</span><span className="sdc">{slide.count}</span><span className="stks" aria-hidden="true">{slideTicks.map((sk: any, _i: number) => (<Fragment key={_i}><i className={sk.cls}></i></Fragment>))}</span></button>
{hb.arafat && (<><div className="zgs" role="group" aria-label={t.regionsLbl} style={css("position:absolute;inset-inline-end:0;bottom:30px;z-index:2")}>{zones.map((zn: any, _i: number) => (<Fragment key={_i}><button type="button" className={zn.cls} onClick={zn.on} aria-label={zn.name}><svg width="46" height="46" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="2"></circle><circle cx="20" cy="20" r="16" fill="none" stroke={zn.col} strokeWidth="2" strokeLinecap="round" strokeDasharray={zn.dash} transform="rotate(-90 20 20)" pathLength="100"></circle></svg><span className="tn zp" style={css(zn.tick)}>{zn.pct}</span><span className="cap zn">{zn.name}</span></button></Fragment>))}</div></>)}
<div style={css("position:absolute;inset-inline-start:0;bottom:0;display:flex;align-items:center;gap:22px;z-index:2")}>{legend.map((lg: any, _i: number) => (<Fragment key={_i}><span className="cap" style={css("display:flex;align-items:center;gap:8px;font-size:12px")}><svg width="16" height="16" viewBox="0 0 24 24" fill={lg.fill} stroke={lg.col} strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M3 20L12 5l9 15H3z"></path></svg>{lg.label}</span></Fragment>))}</div>
<div className="cap" style={css("position:absolute;inset-inline-end:0;bottom:0;z-index:2;font-size:12px")}>{reg.stats}</div></div></div></section>
<div style={css("display:flex;flex-direction:column;gap:16px;min-width:0;min-height:0")} onMouseEnter={hEnter} onMouseLeave={hLeave}>
<section aria-label={campsHead.title} style={css("flex:none;display:flex;flex-direction:column;gap:10px")}><div style={css("display:flex;justify-content:space-between;align-items:center;padding:0 4px;min-height:22px")}><span className="spl">{campsHead.title} <span style={css("color:#64748B;margin:0 4px")}>·</span> <span style={css("color:#E2E8F0")}>{campsHead.region}</span></span><span style={css("display:flex;align-items:center;gap:12px")}>{campsHead.showCar && (<><span style={css("display:flex;align-items:center;gap:8px")}><button type="button" className="cst" onClick={campsHead.prev} aria-label={campsHead.lblPrev}><svg className="mir" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"></path></svg></button><span style={css("display:flex;gap:4px;align-items:center")}>{campsHead.dots.map((dt: any, _i: number) => (<Fragment key={_i}><button type="button" className={dt.cls} onClick={dt.on} aria-label={campsHead.step}></button></Fragment>))}</span><button type="button" className="cst" onClick={campsHead.next} aria-label={campsHead.lblNext}><svg className="mir" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"></path></svg></button></span></>)}<span className="tn" style={css(`font-size:12px;font-weight:600;${campsHead.avgSty}`)}>{campsHead.avg}</span></span></div>
<div className="car"><div className="ctr" style={css(campsHead.trk)}>{campCards.map((kc: any, _i: number) => (<Fragment key={_i}><button type="button" className={kc.cls} aria-pressed={kc.press} aria-label={kc.aria} onClick={kc.on}><span className="kl" style={css(kc.levSty)}><i className="dot" aria-hidden="true" style={css(`width:6px;height:6px;${kc.levDot}`)}></i><span className="kn" style={css("color:#CBD5E1")}>{kc.name}</span><span style={css("color:#64748B")}>·</span><span>{kc.lev}</span></span><span className="cap" style={css(`font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;margin-top:-6px;${kc.regSty}`)}>{kc.reg}</span><span className="kr"><svg width="84" height="84" viewBox="0 0 64 64" aria-hidden="true" style={css("position:absolute;inset:0")}><circle cx="32" cy="32" r="27" fill="none" stroke="rgba(255,255,255,.09)" strokeWidth="3"></circle><circle className="kar" cx="32" cy="32" r="27" fill="none" strokeWidth="3" strokeLinecap="round" transform="rotate(-90 32 32)" style={css(kc.ringSty)}></circle></svg><span className="kp tn">{kc.pct}<small>{kc.pu}</small></span></span><span className="kct tn">{kc.tentsTxt}</span></button></Fragment>))}</div></div></section>
<section className="card crim" role="button" tabIndex="0" aria-haspopup="dialog" onClick={openCur} onKeyDown={keyCur} aria-label={t.critTitle} style={css(`${cSty};height:408px;flex:none`)}><i className="bk" aria-hidden="true" style={css("--bk:rgba(240,138,143,.5)")}></i><i className="ssl"></i>
<div className={fCls} style={css("height:100%;display:flex;flex-direction:column;padding:24px 28px 22px;gap:0;position:relative")}>
<div className="fld" style={css("--i:0;display:flex;justify-content:space-between;align-items:center;height:28px")}><span style={css("display:flex;align-items:center;gap:10px")}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#E45A5F" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM12 8v5M12 16v.5"></path></svg><span className="spl" style={css("color:#F08A8F")}>{t.critical}</span></span>
<span style={css("display:flex;align-items:center;gap:12px")}><span className="spl" style={css("letter-spacing:.08em")}>{pgCount}</span><span style={css("display:flex;align-items:center;gap:6px")}>{pager.map((pg: any, _i: number) => (<Fragment key={_i}><button type="button" aria-label={pg.label} aria-current={pg.cur} onClick={pg.on} style={css(pg.sty)}></button></Fragment>))}</span></span></div>
<div className="fld" style={css("--i:1;margin-top:14px;display:flex;flex-direction:column;gap:4px")}><span style={css("display:flex;align-items:center;justify-content:space-between;gap:12px")}><span style={css("font-size:48px;line-height:54px;font-weight:300;letter-spacing:-.02em;color:#F8FAFC")}>{cur.tent}</span><span className="alert"><i className="dot" style={css("width:6px;height:6px;background:#E45A5F;animation:d2-flp 2.2s ease-in-out infinite")}></i>{cur.alert}</span></span><span style={css("font-size:15px;line-height:22px;color:#D5DCE8")}>{cur.fault}</span></div>
<div className="fld" style={css("--i:2;margin-top:18px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:18px;padding:14px 0;border-top:1px solid rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.08)")}>
<span style={css("display:flex;flex-direction:column;gap:5px;min-width:0")}><span className="spl">{t.region}</span><span style={css("font-size:15px;font-weight:500;color:#F1F5F9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis")}>{reg.name}</span></span>
<span style={css("display:flex;flex-direction:column;gap:5px;min-width:0")}><span className="spl">{t.camp}</span><span style={css("font-size:15px;font-weight:500;color:#F1F5F9")}>{reg.camp}</span></span>
<span style={css("display:flex;flex-direction:column;gap:5px;min-width:0")}><span className="spl">{t.tent}</span><span style={css("font-size:15px;font-weight:500;color:#F08A8F")}>{cur.tent}</span></span></div>
<div className="fld" style={css("--i:3;margin-top:18px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:18px")}><span style={css("display:flex;align-items:center;gap:12px;min-width:0")}><span style={css("width:40px;height:40px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;background:rgba(228,90,95,.1);box-shadow:inset 0 0 0 1px rgba(228,90,95,.35)")}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F08A8F" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={cur.scopeD}></path></svg></span><span style={css("display:flex;flex-direction:column;gap:3px;min-width:0")}><span className="spl">{t.scope}</span><span style={css("font-size:16px;line-height:22px;font-weight:500;color:#F8FAFC;white-space:nowrap;overflow:hidden;text-overflow:ellipsis")}>{cur.scope}</span></span></span>
<span style={css("display:flex;align-items:center;gap:12px;min-width:0")}><span style={css("width:40px;height:40px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.06);font-size:13px;font-weight:600;color:#E2E8F0")}>{cur.cini}</span><span style={css("display:flex;flex-direction:column;gap:3px;min-width:0")}><span className="spl">{t.contractor}</span><span style={css("font-size:16px;line-height:22px;font-weight:500;color:#F8FAFC;white-space:nowrap;overflow:hidden;text-overflow:ellipsis")}>{cur.contractor}</span></span></span></div>
<div className="fld" style={css("--i:5;margin-top:auto;display:flex;flex-direction:column;gap:10px")}><span className="cb" aria-hidden="true"><i style={css(cur.barSty)}></i></span><span style={css("display:flex;justify-content:space-between;align-items:baseline;gap:12px")}><span className="cap" style={css("font-size:13px")}><span className="spl" style={css("margin-inline-end:8px")}>{t.elapsed}</span><span style={css("color:#F1F5F9;font-weight:500")}>{cur.elapsed}</span></span><span style={css("font-size:13px;font-weight:500;color:#F08A8F")}>{cur.sla}</span></span></div>
</div></section>
<section className="card" aria-label={t.consTitle} style={css("flex:1;min-height:0;padding:22px 20px 16px;display:flex;flex-direction:column;overflow:hidden")}><div style={css("display:flex;justify-content:space-between;align-items:baseline;padding:0 14px 10px;flex:none")}><h2 className="h2">{t.consTitle}</h2><span className="cap" style={css("display:flex;gap:18px")}><span>{t.colIssues}</span><span style={css("color:#F08A8F")}>{t.colCrit}</span></span></div>
<ul style={css("display:flex;flex-direction:column;flex:1;min-height:0")}>{cons.map((cn: any, _i: number) => (<Fragment key={_i}><li className={cn.cls} role="button" tabIndex="0" onClick={cn.on} aria-haspopup="dialog"><span style={css("width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.06);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;color:#CBD5E1")}>{cn.ini}</span><span style={css("display:flex;flex-direction:column;gap:5px;min-width:0")}><span style={css("font-size:15px;line-height:20px;font-weight:500;color:#F1F5F9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis")}>{cn.name}</span><span className="cap" style={css("white-space:nowrap;overflow:hidden;text-overflow:ellipsis")}>{cn.scopes} · {cn.tents}</span><span className="cb"><i style={css(cn.barSty)}></i></span></span><span style={css("display:flex;align-items:baseline;gap:22px;font-size:22px;font-weight:300;color:#F1F5F9")}><span>{cn.issues}</span><span style={css("color:#F08A8F;min-width:20px;text-align:end")}>{cn.crit}</span></span></li></Fragment>))}</ul></section>
</div></div></div></div>

      </div>
    </div>
  );
}

export default Dashboard2;
