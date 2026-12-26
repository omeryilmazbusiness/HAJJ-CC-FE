import { useEffect, useRef } from 'react';

/** Closes a list or a calendar on a press outside of it and on Escape. */
export function useAway(open: boolean, close: () => void) {
  const box = useRef<HTMLDivElement>(null), then = useRef(close);
  useEffect(() => { then.current = close; });
  useEffect(() => {
    if (!open) return;
    const press = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) then.current(); }, key = (e: KeyboardEvent) => { if (e.key === 'Escape') then.current(); };
    addEventListener('pointerdown', press); addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', press); removeEventListener('keydown', key); };
  }, [open]);
  return box;
}
