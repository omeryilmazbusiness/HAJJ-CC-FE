import { useEffect, useRef, useState } from 'react';
import { explain } from '../../api/problems';
import { GpmIcon } from '../../shell/icons';
import { decide, lastOf, roundOf, type Issue, type LogEntry } from './issues';
import { Photo, Video } from './Media';
import { ACTION, Dot, ICON, Icon, PRIORITY, ROLE, STATUS, ZONE, tint, useL } from './ui';

function History({ issue }: { issue: Issue }) {
  const { T, N, when } = useL();
  return (
    <section className="qhs" aria-label={T(['Log', 'السجل'])}>
      <h2>{T(['Log', 'السجل'])}<span>{N(issue.log.length)}</span></h2>
      <ol>
        {[...issue.log].reverse().map((e) => (
          <li key={e.id} style={tint(ACTION[e.action].c)}>
            <i />
            <div>
              <b>{T(ACTION[e.action].t)}{!!e.round && <small>#{N(e.round)}</small>}</b>
              {e.note && <p><bdi>{T(e.note)}</bdi></p>}
              <span>{T(e.by)}{e.role && <> · {T(ROLE[e.role])}</>}</span>
            </div>
            <time>{when(e.at)}</time>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The way of a blocked issue from the camp up to the GPM. */
function Path({ issue }: { issue: Issue }) {
  const { T, when } = useL();
  // Each level once, with its last word; what was solved before does not count any more.
  const steps: LogEntry[] = [], mine = issue.heldBy === 'gpm';
  for (const x of [...issue.log].reverse()) { if (x.action === 'returned' || x.action === 'submitted') break; if (x.action === 'blocked' && !steps.some((y) => y.role === x.role)) steps.unshift(x); }
  return (
    <ol className="qpt" aria-label={T(['Went up through', 'مسار التصعيد'])}>
      {steps.map((x) => <li key={x.id}><i /><b>{T(ROLE[x.role!])}</b><time>{when(x.at)}</time></li>)}
      <li className="on"><i /><b>{issue.heldBy && T(ROLE[issue.heldBy])}</b><span>{mine ? T(['With you now', 'لديك الآن']) : T(['Waiting here', 'تنتظر هنا'])}</span></li>
    </ol>
  );
}

function Decision({ issue, onDecided }: { issue: Issue; onDecided: (action: 'approved' | 'returned') => void }) {
  const { T } = useL(), stuck = issue.status === 'blocked';
  const [note, setNote] = useState('');
  const [missing, setMissing] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const submit = async (action: 'approved' | 'returned') => {
    if (busy) return;
    if (action === 'returned' && !note.trim()) {
      setMissing(true);
      field.current?.focus();
      return;
    }
    setBusy(true); setError('');
    try { await decide(issue.id, action, note); onDecided(action); } catch (e) { setError(T(explain(e))); setBusy(false); }
  };
  return (
    <section className={`qdc${missing || error ? ' err' : ''}`} aria-label={T(['Decision', 'القرار'])}>
      <label htmlFor="qms-note">{stuck ? T(['Solution', 'الحل']) : T(['Explanation', 'التوضيح'])}</label>
      <textarea
        id="qms-note" ref={field} dir="auto" rows={2} maxLength={500} value={note} aria-invalid={missing} aria-describedby="qms-note-help"
        placeholder={stuck ? T(['What should the camp manager do now?', 'ما الذي يجب أن يفعله مدير المخيم الآن؟']) : T(['What should be corrected?', 'ما الذي يجب تصحيحه؟'])}
        onChange={(e) => { setNote(e.target.value); setMissing(false); setError(''); }}
      />
      <small id="qms-note-help" role={missing || error ? 'alert' : undefined}>
        {error || (missing ? T(['Write an explanation to send this back', 'اكتب توضيحًا لإعادة المشكلة']) : T(['Required to send back', 'مطلوب عند الإعادة']))}
      </small>
      <div>
        <button type="button" className="qbk" disabled={busy} onClick={() => void submit('returned')}><Icon d={ICON.back} />{stuck ? T(['Send to the camp manager', 'إرسال إلى مدير المخيم']) : T(['Send back', 'إعادة'])}</button>
        {!stuck && <button type="button" className="qok" disabled={busy} onClick={() => void submit('approved')}><Icon d={ICON.check} size={20} />{T(['Completed', 'مكتملة'])}</button>}
      </div>
    </section>
  );
}

interface Props {
  issue: Issue;
  /** Issues of the list this one was opened from, for moving to the previous and next one. */
  siblings: readonly Issue[];
  backLabel: string;
  onOpen: (id: string) => void;
  onBack: () => void;
  onDecided: (action: 'approved' | 'returned') => void;
}

export function IssueDetail({ issue, siblings, backLabel, onOpen, onBack, onDecided }: Props) {
  const { T, N, place, since } = useL();
  const [tab, setTab] = useState<'photo' | 'video'>('photo');
  const root = useRef<HTMLElement>(null);
  useEffect(() => { root.current?.focus(); }, []);

  const i = siblings.findIndex((x) => x.id === issue.id);
  const sent = lastOf(issue, 'submitted');
  const block = issue.status === 'blocked' ? lastOf(issue, 'blocked') : undefined, mine = issue.status === 'awaiting' || issue.heldBy === 'gpm';
  const pending = block ?? (issue.status === 'awaiting' ? sent : undefined);
  const firm = issue.contractor, photos = (all: typeof issue.before) => all.filter((x) => !x.video), before = photos(issue.before), after = photos(issue.after);
  const video = [...issue.after, ...issue.before].find((x) => x.video), shown = tab === 'video' && video ? 'video' : before.length || after.length ? 'photo' : video ? 'video' : 'none';
  const facts: [string, string][] = [
    [T(['Location', 'الموقع']), place(issue)],
    [T(['Sector', 'القطاع']), [ZONE[issue.zone], issue.country].filter(Boolean).map(T).join(' · ')],
    [T(['Category', 'الفئة']), T(issue.category)],
  ];
  if (issue.reports > 1) facts.push([T(['Reported by', 'أبلغ عنها']), T([`${issue.reports} people`, `${N(issue.reports)} أشخاص`])]);
  if (sent) facts.push([T(['Submission', 'الإرسال']), `#${N(roundOf(issue))}`]);
  if (pending) facts.push([block ? T(['Blocked for', 'مدة التعثر']) : T(['Waiting', 'مدة الانتظار']), since(pending.at)]);
  const tabs = [['photo', T(['Photos', 'الصور'])], ['video', T(['Video', 'الفيديو'])]] as const;

  return (
    <main
      className="qd" ref={root} tabIndex={-1} aria-label={`${issue.no} ${T(issue.title)}`} style={tint(STATUS[issue.status].c)}
      onKeyDown={(e) => { if (e.key === 'Escape') onBack(); }}
    >
      <div className="qdt">
        <button type="button" className="qbb" onClick={onBack}><Icon d={ICON.chevron} />{backLabel}</button>
        {i >= 0 && siblings.length > 1 && (
          <div className="qpn">
            <button type="button" className="prev" disabled={i === 0} aria-label={T(['Previous issue', 'المشكلة السابقة'])} onClick={() => onOpen(siblings[i - 1].id)}><Icon d={ICON.chevron} /></button>
            <span>{N(i + 1)} / {N(siblings.length)}</span>
            <button type="button" disabled={i === siblings.length - 1} aria-label={T(['Next issue', 'المشكلة التالية'])} onClick={() => onOpen(siblings[i + 1].id)}><Icon d={ICON.chevron} /></button>
          </div>
        )}
      </div>

      <section className="qmd" aria-label={T(['Photos and video', 'الصور والفيديو'])}>
        {shown !== 'none' && <div className="qtb" role="group">
          {tabs.map(([key, label]) => (key === 'photo' ? before.length + after.length > 0 : video) && <button key={key} type="button" aria-pressed={shown === key} onClick={() => setTab(key)}>{label}</button>)}
        </div>}
        {shown === 'photo' && (
          <div className="qpp">
            {before.length > 0 && <Photo shots={before} label={after.length ? ['Before', 'قبل'] : ['Field photo', 'صورة ميدانية']} note={issue.report} />}
            {after.length > 0 && <Photo shots={after} label={['After', 'بعد']} note={sent?.note} />}
          </div>
        )}
        {shown === 'video' && <Video src={video!.url} poster={(after[0] ?? before[0])?.url} note={issue.after.includes(video!) ? sent?.note : issue.report} />}
        {shown === 'none' && <div className="qno"><GpmIcon name={issue.icon} size={150} /><p>{T(['Reported with one tap, without a photo', 'أُبلغ عنها بنقرة واحدة دون صورة'])}</p></div>}
      </section>

      <aside className="qin">
        <div className="qtg"><span>{N(issue.no)}</span><Dot of={STATUS[issue.status]} /><Dot of={PRIORITY[issue.priority]} /></div>
        <h1>{T(issue.title)}</h1>
        {block?.note && <p className="qwhy">{T(block.note)}</p>}
        <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          {firm && <div className="wide"><dt>{T(['Contractor', 'المقاول'])}</dt><dd>{firm.name}{firm.phone && <a href={`tel:${firm.phone.replace(/\s/g, '')}`}><Icon d={ICON.phone} size={16} /><bdi dir="ltr">{firm.phone}</bdi></a>}</dd></div>}
        </dl>
        {block && <Path issue={issue} />}
        <History issue={issue} />
        {mine && <Decision issue={issue} onDecided={onDecided} />}
      </aside>
    </main>
  );
}
