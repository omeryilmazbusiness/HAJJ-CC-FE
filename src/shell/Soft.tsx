/** Soft openings and closings, the same on every screen. The movement itself is in soft.css. */
import { createContext, startTransition, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { RadarLoader } from '../components/RadarLoader';
import './soft.css';

/** Milliseconds until something that closes is gone, and until a screen makes room for the next; as in soft.css. */
const CLOSE = 300, SWITCH = 200;
/** Milliseconds after which a window has opened, so that heavy work does not make it stutter. */
export const OPENED = 380;
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const Leaving = createContext(false);
/** Whether the window around is closing: time to stop what moves in it. */
export const useLeaving = () => useContext(Leaving);

const Layer = ({ leaving, children }: { leaving: boolean; children: ReactNode }) => (
  <div className="soft" data-leaving={leaving || undefined} inert={leaving}><Leaving.Provider value={leaving}>{children}</Leaving.Provider></div>
);

/** Shows a window or a menu. When `children` become empty, the last ones stay until they have closed. */
export function Soft({ children }: { children: ReactNode }) {
  const on = !!children, last = useRef<ReactNode>(null), [here, setHere] = useState(on);
  if (on && !here) setHere(true);
  useLayoutEffect(() => { if (on) last.current = children; });
  useEffect(() => {
    if (on || !here) return;
    const id = window.setTimeout(() => { last.current = null; setHere(false); }, still() ? 0 : CLOSE);
    return () => window.clearTimeout(id);
  }, [on, here]);
  // eslint-disable-next-line react-hooks/refs
  return on || here ? <Layer leaving={!on}>{on ? children : last.current}</Layer> : null;
}

/** Changes from one screen to another: the first fades away, then the next one comes in. `id` names the screen. `load`: the next one may still have to be loaded, the small radar shows meanwhile. */
export function Switch({ id, load = false, children }: { id: string; load?: boolean; children: ReactNode }) {
  const [shown, setShown] = useState(id), last = useRef<ReactNode>(null), same = shown === id;
  useLayoutEffect(() => { if (same) last.current = children; });
  useEffect(() => {
    if (same) return;
    const show = () => setShown(id);
    // A transition keeps the empty place until the next screen is ready to paint.
    const t = window.setTimeout(() => (load ? startTransition(show) : show()), still() ? 0 : SWITCH);
    return () => window.clearTimeout(t);
  }, [same, id, load]);
  // eslint-disable-next-line react-hooks/refs
  return <><Layer key={shown} leaving={!same}>{same ? children : last.current}</Layer>{load && <Soft>{!same && <div className="radar-pass"><RadarLoader /></div>}</Soft>}</>;
}
