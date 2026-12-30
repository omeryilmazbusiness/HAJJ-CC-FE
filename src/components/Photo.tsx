/** The profile photo of a person or the logo of a firm wherever they are shown, and the buttons to change it. */
import { useRef, useState, type ReactNode } from 'react';
import { explain } from '../api/problems';

/** What stands in its place, such as the initials, is shown without a picture and when its address no longer works; `onGone` may then ask for a new one. */
export function Photo({ src, onGone, className, children }: { src?: string | null; onGone?: () => void; className?: string; children: ReactNode }) {
  const [gone, setGone] = useState('');
  return src && src !== gone ? <img src={src} alt="" className={className} draggable={false} referrerPolicy="no-referrer" onError={() => { setGone(src); onGone?.(); }} /> : <>{children}</>;
}

const WORDS = {
  photo: { add: ['Add photo', 'إضافة صورة'], change: ['Change photo', 'تغيير الصورة'], drop: ['Remove photo', 'إزالة الصورة'], lost: ['The photo was not changed. Try again.', 'لم تتغير الصورة. حاول مرة أخرى.'] },
  logo: { add: ['Add logo', 'إضافة شعار'], change: ['Change logo', 'تغيير الشعار'], drop: ['Remove logo', 'إزالة الشعار'], lost: ['The logo was not changed. Try again.', 'لم يتغير الشعار. حاول مرة أخرى.'] },
} as const;
/** Add or change, and remove. `onPick` returns the address of the new picture. */
export function PhotoButtons({ ar, of = 'photo', has, onPick, onDrop, onDone, onFault }: { ar: boolean; of?: keyof typeof WORDS; has: boolean; onPick: (file: File) => Promise<string>; onDrop: () => Promise<void>; onDone: (url: string) => void; onFault: (why: string) => void }) {
  const file = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), w = WORDS[of], i = ar ? 1 : 0;
  const run = async (what: () => Promise<string>) => {
    onFault(''); setBusy(true);
    try { onDone(await what()); } catch (e) { onFault(explain(e, [...w.lost])[i]); } finally { setBusy(false); }
  };
  return <>
    <button type="button" disabled={busy} aria-busy={busy} onClick={() => file.current?.click()}>{busy ? ['One moment…', 'لحظة…'][i] : has ? w.change[i] : w.add[i]}</button>
    {has && <button type="button" disabled={busy} onClick={() => void run(async () => { await onDrop(); return ''; })}>{w.drop[i]}</button>}
    <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void run(() => onPick(f)); }} />
  </>;
}
