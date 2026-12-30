/** The window behind "Pilgrim Satisfaction": how the pilgrims rated, what they miss, and which camps need help first. */
import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { GpmIcon } from '../shell/icons';
import type { View } from './viewModel';
import './satisfaction.css';

const Row = ({ w, good }: { w: number; good?: boolean }) => <i className="bar" aria-hidden="true"><i style={{ width: `${w}%`, background: good ? '#34D399' : '#F59E0B' }} /></i>;

export function Satisfaction({ v, onClose }: { v: View['sat']; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const from = document.activeElement as HTMLElement | null; box.current?.focus(); return () => from?.focus?.(); }, []);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    // The button that closes is the only one.
    if (e.key === 'Tab') { e.preventDefault(); box.current?.querySelector('button')?.focus(); }
  };
  return (
    <div className="pop sat" onKeyDown={onKey}>
      <div className="popbg" onClick={onClose} />
      <div className="popc" ref={box} role="dialog" aria-modal="true" aria-label={v.title} tabIndex={-1}>
        <header><h2><GpmIcon name="satisfaction" size={26} />{v.title}<span>{v.sector}</span></h2><small>{v.when}</small><button type="button" aria-label={v.close} onClick={onClose}><GpmIcon name="close" /></button></header>
        <div className="cols">
          <div>
            <div className="sum"><b>{v.v}<small>{v.u}</small></b><p>{v.count}<br />{v.mean}</p></div>
            <ul className="fcs">{v.faces.map((f) => <li key={f.icon}><GpmIcon name={f.icon} size={26} color={f.good ? '#34D399' : '#F59E0B'} /><span>{f.name}</span><Row w={f.w} good={f.good} /><b>{f.n}</b></li>)}</ul>
            <p className="how">{v.how}</p>
          </div>
          <div>
            <h3>{v.whyT}</h3>
            <ul className="fcs">{v.why.map((x) => <li key={x.id}><GpmIcon name={x.icon} size={24} color="#A5B4FC" /><span>{x.name}</span><Row w={x.w} /><b>{x.n}</b></li>)}</ul>
            {v.days.length > 0 && <><h3>{v.daysT}</h3><ol className="days">{v.days.map((d) => <li key={d.id} title={d.tip} aria-label={d.tip}><b>{d.p}</b><i style={{ '--h': d.h / 100 } as CSSProperties} /><small>{d.l}</small></li>)}</ol></>}
          </div>
          <div>
            <h3>{v.campsT}</h3>
            {v.camps.length ? <ul className="cmp">{v.camps.map((c) => <li key={c.id}>{c.flag ? <img src={c.flag} alt="" /> : <GpmIcon name="camp" size={24} />}<span><b>{c.name}</b><small>{[c.region, c.count, c.why].filter(Boolean).join(' · ')}</small></span><em style={{ color: c.p >= 80 ? '#34D399' : c.p >= 70 ? '#38BDF8' : '#F59E0B' }}>{c.pct}</em></li>)}</ul> : <p className="how">{v.none}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
