// @ts-nocheck
/* eslint-disable */
import { useEffect, useRef } from 'react';
import './contractor.css';
import { css } from '../../dashboard/css';
import { Stage } from '../../dc/Stage';
import { GpmHeader } from '../../shell/GpmHeader';
import { useEngine } from '../../dc/useEngine';
import type { ShellProps } from '../../dc/types';
import { ContractorCommandEngine } from './engine';

const PHONE = '+90 545 854 36 25';

function Icon({ d, size = 18, width = 2 }: { d: string; size?: number; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Detail popup, same look as the Tasks screen. Closes on Escape, backdrop or X, and gives focus back. */
function DetailPopup({ pop, t, onClose }: any) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => from?.focus?.();
  }, []);
  const onKey = (e: any) => {
    if (e.key === 'Escape') onClose();
    // The close button is the only control inside, so Tab stays on it.
    if (e.key === 'Tab') { e.preventDefault(); box.current?.querySelector('button')?.focus(); }
  };
  return (
    <div className="cp" style={{ '--c': pop.col } as any} onKeyDown={onKey}>
      <div className="cpbd" onClick={onClose} />
      <div className="cpc" ref={box} role="dialog" aria-modal="true" aria-label={pop.t} tabIndex={-1}>
        <i className="cpg" />
        <div className="cph">
          <span className="cpk"><i />{pop.kind}</span>
          {pop.id && <span className="cpid">{pop.id}</span>}
          <button type="button" className="cpx" aria-label={t.close} onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" /></button>
        </div>
        <h2 className="cpn">{pop.t}</h2>
        {pop.st && <span className="cst" style={css(`color:${pop.col}`)}><i />{pop.st}</span>}
        <dl className="cpd">
          {pop.dl.map((d: any) => <div key={d[0]} className={d[2] ? 'wide' : ''}><dt>{d[0]}</dt><dd>{d[1]}</dd></div>)}
        </dl>
        {pop.chain && (
          <div className="cpch">
            <span className="clb">{t.chainT}</span>
            <ol>{pop.chain.map((h: any) => <li key={h[0]}><i /><span>{h[0]}</span><b>{h[1]}</b></li>)}</ol>
          </div>
        )}
      </div>
    </div>
  );
}

function Ticker({ label, col, items }: any) {
  return (
    <div className="cmp">
      <span className="cml" style={css(`color:${col}`)}><i />{label}</span>
      <div className="cmv"><div className="cmt">{items.map((m: any, i: number) => <span key={i} className="cmi"><b>{m.b}</b>{m.t}</span>)}</div></div>
    </div>
  );
}

export function ContractorCommand(shell: ShellProps) {
  const eng = useEngine(() => new ContractorCommandEngine({ lang: shell.lang, onToggleLang: () => shell.onToggleLang() }));
  if (eng.state.lang !== undefined && eng.state.lang !== shell.lang) eng.state.lang = shell.lang;
  const { activeN, activeT, ann, bust, c, closePop, dir, fSecs, fSts, menuOpen, noRows, onExport, onQ, openProfile, pop, q, qas, qrD, rem, rootSty, rows, t, toast, toggleMenu } = eng.renderVals();
  return (
    <Stage className="sc-contractor" onNavigate={shell.onNavigate}>
      <div dir={dir} className={dir} style={css(rootSty)}>
        <GpmHeader {...shell} active="contractor" />
        <main className="cm">
          <aside className="cl" aria-label={t.rail}>
            <div className="cso">
              <label className="cs"><Icon d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" /><input type="text" value={q} placeholder={t.search} aria-label={t.search} onChange={onQ} /></label>
              <button type="button" className={`cfb${menuOpen ? ' on' : ''}`} aria-expanded={menuOpen} aria-label={t.filterT} title={t.filterT} onClick={toggleMenu}><Icon d="M4 5h16l-6 7.5V19l-4-2v-4.5L4 5z" size={20} />{activeN > 0 && <b>{activeT}</b>}</button>
              <button type="button" className="cfb" aria-label={t.exportT} title={t.exportT} onClick={onExport}><Icon d="M12 4v11M7 10l5 5 5-5M5 20h14" size={20} /></button>
            </div>
            {menuOpen && (
              <div className="cfp">
                {[[t.fSt, fSts], [t.fSec, fSecs]].map(([l, fs]: any) => (
                  <div key={l} role="group" aria-label={l}><span className="clb">{l}</span><div className="cfr">{fs.map((f: any) => <button key={f.t} type="button" className={`cq ${f.cls}`} aria-pressed={f.pr} onClick={f.on}>{f.t}</button>)}</div></div>
                ))}
              </div>
            )}
            <div className="cqs" role="group" aria-label={t.quick}>{qas.map((a: any) => <button key={a.t} type="button" className={a.cls} aria-pressed={a.pr} onClick={a.on}>{a.t}{a.n && <b>{a.n}</b>}</button>)}</div>
            <div className="crs">
              {rows.map((r: any) => (
                <button key={r.name} type="button" className={r.cls} aria-pressed={r.pr} onClick={r.on}>
                  <i className="cd" title={r.stT} style={css(`background:${r.col}`)} />
                  <span className="crx"><b>{r.name}</b><small>{r.spec}</small></span>
                  {r.ovd && <span className="cro" title={`${r.ovn} ${t.overdue}`} aria-label={`${r.ovn} ${t.overdue}`}><Icon d="M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z" size={14} />{r.ovn}</span>}
                </button>
              ))}
              {noRows && <p className="cem">{t.none}</p>}
            </div>
            <div className="cts" role="status">{toast}</div>
          </aside>

          <section className="cv" key={c.key} aria-label={c.name}>
            <div className="chh">
              <button type="button" className="cav" aria-label={`${t.details} · ${c.lead}`} onClick={openProfile} style={{ '--c': c.stCol } as any}>
                <svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="101" /><path className="arc" d="M224 120A104 104 0 0 1 120 224" /></svg>
                <img src={bust} alt="" />
              </button>
              <div className="cid">
                <span className="cst" style={css(`color:${c.stCol}`)}><i />{c.stT}</span>
                <h1>{c.lead}</h1>
                <p>{c.title}</p>
                <button type="button" className="cco" onClick={openProfile}>{c.co}<Icon d="M9 6l6 6-6 6" size={16} /></button>
              </div>
              <a className="cqr" href="tel:+905458543625" aria-label={`${t.qrScan} ${PHONE}`}>
                <svg className="cqk" viewBox="0 0 33 33" width="164" height="164" shapeRendering="crispEdges" aria-hidden="true"><rect width="33" height="33" fill="#0B1322" /><path d={qrD} fill="#7DD3FC" transform="translate(4 4)" /></svg>
                <span className="cqa"><Icon d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8a2 2 0 01-.5 2.1L8.1 9.9a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.8.7a2 2 0 011.7 2z" />{t.qrScan}</span>
                <span className="cqb" dir="ltr">{PHONE}</span>
              </a>
            </div>

            <div className="cms">{c.mets.map((m: any) => <div key={m.l}><span className="clb">{m.l}</span><b style={css(m.col === '#FB7185' ? 'color:#FB7185' : '')}>{m.v}<small>{m.u}</small></b><i className="cbr"><i style={css(`width:${m.w}%;background:${m.col}`)} /></i></div>)}</div>

            <div className="cls">
              {c.lists.map((l: any) => (
                <section key={l.t} aria-label={l.t} style={{ '--c': l.col } as any}>
                  <h2>{l.t}<span>{l.n}</span></h2>
                  <ul>
                    {l.rows.map((r: any, i: number) => (
                      <li key={i} style={css(`animation-delay:${80 + i * 45}ms`)}>
                        <button type="button" className="cw" aria-haspopup="dialog" onClick={r.on}>
                          <span className="cwx"><b>{r.t}</b><span className="cst" style={css(`color:${r.col}`)}><i />{r.st}</span></span>
                          <span className={`cwe${r.ov ? ' ov' : ''}`}>{r.end}</span>
                          <Icon d="M9 6l6 6-6 6" size={16} />
                        </button>
                      </li>
                    ))}
                  </ul>
                  {l.rows.length === 0 && <p className="cem">{t.empty}</p>}
                </section>
              ))}
            </div>
          </section>
        </main>
        <div className="cmq" role="region" aria-label={t.mqLbl}><Ticker label={t.rem} col="#38BDF8" items={rem} /><Ticker label={t.ann} col="#F59E0B" items={ann} /></div>
        {pop && <DetailPopup pop={pop} t={t} onClose={closePop} />}
      </div>
    </Stage>
  );
}

export default ContractorCommand;
