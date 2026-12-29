import { useEffect, useRef, useState } from 'react';
import { CTR } from '../contractor/roster';
import { CHAIN, decide, lastOf, roundOf, type Issue } from './issues';
import { Photo, Video } from './Media';
import { ACTION, COUNTRY, Dot, ICON, Icon, PRIORITY, STATUS, ZONE, tint, useL } from './ui';

function History({ issue }: { issue: Issue }) {
  const { T, N, when } = useL();
  return (
    <section className="qhs" aria-label={T(['Log', 'السجل'])}>
      <h2>{T(['Log', 'السجل'])}<span>{N(issue.log.length)}</span></h2>
      <ol>
        {[...issue.log].reverse().map((e) => (
          <li key={`${e.at}${e.action}`} style={tint(ACTION[e.action].c)}>
            <i />
            <div>
              <b>{T(ACTION[e.action].t)}{!!e.round && <small>#{N(e.round)}</small>}</b>
              {e.note && <p><bdi>{T(e.note)}</bdi></p>}
              <span>{T(e.by)}</span>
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
  const steps = CHAIN.flatMap((by) => { const e = issue.log.filter((x) => x.action === 'blocked' && x.by === by).at(-1); return e ? [{ by, at: e.at }] : []; });
  return (
    <ol className="qpt" aria-label={T(['Went up through', 'مسار التصعيد'])}>
      {steps.map((x) => <li key={x.by[0]}><i /><b>{T(x.by)}</b><time>{when(x.at)}</time></li>)}
      <li className="on"><i /><b>GPM</b><span>{T(['With you now', 'لديك الآن'])}</span></li>
    </ol>
  );
}

function Decision({ issue, userName, onDecided }: { issue: Issue; userName: string; onDecided: (action: 'approved' | 'returned') => void }) {
  const { T } = useL(), stuck = issue.status === 'blocked';
  const [note, setNote] = useState('');
  const [missing, setMissing] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const submit = (action: 'approved' | 'returned') => {
    if (action === 'returned' && !note.trim()) {
      setMissing(true);
      field.current?.focus();
      return;
    }
    if (decide(issue.id, action, userName, note)) onDecided(action);
  };
  return (
    <section className={`qdc${missing ? ' err' : ''}`} aria-label={T(['Decision', 'القرار'])}>
      <label htmlFor="qms-note">{stuck ? T(['Solution', 'الحل']) : T(['Explanation', 'التوضيح'])}</label>
      <textarea
        id="qms-note" ref={field} dir="auto" rows={2} maxLength={500} value={note} aria-invalid={missing} aria-describedby="qms-note-help"
        placeholder={stuck ? T(['What should the camp manager do now?', 'ما الذي يجب أن يفعله مدير المخيم الآن؟']) : T(['What should be corrected?', 'ما الذي يجب تصحيحه؟'])}
        onChange={(e) => { setNote(e.target.value); setMissing(false); }}
      />
      <small id="qms-note-help" role={missing ? 'alert' : undefined}>
        {missing ? T(['Write an explanation to send this back', 'اكتب توضيحًا لإعادة المشكلة']) : T(['Required to send back', 'مطلوب عند الإعادة'])}
      </small>
      <div>
        <button type="button" className="qbk" onClick={() => submit('returned')}><Icon d={ICON.back} />{stuck ? T(['Send to the camp manager', 'إرسال إلى مدير المخيم']) : T(['Send back', 'إعادة'])}</button>
        {!stuck && <button type="button" className="qok" onClick={() => submit('approved')}><Icon d={ICON.check} size={20} />{T(['Completed', 'مكتملة'])}</button>}
      </div>
    </section>
  );
}

interface Props {
  issue: Issue;
  /** Issues of the list this one was opened from, for moving to the previous and next one. */
  siblings: readonly Issue[];
  userName: string;
  backLabel: string;
  onOpen: (id: string) => void;
  onBack: () => void;
  onDecided: (action: 'approved' | 'returned') => void;
}

export function IssueDetail({ issue, siblings, userName, backLabel, onOpen, onBack, onDecided }: Props) {
  const { T, N, place, since } = useL();
  const [tab, setTab] = useState<'photo' | 'video'>('photo');
  const root = useRef<HTMLElement>(null);
  useEffect(() => { root.current?.focus(); }, []);

  const i = siblings.findIndex((x) => x.id === issue.id);
  const sent = lastOf(issue, 'submitted');
  const block = issue.status === 'blocked' ? lastOf(issue, 'blocked') : undefined;
  const pending = block ?? (issue.status === 'awaiting' ? sent : undefined);
  const firm = CTR.find((c) => c.n[0] === issue.contractor[0]);
  const facts: [string, string][] = [
    [T(['Location', 'الموقع']), place(issue.camp, issue.tent)],
    [T(['Sector', 'القطاع']), `${T(ZONE[issue.zone])} · ${T(COUNTRY[issue.country])}`],
    [T(['Category', 'الفئة']), T(issue.category)],
  ];
  if (sent) facts.push([T(['Submission', 'الإرسال']), `#${N(roundOf(issue))}`]);
  if (pending) facts.push([block ? T(['Blocked for', 'مدة التعثر']) : T(['Waiting', 'مدة الانتظار']), since(pending.at)]);
  const tabs = [['photo', T(['Photos', 'الصور'])], ['video', T(['Video', 'الفيديو'])]] as const;

  return (
    <main
      className="qd" ref={root} tabIndex={-1} aria-label={`${issue.id} ${T(issue.title)}`} style={tint(STATUS[issue.status].c)}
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
        <div className="qtb" role="group">
          {tabs.map(([key, label]) => (key === 'photo' || issue.video) && <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}
        </div>
        {tab === 'photo' || !issue.video ? (
          <div className="qpp">
            <Photo src={issue.before} label={issue.after ? ['Before', 'قبل'] : ['Field photo', 'صورة ميدانية']} note={issue.report} />
            {issue.after && <Photo src={issue.after} label={['After', 'بعد']} note={sent?.note} />}
          </div>
        ) : <Video src={issue.video} poster={issue.after ?? issue.before} note={sent?.note ?? issue.report} />}
      </section>

      <aside className="qin">
        <div className="qtg"><span>{issue.id}</span><Dot of={STATUS[issue.status]} /><Dot of={PRIORITY[issue.priority]} /></div>
        <h1>{T(issue.title)}</h1>
        {block?.note && <p className="qwhy">{T(block.note)}</p>}
        <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          <div className="wide"><dt>{T(['Contractor', 'المقاول'])}</dt><dd>{T(issue.contractor)}{firm && <a href={`tel:${firm.ph.replace(/\s/g, '')}`}><Icon d={ICON.phone} size={16} /><bdi dir="ltr">{firm.ph}</bdi></a>}</dd></div>
        </dl>
        {block && <Path issue={issue} />}
        <History issue={issue} />
        {(issue.status === 'awaiting' || block) && <Decision issue={issue} userName={userName} onDecided={onDecided} />}
      </aside>
    </main>
  );
}
