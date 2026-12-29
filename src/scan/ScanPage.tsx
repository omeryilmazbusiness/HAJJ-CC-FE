/** The page behind a QR sticker: a ready issue is sent with one tap, any other issue with photos or a short video. No sign-in. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LocaleProvider, useLocale } from '../i18n/LocaleContext';
import { BrandMark, GpmIcon, type IconName } from '../shell/icons';
import { Camera } from './Camera';
import { itemOf, MAX_NOTE, MAX_PHOTOS, sendReport, tentOf, withdrawReport, type Item, type Media, type Tent } from './data';
import { KINDS, useReadyIssues, type ReadyIssue, type Text } from './ready';
import { useWords } from './words';
import './scan.css';

/** Ready descriptions for an issue that is not among the buttons. */
const NOTES: readonly (readonly [Text, IconName])[] = [
  [['Broken', 'مكسور'], 'broken'], [['Not working', 'لا يعمل'], 'power'], [['Missing', 'مفقود'], 'missing'], [['Leaking', 'يسرب'], 'water'],
  [['Dirty', 'متسخ'], 'dirty'], [['Loose', 'غير مثبت'], 'loose'], [['Danger', 'خطر'], 'issue'],
];

const Disc = ({ icon, size, className = '' }: { icon: IconName; size: number; className?: string }) => <span className={`sq-disc ${className}`}><GpmIcon name={icon} size={size} /></span>;

/** What was scanned and where it stands, in one line each. */
function Head({ icon, name, place }: { icon: IconName; name: string; place: Omit<Item, 'kind'> }) {
  const { T, N } = useWords();
  return (
    <div className="sq-item">
      <Disc icon={icon} size={46} className="big" />
      <div><h1>{name}</h1><p>{T('Camp', 'مخيم')} <b>{N(place.camp)}</b><i />{T('Tent', 'خيمة')} <b>{N(place.tent)}</b></p></div>
    </div>
  );
}

function Home({ item, sent, onIssue, onOther }: { item: Item; sent: ReadonlySet<string>; onIssue: (issue: ReadyIssue) => void; onOther: () => void }) {
  const { T, X } = useWords(), issues = useReadyIssues(item.kind), kind = KINDS[item.kind];
  // Few issues get two wide columns, more get three. The camera takes what is left of the last row, or a low row of its own.
  const cols = issues.length < 6 ? 2 : 3, size = cols === 2 ? 88 : 76, left = issues.length % cols;
  return (
    <main className="sq-home">
      <Head icon={kind.icon} name={X(kind.name)} place={item} />
      <h2>{T('What is wrong?', 'ما المشكلة؟')}</h2>
      <ul className="sq-tiles" data-cols={cols} style={left ? undefined : { gridTemplateRows: `repeat(${issues.length / cols}, minmax(var(--low), 1fr)) 88px` }}>
        {issues.map((x) => (
          <li key={x.id}><button type="button" data-priority={x.priority} disabled={sent.has(x.id)} onClick={() => onIssue(x)}>
            <GpmIcon name={sent.has(x.id) ? 'check' : x.icon} size={size} /><b>{sent.has(x.id) ? T('Sent', 'أُرسلت') : X(x.name)}</b>
          </button></li>
        ))}
        <li style={{ gridColumn: `span ${cols - left}` }}><button type="button" className="sq-other" data-wide={!left || undefined} onClick={onOther}>
          <GpmIcon name="camera" size={left ? size : 54} /><b>{T('Something else', 'شيء آخر')}</b>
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

interface Sent { id: string; /** The ready issue, or nothing for a different one. */ issue?: ReadyIssue }

function Done({ item, sent, onUndo, onAgain }: { item: Item; sent: Sent; onUndo: () => void; onAgain: () => void }) {
  const { T, X } = useWords(), [undo, setUndo] = useState(!!sent.issue), title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); const id = window.setTimeout(() => setUndo(false), 8000); return () => window.clearTimeout(id); }, []);
  return (
    <main className="sq-done">
      <div>
        <Disc icon="check" size={112} className="ok" />
        <h1 ref={title} tabIndex={-1}>{T('Sent', 'أُرسلت')}</h1>
        <p><GpmIcon name={sent.issue?.icon ?? 'camera'} size={30} />{sent.issue ? X(sent.issue.name) : X(KINDS[item.kind].name)}</p>
        <small>{T('The camp manager has it.', 'وصلت إلى مدير المخيم.')}</small>
      </div>
      <div className="sq-after">
        <button type="button" className="sq-undo" hidden={!undo} onClick={onUndo}><span><svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="34" pathLength="1" /></svg><GpmIcon name="undo" size={34} className="sq-turn" /></span>{T('Undo', 'تراجع')}</button>
        <button type="button" onClick={onAgain}><span className="new"><GpmIcon name="plus" size={38} /></span>{T('New', 'جديد')}</button>
      </div>
    </main>
  );
}

type View = 'home' | 'camera' | 'review' | 'done';

function Scan({ item }: { item: Item }) {
  const [view, setView] = useState<View>('home'), [media, setMedia] = useState<readonly Media[]>([]), [note, setNote] = useState('');
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set()), [last, setLast] = useState<Sent | null>(null);
  // Everything after the buttons is one step in the history, so that the back key of the phone returns to them.
  useEffect(() => { const home = () => setView('home'); window.addEventListener('popstate', home); return () => window.removeEventListener('popstate', home); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [view]);
  const go = (next: View) => { if (view === 'home') window.history.pushState(null, ''); setView(next); };
  const home = () => window.history.back();
  const drop = (m: Media) => { URL.revokeObjectURL(m.url); setMedia((all) => all.filter((x) => x !== m)); };

  const sendMedia = (text: string) => {
    setLast({ id: sendReport({ item, media, note: text }) });
    media.forEach((m) => URL.revokeObjectURL(m.url)); setMedia([]); setNote('');
    go('done');
  };

  if (view === 'camera') return <Camera title={KINDS[item.kind].name} media={media} onAdd={(m) => setMedia((all) => [...all, m])} onReview={() => go('review')} onSend={() => sendMedia(note.trim())} onClose={home} />;
  if (view === 'review') return <Review media={media} note={note} onNote={setNote} onRemove={drop} onAdd={() => go('camera')} onBack={() => go('camera')} onSend={sendMedia} />;
  if (view === 'done' && last) return <Done item={item} sent={last} onAgain={home} onUndo={() => {
    withdrawReport(last.id);
    setSent(new Set([...sent].filter((x) => x !== last.issue?.id)));
    home();
  }} />;
  return <Home item={item} sent={sent} onOther={() => go('camera')} onIssue={(issue) => {
    setLast({ id: sendReport({ item, issue: issue.id, media: [], note: '' }), issue });
    setSent(new Set([...sent, issue.id]));
    go('done');
  }} />;
}

/** The sticker of a tent: pick what has the problem. */
function InTent({ token, tent }: { token: string; tent: Tent }) {
  const { T, X, N } = useWords();
  return (
    <main className="sq-home">
      <Head icon="camp" name={`${T('Tent', 'خيمة')} ${N(tent.tent)}`} place={tent} />
      <h2>{T('Where is the problem?', 'أين المشكلة؟')}</h2>
      <ul className="sq-tiles things" data-cols={3}>
        {tent.things.map(([kind]) => <li key={kind}><a href={`/q/${token}/${kind}`}><GpmIcon name={KINDS[kind].icon} size={54} /><b>{X(KINDS[kind].name)}</b></a></li>)}
      </ul>
    </main>
  );
}

function Unknown() {
  const { T } = useWords();
  return (
    <main className="sq-done">
      <div><Disc icon="missing" size={104} /><h1>{T('This code is not in use', 'هذا الرمز غير مستخدم')}</h1><small>{T('Scan it again.', 'امسحه مرة أخرى.')}</small></div>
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

export function ScanPage({ token, kind }: { token: string; /** Picked on the page of a tent. */ kind?: string }) {
  const item = itemOf(token, kind), tent = kind ? undefined : tentOf(token);
  return <LocaleProvider fallback={navigator.language.startsWith('ar') ? 'ar' : 'en'}><Frame>{item ? <Scan item={item} /> : tent ? <InTent token={token} tent={tent} /> : <Unknown />}</Frame></LocaleProvider>;
}
