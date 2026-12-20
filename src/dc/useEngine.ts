import { useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import type { DCLogic } from './DCLogic';

/** Owns one engine instance per mounted screen: re-renders on setState, starts/stops its timers, frees it on unmount. */
export function useEngine<T extends DCLogic>(make: () => T): T {
  const [, rerender] = useReducer((n: number) => (n + 1) | 0, 0);
  const ref = useRef<T | null>(null);
  if (!ref.current) ref.current = make();
  const eng = ref.current;
  useLayoutEffect(() => {
    eng._l = rerender;
    return () => { eng._l = null; };
  }, [eng]);
  useEffect(() => {
    eng.start();
    return () => { eng.stop(); eng.componentWillUnmount(); };
  }, [eng]);
  return eng;
}
