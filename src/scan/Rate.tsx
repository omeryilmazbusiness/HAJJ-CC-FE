/** A pilgrim rates the stay: one tap on a face, and who is not satisfied can tap what should be better. */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { GpmIcon } from '../shell/icons';
import { prepareProof, ratedToday, ratingOf, reason, Refused, type Rating, type Scan } from './data';
import { FACES, REASONS, SATISFIED, type Reason } from './rating';
import type { Text } from './ready';
import { useWords } from './words';

function Faces({ score, onPick }: { score?: number; onPick: (score: number) => void }) {
  const { X } = useWords();
  return <div className="sq-faces">{FACES.map((f, i) => <button key={f.icon} type="button" aria-label={X(f.name)} aria-pressed={score === undefined ? undefined : score === i + 1} style={{ color: f.col }} onClick={() => onPick(i + 1)}><GpmIcon name={f.icon} size={58} /></button>)}</div>;
}

/** The question on the first page of a tent or camp. Once a day is enough. */
export function AskRating({ scan, onPick }: { scan: Scan; onPick: (score: number) => void }) {
  const { T } = useWords(), [rated] = useState(() => ratedToday(scan.place));
  useEffect(() => { if (!rated) prepareProof(scan.token).catch(() => undefined); }, [rated, scan.token]);
  if (rated) return <p className="sq-rated"><GpmIcon name="check" size={22} />{T('Thank you for your rating', 'شكرًا على تقييمك')}</p>;
  return <section className="sq-ask"><h2>{T('How is your stay?', 'كيف إقامتك؟')}</h2><Faces onPick={onPick} /></section>;
}

export function Rate({ scan, first, onDone }: { scan: Scan; /** The face that was tapped. */ first: number; onDone: () => void }) {
  const { T, X } = useWords(), title = useRef<HTMLHeadingElement>(null);
  const [now, setNow] = useState<Rating>({ score: first, reasons: [] }), [kept, setKept] = useState(false), [said, setSaid] = useState<Text | null>(null);
  const [rating] = useState(() => ratingOf(scan.token, scan.place)), want = useRef(now), busy = useRef(false), started = useRef(false);
  /** One call at a time. What is tapped meanwhile goes with the next one. */
  const send = async () => {
    if (busy.current) return;
    busy.current = true; setSaid(null);
    try {
      for (let sent: Rating | undefined; sent !== want.current;) { sent = want.current; await rating.send(sent); setKept(true); }
    } catch (e) { setSaid(e instanceof Refused && e.code === 'qms_session_invalid' ? ['Your first answer is kept', 'تم حفظ إجابتك الأولى'] : reason(e)); } finally { busy.current = false; }
  };
  const change = (next: Rating) => { want.current = next; setNow(next); void send(); };
  const low = now.score < SATISFIED;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { title.current?.focus(); if (!started.current) { started.current = true; void send(); } }, []);
  const toggle = (r: Reason) => change({ ...now, reasons: now.reasons.includes(r) ? now.reasons.filter((x) => x !== r) : [...now.reasons, r] });
  return (
    <main className="sq-rate">
      <Faces score={now.score} onPick={(score) => change({ score, reasons: score < SATISFIED ? now.reasons : [] })} />
      <div role="status">{!low && <span className="sq-disc ok" style={{ '--c': FACES[now.score - 1].col } as CSSProperties}><GpmIcon name={FACES[now.score - 1].icon} size={112} /></span>}<h1 ref={title} tabIndex={-1}>{said && !kept ? T('Not sent', 'لم يُرسل') : kept ? T('Thank you', 'شكرًا لك') : T('Sending', 'جارٍ الإرسال')}</h1>{said && <small>{X(said)}</small>}</div>
      {low && (
        <>
          <h2>{T('What should be better?', 'ما الذي نحسّنه؟')}</h2>
          <ul className="sq-tiles" data-cols={2}>{(Object.keys(REASONS) as Reason[]).map((r) => <li key={r}><button type="button" aria-pressed={now.reasons.includes(r)} onClick={() => toggle(r)}><GpmIcon name={now.reasons.includes(r) ? 'check' : REASONS[r].icon} size={56} /><b>{X(REASONS[r].name)}</b></button></li>)}</ul>
        </>
      )}
      <button type="button" className="sq-main" onClick={said && !kept ? () => void send() : onDone}>{said && !kept ? T('Try again', 'حاول مرة أخرى') : T('Done', 'تم')}</button>
    </main>
  );
}
