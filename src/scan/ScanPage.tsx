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
const NOTES: readonly Text[] = [['Broken', 'مكسور'], ['Not working', 'لا يعمل'], ['Missing', 'مفقود'], ['Leaking', 'يسرب'], ['Dirty', 'متسخ'], ['Loose', 'غير مثبت'], ['Dangerous', 'خطر']];

const Disc = ({ icon, size, className = '' }: { icon: IconName; size: number; className?: string }) => <span className={`sq-disc ${className}`}><GpmIcon name={icon} size={size} /></span>;

const Place = ({ item }: { item: Omit<Item, 'kind'> }) => {
  const { T, X, N } = useWords();
  return (
    <dl className="sq-place">
      <div><dt>{T('Sector', 'القطاع')}</dt><dd>{X(item.sector)}</dd></div>
      <div><dt>{T('Region', 'المنطقة')}</dt><dd>{X(item.region)}</dd></div>
      <div><dt>{T('Camp', 'المخيم')}</dt><dd>{N(item.camp)}</dd></div>
      <div><dt>{T('Tent', 'الخيمة')}</dt><dd>{N(item.tent)}</dd></div>
    </dl>
  );
};

function Home({ item, sent, onIssue, onOther }: { item: Item; sent: ReadonlySet<string>; onIssue: (issue: ReadyIssue) => void; onOther: () => void }) {
  const { T, X, N } = useWords(), issues = useReadyIssues(item.kind), kind = KINDS[item.kind];
  return (
    <main className="sq-home">
      <div className="sq-item">
        <Disc icon={kind.icon} size={38} className="big" />
        <div><h1>{X(kind.name)}</h1><code>{item.code}</code></div>
      </div>
      <Place item={item} />
      {issues.length > 0 && <>
        <h2>{T('What is the problem?', 'ما المشكلة؟')}</h2>
        <p>{T('One tap sends it to the camp manager.', 'لمسة واحدة ترسلها إلى مدير المخيم.')}</p>
        <ul className="sq-issues">
          {issues.map((x) => (
            <li key={x.id}><button type="button" data-priority={x.priority} disabled={sent.has(x.id)} onClick={() => onIssue(x)}>
              <Disc icon={sent.has(x.id) ? 'check' : x.icon} size={30} /><b>{X(x.name)}</b>{sent.has(x.id) && <small>{T('Sent', 'أُرسلت')}</small>}
            </button></li>
          ))}
        </ul>
      </>}
      <button type="button" className="sq-other" onClick={onOther}>
        <Disc icon="camera" size={26} />
        <span><b>{T('The issue is different', 'المشكلة مختلفة')}</b><small>{T('Photos or a 10-second video', `صور أو فيديو مدته ${N(10)} ثوانٍ`)}</small></span>
        <GpmIcon name="chevron" size={20} className="sq-turn" />
      </button>
    </main>
  );
}

function Review({ media, note, onNote, onRemove, onAdd, onBack, onSend }: { media: readonly Media[]; note: string; onNote: (note: string) => void; onRemove: (m: Media) => void; onAdd: () => void; onBack: () => void; onSend: (note: string) => void }) {
  const { T, X } = useWords(), [picked, setPicked] = useState<readonly number[]>([]);
  const full = media.filter((m) => m.kind === 'photo').length >= MAX_PHOTOS && media.some((m) => m.kind === 'video');
  const send = () => onSend([picked.map((i) => X(NOTES[i])).join(', '), note.trim()].filter(Boolean).join('. '));
  return (
    <main className="sq-review">
      <div className="sq-bar"><button type="button" className="sq-round" aria-label={T('Back', 'رجوع')} onClick={onBack}><GpmIcon name="back" size={24} className="sq-turn" /></button><h1>{T('Send the issue', 'إرسال المشكلة')}</h1></div>
      <ul className="sq-media">
        {media.map((m) => (
          <li key={m.id}>
            {m.kind === 'photo' ? <img src={m.url} alt={T('Photo', 'صورة')} /> : <video src={m.url} aria-label={T('Video', 'فيديو')} autoPlay muted loop playsInline />}
            <button type="button" aria-label={T('Remove', 'إزالة')} onClick={() => onRemove(m)}><GpmIcon name="close" size={18} /></button>
          </li>
        ))}
        {!full && <li><button type="button" className="sq-add" onClick={onAdd}><GpmIcon name="camera" size={28} />{T('Add', 'إضافة')}</button></li>}
      </ul>
      <h2>{T('Description', 'الوصف')} <small>{T('optional', 'اختياري')}</small></h2>
      <div className="sq-notes">
        {NOTES.map((n, i) => <button key={n[0]} type="button" aria-pressed={picked.includes(i)} onClick={() => setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i])}>{X(n)}</button>)}
      </div>
      <textarea rows={3} maxLength={MAX_NOTE} value={note} onChange={(e) => onNote(e.target.value)} aria-label={T('Description', 'الوصف')} placeholder={T('Write more if you want', 'اكتب المزيد إن أردت')} />
      <button type="button" className="sq-main" disabled={!media.length} onClick={send}>{T('Send', 'إرسال')}</button>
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
        <Disc icon="check" size={52} className="ok" />
        <h1 ref={title} tabIndex={-1}>{T('Sent to the camp manager', 'أُرسلت إلى مدير المخيم')}</h1>
        <p>{X(KINDS[item.kind].name)} · {sent.issue ? X(sent.issue.name) : T('Different issue', 'مشكلة مختلفة')}</p>
        <code>{sent.id}</code>
      </div>
      <Place item={item} />
      <button type="button" className="sq-main" onClick={onAgain}>{T('Report another issue', 'الإبلاغ عن مشكلة أخرى')}</button>
      <button type="button" className="sq-undo" hidden={!undo} onClick={onUndo}>{T('Tapped by mistake? Undo', 'لمستها بالخطأ؟ تراجع')}</button>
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

  if (view === 'camera') return <Camera title={KINDS[item.kind].name} media={media} onAdd={(m) => setMedia((all) => [...all, m])} onNext={() => go('review')} onClose={home} />;
  if (view === 'review') return <Review media={media} note={note} onNote={setNote} onRemove={drop} onAdd={() => go('camera')} onBack={() => go('camera')} onSend={(text) => {
    setLast({ id: sendReport({ item, media, note: text }) });
    media.forEach((m) => URL.revokeObjectURL(m.url)); setMedia([]); setNote('');
    go('done');
  }} />;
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
      <div className="sq-item"><Disc icon="camp" size={38} className="big" /><div><h1>{T('Tent', 'خيمة')} {N(tent.tent)}</h1><code>{tent.code}</code></div></div>
      <Place item={tent} />
      <h2>{T('What has the problem?', 'أين المشكلة؟')}</h2>
      <ul className="sq-things">
        {tent.things.map(([kind, count]) => (
          <li key={kind}><a href={`/q/${token}/${kind}`}><Disc icon={KINDS[kind].icon} size={24} /><b>{X(KINDS[kind].name)}</b>{count > 1 && <small>{N(count)}</small>}<GpmIcon name="chevron" size={18} className="sq-turn" /></a></li>
        ))}
      </ul>
    </main>
  );
}

function Unknown() {
  const { T } = useWords();
  return (
    <main className="sq-done">
      <div><Disc icon="missing" size={48} /><h1>{T('This code is not in use', 'هذا الرمز غير مستخدم')}</h1><p>{T('Scan the sticker again, or tell the camp office.', 'امسح الملصق مرة أخرى أو أبلغ مكتب المخيم.')}</p></div>
    </main>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { setLocale } = useLocale(), { ar } = useWords();
  return (
    <div className="sc-scan">
      <header><span className="sq-brand"><BrandMark size={28} />HAJJ<b>360</b></span><button type="button" lang={ar ? 'en' : 'ar'} onClick={() => setLocale(ar ? 'en' : 'ar')}><GpmIcon name="globe" size={20} />{ar ? 'English' : 'عربي'}</button></header>
      {children}
    </div>
  );
}

export function ScanPage({ token, kind }: { token: string; /** Picked on the page of a tent. */ kind?: string }) {
  const item = itemOf(token, kind), tent = kind ? undefined : tentOf(token);
  return <LocaleProvider fallback={navigator.language.startsWith('ar') ? 'ar' : 'en'}><Frame>{item ? <Scan item={item} /> : tent ? <InTent token={token} tent={tent} /> : <Unknown />}</Frame></LocaleProvider>;
}
