/** The words over the welcome film. They follow the clock of the film, not a clock of their own. */
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { COUNTRIES, type Words } from '../screens/site/data';
import { CUT, FACTS, mix, smooth, span, within, type Hud } from './film';
import { FROM, onGlobe, type Orbit } from './orbit';

const TAPE = Array.from({ length: 49 }, (_, i) => (i * 10 + 300) % 360);
const ZERO: Record<number, string> = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
export interface Teller { tell: (t: number, hud: Hud | null, flash: number, orbit: Orbit) => void }

export function FilmText({ w, teller }: { w: Words; teller: RefObject<Teller | null> }) {
  const { T, X, n } = w, box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const q = (k: string) => box.current!.querySelector<HTMLElement>(`[data-k="${k}"]`)!, all = Object.fromEntries(['flash', 'way', 'arafat', 'mina', 'w1', 'w2', 'w3', 'title', 'hud', 'tape', 'alt', 'np', 'na', 'nm'].map((k) => [k, q(k)])), lands = [...box.current!.querySelectorAll<HTMLElement>('.wf-land')], root = box.current!;
    /** A line comes out of a blur while its letters draw together, and leaves the same way. */
    const line = (el: HTMLElement, t: number, a: number, b: number, rise = .7) => {
      const on = within(t, a, b, rise, .35), k = 1 - (1 - span(t, a, a + rise * 2.4)) ** 3; el.style.opacity = on.toFixed(3); el.style.visibility = on > 0 ? 'visible' : 'hidden';
      el.style.setProperty('--k', k.toFixed(4)); el.style.setProperty('--b', `${((1 - on) * 14).toFixed(1)}px`); el.style.setProperty('--z', mix(1, 1.035, span(t, a, b)).toFixed(4));
    };
    const count = (el: HTMLElement, to: number, k: number) => { el.textContent = n(Math.round(to * (1 - (1 - k) ** 3))); };
    teller.current = { tell: (t, hud, flash, orbit) => {
      root.style.setProperty('--bar', (smooth(span(t, 0, .01)) * (1 - smooth(span(t, CUT.title + 2.6, CUT.title + 3.8)))).toFixed(3));
      all.flash.style.opacity = Math.min(1, flash).toFixed(3);
      line(all.way, t, CUT.globe + 2.1, CUT.globe + 6.3); count(all.np, FACTS.pilgrims, span(t, CUT.globe + 2.1, CUT.globe + 4.6));
      line(all.arafat, t, CUT.arafat + 1.5, CUT.mina); count(all.na, FACTS.arafat, span(t, CUT.arafat + 1.7, CUT.arafat + 4));
      line(all.mina, t, CUT.mina + .5, CUT.gate - .1); count(all.nm, FACTS.mina, span(t, CUT.mina + .7, CUT.mina + 2.6));
      line(all.w1, t, CUT.gate + .12, CUT.lane, .3); line(all.w2, t, CUT.lane + .12, CUT.tent, .3); line(all.w3, t, CUT.tent + .12, CUT.title - .05, .3);
      line(all.title, t, CUT.title + 2.3, 1e6, 1.1);
      const on = hud?.on ?? 0; all.hud.style.opacity = on.toFixed(3); if (hud && on) { all.tape.style.transform = `translateX(${(-(hud.yaw + 60) * 7 + 320).toFixed(1)}px)`; all.alt.textContent = `${n(Math.round(hud.alt))} ${T('m', 'م')}`; }
      const u = t - CUT.globe; lands.forEach((el, i) => { const p = onGlobe(...FROM[i], 1.01), v = u > 1.6 && u < 6 && orbit.faces(p) ? orbit.project(p) : null, a = within(u, 2 + i * .12, 5.7, .4, .3); el.style.visibility = v && a > 0 ? 'visible' : 'hidden'; if (v) { el.style.opacity = a.toFixed(3); el.style.transform = `translate(${v[0].toFixed(1)}px,${v[1].toFixed(1)}px)`; } });
    } };
    return () => { teller.current = null; };
  }, [n, T, teller]);
  return (
    <div className="wf" ref={box}>
      {COUNTRIES.map((c, i) => <span className={`wf-land s${i}`} key={c.key}><i /><b>{X(c.name).split(',')[0]}</b></span>)}
      <div className="wf-t left" data-k="way"><strong data-k="np" /><span>{T('pilgrims from eight countries', 'حاج من ثماني دول')}</span></div>
      <div className="wf-t low" data-k="arafat"><em>{T('ARAFAT', 'عرفات')}</em><span><b data-k="na" /> {T('tents', 'خيمة')}</span></div>
      <div className="wf-t low" data-k="mina"><em>{T('MINA', 'منى')}</em><span><b data-k="nm" /> {T('tents', 'خيمة')}</span></div>
      <p className="wf-w" data-k="w1">{T('Every camp.', 'كل مخيم.')}</p><p className="wf-w" data-k="w2">{T('Every tent.', 'كل خيمة.')}</p><p className="wf-w" data-k="w3">{T('Every bed.', 'كل سرير.')}</p>
      <div className="wf-end" data-k="title"><p>{T('Hajj Command Center', 'مركز قيادة الحج')}</p></div>
      <div className="wf-hud" data-k="hud" dir="ltr" aria-hidden="true"><div className="wf-win"><div className="wf-tape" data-k="tape">{TAPE.map((d, i) => <span key={i} className={d % 30 ? '' : 'big'}>{d % 30 ? '' : ZERO[d] ?? d}</span>)}</div></div><b data-k="alt" /></div>
      <div className="wf-flash" data-k="flash" /><div className="wf-bar" /><div className="wf-bar b" />
    </div>
  );
}
