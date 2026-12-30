// @ts-nocheck
/** Pieces shared by the Main Board and the Personnel Spotlight. Styles are in mainBoard.css. */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Soft } from '../../shell/Soft';
import './mainBoard.css';

export const ICON = {
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  filter: 'M4 5h16l-6 7.5V19l-4-2v-4.5L4 5z',
  upload: 'M12 16V5M7 10l5-5 5 5M5 20h14',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  chevron: 'M9 6l6 6-6 6',
  sort: 'M4 7h12M4 12h8M4 17h4M18 9v9M15 15l3 3 3-3',
  alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  send: 'M5 12h14M13 6l6 6-6 6',
  prev: 'M15 6l-6 6 6 6',
  pause: 'M9 6v12M15 6v12',
  play: 'M8 5l11 7-11 7V5z',
  phone: 'M21 16.500v3a1.500 1.500 0 01-1.700 1.500A17 17 0 013 4.700 1.500 1.500 0 014.500 3h3l1.500 4-2 1.500a13 13 0 006.500 6.500l1.500-2 4 1.500z',
};

export const tint = (c: string) => ({ '--c': c }) as any;

export function Icon({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function Status({ col, children }: any) {
  return <span className="mbst" style={{ color: col }}><i />{children}</span>;
}

/** Shows a popup over the whole screen, wherever it was opened from. */
export function Over({ children }: any) {
  const [root, setRoot] = useState<Element | null>(null);
  useEffect(() => { setRoot(document.querySelector('.tkroot')); }, []);
  return root && createPortal(<Soft>{children}</Soft>, root);
}

/** Modal shell: closes on Escape, backdrop or X, keeps Tab inside and gives focus back. */
export function Popup({ label, col = '#38BDF8', wide, head, onClose, children }: any) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus();
    // Another popup may have opened from this one and hold the focus by now.
    return () => { if (document.activeElement === document.body) from?.focus?.(); };
  }, []);
  const onKey = (e: any) => {
    if (e.key === 'Escape') onClose();
    if (e.key !== 'Tab') return;
    const f = [...box.current!.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input,select')];
    const first = document.activeElement === f[0] || document.activeElement === box.current;
    if (e.shiftKey ? first : document.activeElement === f[f.length - 1]) {
      e.preventDefault();
      f[e.shiftKey ? f.length - 1 : 0].focus();
    }
  };
  return (
    <div className="mbp" style={tint(col)} onKeyDown={onKey}>
      <div className="mbpb" onClick={onClose} />
      <div className={`mbpc${wide ? ' wide' : ''}`} ref={box} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        <div className="mbph">
          {head}
          <button type="button" className="mbx" aria-label="Close" onClick={onClose}><Icon d={ICON.close} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Filters({ groups, onClose, label = 'Filter tasks' }: any) {
  return (
    <>
      <div className="mbfb" onClick={onClose} />
      <div className="mbfm" role="dialog" aria-label={label}>
        {groups.map((g: any) => (
          <div key={g.label} role="group" aria-label={g.label}>
            <span className="mblb">{g.label}</span>
            <div className="mbfo">{g.opts.map((o: any) => <button key={o.label} type="button" className={o.on ? 'on' : ''} aria-pressed={o.on} onClick={o.go}>{o.label}</button>)}</div>
          </div>
        ))}
      </div>
    </>
  );
}

export function Row({ r, hideStatus }: any) {
  return (
    <button type="button" className="mbr" style={tint(r.col)} onClick={r.open} aria-haspopup="dialog">
      <span className="mbrx">
        <b>{r.title}{r.crit && <span className="mbcr" role="img" aria-label="Critical priority" title="Critical priority"><Icon d={ICON.alert} size={16} /></span>}</b>
        <span className="mbrs">{!hideStatus && <Status col={r.col}>{r.st}</Status>}<span>{r.loc}</span></span>
      </span>
      {r.left && <span className={`mbdue${r.ovd ? ' ov' : ''}`}>{r.left}</span>}
      <Icon d={ICON.chevron} />
      <span className="mbbar" role="img" aria-label={`${r.pr}% complete`} title={`${r.pr}% complete`}><i style={{ width: `${r.pr}%` }} /></span>
    </button>
  );
}

export function Column({ c }: any) {
  return (
    <section className="mbc" aria-label={c.label} style={tint(c.col)}>
      <header>
        <h2>{c.label}</h2>
        <span>{c.n}</span>
        <button type="button" className={c.byStatus ? 'on' : ''} aria-pressed={c.byStatus} aria-label={`Sort ${c.label} by status`} onClick={c.toggle}><Icon d={ICON.sort} size={16} />Sort by status</button>
      </header>
      <div className="mbl" key={String(c.byStatus)}>
        {c.groups.map((g: any) => (
          <div key={g.st} role="group" aria-label={g.st || c.label}>
            {g.st && <h3 style={{ color: g.col }}>{g.st}<span>{g.rows.length}</span></h3>}
            {g.rows.map((r: any) => <Row key={r.id} r={r} hideStatus={!!g.st} />)}
          </div>
        ))}
        {!c.n && <p className="mbem">No tasks to show</p>}
      </div>
    </section>
  );
}

export function Facts({ rows }: any) {
  return <dl className="mbdl">{rows.map((f: any) => <div key={f[0]}><dt>{f[0]}</dt><dd style={f[2] ? { color: f[2] } : undefined}>{f[1]}</dd></div>)}</dl>;
}
