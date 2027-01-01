/** Work that was sent in and waits to be checked: first what nobody but the GPM can check, then what the team checks. */
import { useState } from 'react';
import type { Work, Task } from './data';
import { RANK, TYPE, span } from './look';
import { ICON, Icon, Over, tint } from './parts';
import { TaskPopup } from './TaskPopup';

export const waiting = (work: Work) => work.tasks.filter((t) => t.ready > 0);

export function Approvals({ work }: { work: Work }) {
  const [open, setOpen] = useState(''), person = new Map(work.people.map((p) => [p.id, p]));
  const list = waiting(work).sort((a, b) => a.version.localeCompare(b.version)), cur = work.tasks.find((t) => t.id === open);
  /** Who checks it: the next above who did it. */
  const checker = (t: Task) => person.get(person.get(t.who)?.boss ?? '');
  const mine = list.filter((t) => { const c = checker(t); return !c || c.g === 'gpm'; }), others = list.filter((t) => !mine.includes(t));
  const rows = (label: string, tasks: Task[], empty: string) => (
    <section className="apg" aria-label={label}>
      <h2>{label}<span>{tasks.length}</span></h2>
      {tasks.map((t) => {
        const p = person.get(t.who), c = checker(t);
        return (
          <button key={t.id} type="button" className="apr" style={tint(TYPE[t.trk][1])} aria-haspopup="dialog" onClick={() => setOpen(t.id)}>
            <i /><span><b>{t.title}</b><small>{t.place}</small></span>
            <span><b>{p?.name ?? 'Nobody yet'}</b><small>{p ? RANK[p.g].short : 'Open to the team'}</small></span>
            <span><b>{c && c.g !== 'gpm' ? c.name : 'You'}</b><small>Checks it</small></span>
            <span><b>{t.ready}{t.units > 1 ? ` of ${t.units}` : ''}</b><small>{t.ready === 1 ? 'Place' : 'Places'} to check</small></span>
            <small>{span(Date.now() - Date.parse(t.version))} ago</small><Icon d={ICON.chevron} />
          </button>
        );
      })}
      {!tasks.length && <p className="mbem">{empty}</p>}
    </section>
  );
  return (
    <main className="ap">
      {rows('Waiting for you', mine, 'Nothing to check')}
      {others.length > 0 && rows('Checked by the team', others, '')}
      <Over>{cur && <TaskPopup key={cur.id} t={cur} check who={person.get(cur.who)?.name} onClose={() => setOpen('')} />}</Over>
    </main>
  );
}
