/** The page behind a QR sticker: a ready issue is sent with one tap, any other issue with photos or a short video. No sign-in. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LocaleProvider, useLocale } from '../i18n/LocaleContext';
import { BrandMark, GpmIcon, type IconName } from '../shell/icons';
import { Camera } from './Camera';
import { MAX_NOTE, MAX_PHOTOS, readScan, reason, sendReport, withdrawReport, type Media, type Place, type Report, type Scan } from './data';
import { HumanCheck } from './human';
import { KINDS, type ReadyIssue, type Text } from './ready';
import { AskRating, Rate } from './Rate';
import { useWords } from './words';
import './scan.css';

/** Ready descriptions for an issue that is not among the buttons. */
const NOTES: readonly (readonly [Text, IconName])[] = [
  [['Broken', 'مكسور'], 'broken'], [['Not working', 'لا يعمل'], 'power'], [['Missing', 'مفقود'], 'missing'], [['Leaking', 'يسرب'], 'water'],
  [['Dirty', 'متسخ'], 'dirty'], [['Loose', 'غير مثبت'], 'loose'], [['Danger', 'خطر'], 'issue'],
];

const Disc = ({ icon, size, className = '' }: { icon: IconName; size: number; className?: string }) => <span className={`sq-disc ${className}`}><GpmIcon name={icon} size={size} /></span>;

/** The scanned thing, or the place when the sticker is that of a place. */
function useSubject(kind: string, { camp, tent, code }: Place): { icon: IconName; name: string } {
  const { T, X, N } = useWords(), thing = KINDS[kind];
  if (thing) return { icon: thing.icon, name: X(thing.name) };
  if (tent) return { icon: 'camp', name: `${T('Tent', 'خيمة')} ${N(tent)}` };
  return camp ? { icon: 'camp', name: `${T('Camp', 'مخيم')} ${N(camp)}` } : { icon: 'region', name: code };
}

/** What was scanned and where it stands, in one line each. */
function Head({ kind, place }: { kind: string; place: Place }) {
  const { T, N } = useWords(), { icon, name } = useSubject(kind, place);
  return (
    <div className="sq-item">
      <Disc icon={icon} size={46} className="big" />
      <div><h1>{name}</h1>{place.camp && place.tent && <p>{T('Camp', 'مخيم')} <b>{N(place.camp)}</b><i />{T('Tent', 'خيمة')} <b>{N(place.tent)}</b></p>}</div>
    </div>
  );
}

function Home({ scan, kind, ask, sent, onIssue, onOther }: { scan: Scan; kind: string; ask?: ReactNode; sent: ReadonlySet<string>; onIssue: (issue: ReadyIssue) => void; onOther: () => void }) {
  const { T, X } = useWords(), issues = scan.issues[kind] ?? [];
  // Few issues get two wide columns, more get three. The camera takes what is left of the last row, or a low row of its own.
  const cols = issues.length < 6 ? 2 : 3, size = cols === 2 ? 88 : 76, left = issues.length % cols, wide = !left && issues.length > 0;
  return (
    <main className="sq-home">
      <Head kind={kind} place={scan.place} />
      {ask}
      <h2>{issues.length ? T('What is wrong?', 'ما المشكلة؟') : T('Show the problem', 'صوّر المشكلة')}</h2>
      <ul className="sq-tiles" data-cols={cols} style={wide ? { gridTemplateRows: `repeat(${issues.length / cols}, minmax(var(--low), 1fr)) 88px` } : undefined}>
        {issues.map((x) => (
          <li key={x.id}><button type="button" data-priority={x.priority} disabled={sent.has(x.id)} onClick={() => onIssue(x)}>
            <GpmIcon name={sent.has(x.id) ? 'check' : x.icon} size={size} /><b>{sent.has(x.id) ? T('Sent', 'أُرسلت') : X(x.name)}</b>
          </button></li>
        ))}
        <li style={{ gridColumn: `span ${cols - left}` }}><button type="button" className="sq-other" data-wide={wide || undefined} onClick={onOther}>
          <GpmIcon name="camera" size={wide ? 54 : size} /><b>{issues.length ? T('Something else', 'شيء آخر') : T('Camera', 'الكاميرا')}</b>
        </button></li>
      </ul>
    </main>
  );
}

function Review({ media, note, onNote, onRemove, onAdd, onBack, onSend }: { media: readonly Media[]; note: string; onNote: (note: string) => void; onRemove: (m: Media) => void; onAdd: () => void; onBack: () => void; onSend: (note: string) => void }) {
  const { T, X } = useWords(), [picked, setPicked] = useState<readonly number[]>([]), [write, setWrite] = useState(!!note);
  const full = media.filter((m) => m.kind === 'photo').length >= MAX_PHOTOS && media.some((m) => m.kind === 'video');
  const send = () => onSend([picked.map((i) => X(NOTES[i][0])).join(', '), note.trim()].filter(Boolean).join('. '));
  return (
    <main className="sq-review">
      <div className="sq-bar"><button type="button" className="sq-round" aria-label={T('Back', 'رجوع')} onClick={onBack}><GpmIcon name="back" size={28} className="sq-turn" /></button></div>
      <ul className="sq-media">
        {media.map((m) => (
          <li key={m.id}>
            {m.kind === 'photo' ? <img src={m.url} alt={T('Photo', 'صورة')} /> : <video src={m.url} aria-label={T('Video', 'فيديو')} autoPlay muted loop playsInline />}
            <button type="button" aria-label={T('Remove', 'إزالة')} onClick={() => onRemove(m)}><GpmIcon name="close" size={18} /></button>
          </li>
        ))}
        {!full && <li><button type="button" className="sq-add" aria-label={T('Add', 'إضافة')} onClick={onAdd}><GpmIcon name="plus" size={48} /></button></li>}
      </ul>
      <div className="sq-notes">
        {NOTES.map(([n, icon], i) => <button key={n[0]} type="button" aria-pressed={picked.includes(i)} onClick={() => setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i])}><GpmIcon name={icon} size={38} />{X(n)}</button>)}
        <button type="button" aria-pressed={write} onClick={() => setWrite(!write)}><GpmIcon name="pen" size={38} />{T('Write', 'اكتب')}</button>
      </div>
      {write && <textarea autoFocus rows={2} maxLength={MAX_NOTE} value={note} onChange={(e) => onNote(e.target.value)} aria-label={T('Description', 'الوصف')} />}
      <button type="button" className="sq-main" disabled={!media.length} onClick={send}><GpmIcon name="send" size={30} className="sq-turn" />{T('Send', 'إرسال')}</button>
    </main>
  );
}

type Step = 'sending' | 'sent' | 'failed' | 'undoing';

function Done({ scan, report, onSent, onUndone, onAgain }: { scan: Scan; report: Report; onSent: () => void; onUndone: () => void; onAgain: () => void }) {
  const { T, X } = useWords(), subject = useSubject(report.kind, scan.place), title = useRef<HTMLHeadingElement>(null), started = useRef(false);
  const [step, setStep] = useState<Step>('sending'), [undo, setUndo] = useState(false), [said, setSaid] = useState<Text | null>(null);
  const send = async () => {
    setStep('sending'); setSaid(null);
    try { await sendReport(scan.token, report); setStep('sent'); setUndo(!!report.issue); onSent(); } catch (e) { setStep('failed'); setSaid(reason(e)); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { title.current?.focus(); if (!started.current) { started.current = true; void send(); } }, []);
  useEffect(() => { if (step !== 'sent' || !undo) return; const id = window.setTimeout(() => setUndo(false), 8000); return () => window.clearTimeout(id); }, [step, undo]);
  // Whoever closes the page now would lose the report.
  useEffect(() => {
    if (step === 'sent' || step === 'undoing') return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [step]);
  const takeBack = async () => {
    setStep('undoing'); setSaid(null);
    try { if (await withdrawReport(scan.token, report.id)) return onUndone(); setSaid(['Work on it has started', 'بدأ العمل عليها']); setUndo(false); } catch (e) { setSaid(reason(e)); }
    setStep('sent');
  };
  const failed = step === 'failed', busy = step === 'sending' || step === 'undoing';
  const where: Text = !scan.place.camp ? ['It goes to the region supervisor.', 'تصل إلى مشرف المنطقة.'] : report.issue ? ['The camp manager has it.', 'وصلت إلى مدير المخيم.'] : ['It goes to the camp manager.', 'تصل إلى مدير المخيم.'];
  return (
    <main className="sq-done" data-step={step}>
      <div role="status">
        <Disc icon={failed ? 'issue' : busy ? 'send' : 'check'} size={112} className={failed ? 'bad' : busy ? 'busy' : 'ok'} />
        <h1 ref={title} tabIndex={-1}>{failed ? T('Not sent', 'لم تُرسل') : step === 'sending' ? T('Sending', 'جارٍ الإرسال') : step === 'undoing' ? T('Taking it back', 'جارٍ التراجع') : T('Sent', 'أُرسلت')}</h1>
        <p><GpmIcon name={report.issue?.icon ?? 'camera'} size={30} />{report.issue ? X(report.issue.name) : subject.name}</p>
        <small>{said ? X(said) : step === 'sent' && X(where)}</small>
      </div>
      {failed ? (
        <div className="sq-after">
          <button type="button" onClick={onAgain}><span><GpmIcon name="back" size={34} className="sq-turn" /></span>{T('Back', 'رجوع')}</button>
          <button type="button" onClick={() => void send()}><span className="new"><GpmIcon name="send" size={34} className="sq-turn" /></span>{T('Try again', 'حاول مرة أخرى')}</button>
        </div>
      ) : (
        <div className="sq-after" hidden={busy}>
          <button type="button" className="sq-undo" hidden={!undo} onClick={() => void takeBack()}><span><svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="34" pathLength="1" /></svg><GpmIcon name="undo" size={34} className="sq-turn" /></span>{T('Undo', 'تراجع')}</button>
          <button type="button" onClick={onAgain}><span className="new"><GpmIcon name="plus" size={38} /></span>{T('New', 'جديد')}</button>
        </div>
      )}
    </main>
  );
}

type View = 'home' | 'camera' | 'review' | 'done';

function Reporting({ scan, kind, ask }: { scan: Scan; /** Empty when it is about the place itself. */ kind: string; /** The question for a rating. */ ask?: ReactNode }) {
  const [view, setView] = useState<View>('home'), [media, setMedia] = useState<readonly Media[]>([]), [note, setNote] = useState('');
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set()), [report, setReport] = useState<Report | null>(null), { name } = useSubject(kind, scan.place);
  // Everything after the buttons is one step in the history, so that the back key of the phone returns to them.
  useEffect(() => { const home = () => setView('home'); window.addEventListener('popstate', home); return () => window.removeEventListener('popstate', home); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [view]);
  const go = (next: View) => { if (view === 'home') window.history.pushState(null, ''); setView(next); };
  const home = () => window.history.back();
  const drop = (m: Media) => { URL.revokeObjectURL(m.url); setMedia((all) => all.filter((x) => x !== m)); };
  const send = (x: Pick<Report, 'issue' | 'note'>) => { setReport({ id: crypto.randomUUID(), kind, media: x.issue ? [] : media, ...x }); go('done'); };

  if (view === 'camera') return <Camera title={KINDS[kind]?.name ?? [name, name]} media={media} onAdd={(m) => setMedia((all) => [...all, m])} onReview={() => go('review')} onSend={() => send({ note: note.trim() })} onClose={home} />;
  if (view === 'review') return <Review media={media} note={note} onNote={setNote} onRemove={drop} onAdd={() => go('camera')} onBack={() => go('camera')} onSend={(text) => send({ note: text })} />;
  if (view === 'done' && report) return (
    <Done key={report.id} scan={scan} report={report} onAgain={home}
      // What was photographed stays until it has arrived, so that nobody has to take it again.
      onSent={() => { if (report.issue) setSent(new Set([...sent, report.issue.id])); else { media.forEach((m) => URL.revokeObjectURL(m.url)); setMedia([]); setNote(''); } }}
      onUndone={() => { setSent(new Set([...sent].filter((x) => x !== report.issue?.id))); home(); }} />
  );
  return <Home scan={scan} kind={kind} ask={ask} sent={sent} onOther={() => go('camera')} onIssue={(issue) => send({ issue, note: '' })} />;
}

/** The sticker of a tent: pick what has the problem. */
function InTent({ scan, ask }: { scan: Scan; ask?: ReactNode }) {
  const { T, X } = useWords();
  return (
    <main className="sq-home">
      <Head kind="" place={scan.place} />
      {ask}
      <h2>{T('Where is the problem?', 'أين المشكلة؟')}</h2>
      <ul className="sq-tiles things" data-cols={3}>
        {scan.things.map((kind) => <li key={kind}><a href={`/q/${scan.token}/${kind}`}><GpmIcon name={KINDS[kind].icon} size={54} /><b>{X(KINDS[kind].name)}</b></a></li>)}
        <li style={{ gridColumn: `span ${3 - (scan.things.length % 3)}` }}><a className="sq-other" href={`/q/${scan.token}/${OTHER}`}><GpmIcon name="camera" size={54} /><b>{T('Something else', 'شيء آخر')}</b></a></li>
      </ul>
    </main>
  );
}
/** In the link, instead of a thing: a problem of the tent itself. */
const OTHER = 'tent';

function Unknown() {
  const { T } = useWords();
  return (
    <main className="sq-done">
      <div><Disc icon="missing" size={104} /><h1>{T('This code is not in use', 'هذا الرمز غير مستخدم')}</h1><small>{T('Scan it again.', 'امسحه مرة أخرى.')}</small></div>
    </main>
  );
}

/** Until the sticker has been looked up. */
function Opening({ failed, onRetry }: { failed: Text | null; onRetry: () => void }) {
  const { T, X } = useWords();
  return (
    <main className="sq-done">
      <div role="status"><Disc icon={failed ? 'issue' : 'camp'} size={112} className={failed ? 'bad' : 'busy'} /><h1>{failed ? X(failed) : T('Opening', 'جارٍ الفتح')}</h1></div>
      {failed && <div className="sq-after"><button type="button" onClick={onRetry}><span className="new"><GpmIcon name="undo" size={34} /></span>{T('Try again', 'حاول مرة أخرى')}</button></div>}
    </main>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { setLocale } = useLocale(), { ar } = useWords();
  return (
    <div className="sc-scan">
      <header><span className="sq-brand"><BrandMark size={28} />HAJJ<b>360</b></span><button type="button" lang={ar ? 'en' : 'ar'} onClick={() => setLocale(ar ? 'en' : 'ar')}><GpmIcon name="globe" size={22} />{ar ? 'English' : 'عربي'}</button></header>
      {children}
    </div>
  );
}

function Page({ token, kind }: { token: string; kind?: string }) {
  const [scan, setScan] = useState<Scan | 'unknown' | null>(null), [failed, setFailed] = useState<Text | null>(null), [turn, setTurn] = useState(0), [score, setScore] = useState(0);
  useEffect(() => {
    let on = true;
    setFailed(null);
    readScan(token).then((x) => { if (on) setScan(x ?? 'unknown'); }, (e: unknown) => { if (on) setFailed(reason(e)); });
    return () => { on = false; };
  }, [token, turn]);
  // The rating is one step in the history, like a report.
  useEffect(() => { const home = () => setScore(0); window.addEventListener('popstate', home); return () => window.removeEventListener('popstate', home); }, []);
  if (!scan) return <Opening failed={failed} onRetry={() => setTurn(turn + 1)} />;
  if (scan === 'unknown') return <Unknown />;
  // Asked where somebody stays: on the sticker of a tent or camp, not on that of a thing.
  const ask = !kind && !scan.kind && scan.rating && <AskRating place={scan.place} onPick={(n) => { window.history.pushState(null, ''); window.scrollTo(0, 0); setScore(n); }} />;
  if (!kind && scan.things.length && !ask) return <InTent scan={scan} />;
  if (kind && kind !== OTHER && !scan.things.includes(kind)) return <Unknown />;
  return (
    <>
      {score ? <Rate scan={scan} first={score} onDone={() => window.history.back()} /> : !kind && scan.things.length ? <InTent scan={scan} ask={ask} /> : <Reporting scan={scan} kind={kind === OTHER ? '' : kind ?? scan.kind} ask={ask} />}
      {scan.siteKey && <HumanCheck siteKey={scan.siteKey} />}
    </>
  );
}

export function ScanPage({ token, kind }: { token: string; /** Picked on the page of a tent. */ kind?: string }) {
  return <LocaleProvider fallback="ar" storageKey="hajj360_scan_locale"><Frame><Page token={token} kind={kind} /></Frame></LocaleProvider>;
}
