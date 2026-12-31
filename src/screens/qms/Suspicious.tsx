/** Reports that came above the hourly cap of a camp or the company. They wait here until the GPM lets them through or rejects them, camp by camp. */
import { useEffect, useMemo, useState } from 'react';
import { act, read } from '../../api/client';
import { explain } from '../../api/problems';
import { toIssue, type Issue } from './issues';
import { Cover, ICON, Icon, PRIORITY, Dot, useL } from './ui';

export interface Waiting { issues: readonly Issue[]; /** There are more than were read. */ more: boolean }
const EVERY = 60_000;

/** What waits, read again each minute while the board is open. */
export function useWaiting(): readonly [Waiting, () => Promise<void>] {
  const [waiting, setWaiting] = useState<Waiting>({ issues: [], more: false });
  const load = async () => {
    const page = await read('/api/v1/qms/issues', { status: 'suspicious', limit: 200 });
    setWaiting({ issues: page.items.map(toIssue).filter((x) => x !== undefined), more: !!page.next_cursor });
  };
  useEffect(() => {
    const turn = () => { if (!document.hidden) load().catch(() => undefined); };
    turn();
    const id = window.setInterval(turn, EVERY);
    return () => window.clearInterval(id);
  }, []);
  return [waiting, load];
}

export function Suspicious({ waiting: { issues, more }, onDone }: { waiting: Waiting; onDone: () => Promise<void> }) {
  const { T, N, place, when } = useL(), [busy, setBusy] = useState(false), [error, setError] = useState(''), [sure, setSure] = useState('');
  const camps = useMemo(() => {
    const by = new Map<string, Issue[]>();
    for (const x of issues) { const id = x.at.camp || x.at.region, list = by.get(id); if (list) list.push(x); else by.set(id, [x]); }
    return [...by].sort((a, b) => b[1].length - a[1].length);
  }, [issues]);
  const decide = async (ids: readonly string[], accept: boolean) => {
    setBusy(true); setError(''); setSure('');
    try { await act('/api/v1/qms/issues/screen', {}, { ids: [...ids], accept }); await onDone(); } catch (e) { setError(T(explain(e))); }
    setBusy(false);
  };
  /** A rejected report does not come back, so rejecting many takes a second tap. */
  const choice = (id: string, list: readonly Issue[]) => {
    const ids = list.map((x) => x.id), many = list.length > 1, asked = sure === id;
    return (
      <div className="qsc">
        <button type="button" className="qbk" disabled={busy} onClick={() => (many && !asked ? setSure(id) : void decide(ids, false))}>{asked ? T([`Reject ${ids.length}?`, `رفض ${N(ids.length)}؟`]) : many ? T(['Reject all', 'رفض الكل']) : T(['Reject', 'رفض'])}</button>
        <button type="button" className="qok" disabled={busy} onClick={() => void decide(ids, true)}><Icon d={ICON.check} size={18} />{many ? T(['Accept all', 'قبول الكل']) : T(['Accept', 'قبول'])}</button>
      </div>
    );
  };
  return (
    <section className="qsu" aria-label={T(['Suspicious', 'مشبوهة'])}>
      <p>{T(['More reports came in an hour than usual. The camp managers do not see these yet.', 'وصلت بلاغات أكثر من المعتاد خلال ساعة. لا يراها مديرو المخيمات بعد.'])}{more && ` ${T(['The newest 200 are shown.', 'يظهر أحدث ٢٠٠ بلاغ.'])}`}</p>
      {error && <p role="alert">{error}</p>}
      {camps.map(([id, list]) => (
        <div key={id} role="group" aria-label={place({ ...list[0], tent: 0 })}>
          <header><h2>{place({ ...list[0], tent: 0 })}<span>{N(list.length)}</span></h2>{list.length > 1 && choice(id, list)}</header>
          <ul>
            {list.map((x) => (
              <li key={x.id}>
                <Cover issue={x} size={30} />
                <span><b>{T(x.title)}</b><small>{place(x)}{x.reports > 1 && ` · ${T([`${x.reports} reports`, `${N(x.reports)} بلاغات`])}`}</small></span>
                <Dot of={PRIORITY[x.priority]} /><time>{when(x.reported)}</time>
                {choice(x.id, [x])}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {!issues.length && <p className="qem">{T(['Nothing is waiting', 'لا يوجد ما ينتظر'])}</p>}
    </section>
  );
}
