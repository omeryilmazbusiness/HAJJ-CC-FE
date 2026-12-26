import { useLayoutEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import './dc.css';

const W = 1920;
const H = 1080;
const fit = () => Math.min(window.innerWidth / W, window.innerHeight / H);

/** Fixed 1920x1080 design stage scaled to the viewport; also delegates `a[data-nav]` clicks (one listener for the whole screen). */
export function Stage({ className, onNavigate, children }: { className: string; onNavigate?: (t: string) => void; children: ReactNode }) {
  const [scale, setScale] = useState(fit);
  useLayoutEffect(() => {
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setScale(fit())); };
    window.addEventListener('resize', on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', on); };
  }, []);
  const click = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a');
    if (!a) return;
    const nav = a.getAttribute('data-nav');
    if (a.getAttribute('href') === '#' || nav) e.preventDefault();
    if (nav && onNavigate) onNavigate(nav);
  };
  const ox = (window.innerWidth - W * scale) / 2;
  const oy = (window.innerHeight - H * scale) / 2;
  return (
    <div className={`dcs ${className}`} onClick={click}>
      <div className="dcs-stage" style={{ transform: `translate(${ox}px, ${oy}px) scale(${scale})`, '--fit': scale } as CSSProperties}>
        {children}
      </div>
    </div>
  );
}
