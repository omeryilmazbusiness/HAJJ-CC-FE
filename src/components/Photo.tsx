/** The profile photo of a person wherever people are shown, and the buttons to change it. */
import { useRef, useState, type ReactNode } from 'react';
import { removePhoto, setPhoto } from '../api/photo';
import { explain } from '../api/problems';

/** What stands in its place, such as the initials, is shown without a photo and when its address no longer works; `onGone` may then ask for a new one. */
export function Photo({ src, onGone, children }: { src?: string | null; onGone?: () => void; children: ReactNode }) {
  const [gone, setGone] = useState('');
  return src && src !== gone ? <img src={src} alt="" draggable={false} referrerPolicy="no-referrer" onError={() => { setGone(src); onGone?.(); }} /> : <>{children}</>;
}

/** Add or change, and remove. Both count at once. Without an `id` it is about the person signed in. */
export function PhotoButtons({ ar, id, has, onDone, onFault }: { ar: boolean; id?: string; has: boolean; onDone: (url: string) => void; onFault: (why: string) => void }) {
  const file = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), T = (en: string, a: string) => (ar ? a : en);
  const run = async (what: () => Promise<string>) => {
    onFault(''); setBusy(true);
    try { onDone(await what()); } catch (e) { onFault(explain(e, ['The photo was not changed. Try again.', 'لم تتغير الصورة. حاول مرة أخرى.'])[ar ? 1 : 0]); } finally { setBusy(false); }
  };
  return <>
    <button type="button" disabled={busy} aria-busy={busy} onClick={() => file.current?.click()}>{busy ? T('One moment…', 'لحظة…') : has ? T('Change photo', 'تغيير الصورة') : T('Add photo', 'إضافة صورة')}</button>
    {has && <button type="button" disabled={busy} onClick={() => void run(async () => { await removePhoto(id); return ''; })}>{T('Remove photo', 'إزالة الصورة')}</button>}
    <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void run(() => setPhoto(f, id)); }} />
  </>;
}
