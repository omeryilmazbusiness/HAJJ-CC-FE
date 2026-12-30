/** Small things that the screens with the camp map share. */
import { useEffect, useRef, type CSSProperties, type RefObject } from 'react';

const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
export { still } from '../../shell/settings/store';
export const tint = (v: string) => ({ '--c': v }) as CSSProperties;
export const put = (el: HTMLElement | SVGElement | null, p: readonly number[] | null) => { if (!el) return; el.style.visibility = p ? 'visible' : 'hidden'; if (p) el.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; };
export const Icon = ({ d, size = 18 }: { d: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

/** Holding arrow keys moves a scene, without clicking the scene first. */
export function useKeys(target: RefObject<{ steer(x: number, y: number): void } | null>, on: boolean) {
  useEffect(() => {
    if (!on) return;
    const held = new Set<string>(), go = () => { let x = 0, y = 0; held.forEach((k) => { x += ARROWS[k][0]; y += ARROWS[k][1]; }); target.current?.steer(x, y); };
    const down = (e: KeyboardEvent) => { if (!ARROWS[e.key] || (e.target as HTMLElement).closest?.('[role=menu]')) return; e.preventDefault(); held.add(e.key); go(); }, up = (e: KeyboardEvent) => { if (held.delete(e.key)) go(); }, drop = () => { held.clear(); go(); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', drop);
    return () => { drop(); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', drop); };
  }, [target, on]);
}

/** A window over the map: takes the focus, keeps Tab inside, closes on Escape and gives the focus back. Put the ref on the window. */
export function useDialog(onClose: () => void) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      const all = [...box.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')], i = all.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      all[(i + (e.shiftKey ? (i < 0 ? 0 : -1) : 1) + all.length) % all.length].focus();
    };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); from?.focus?.(); };
  }, [onClose]);
  return box;
}
