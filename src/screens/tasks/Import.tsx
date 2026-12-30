/** Import Q&Q: the rows of a file become quality and quantity tasks, once the GPM has looked through them. */
import { useRef, useState } from 'react';
import { explain } from '../../api/problems';
import { createTask, type Priority } from '../../api/tasks';
import { LIMITS } from '../../shell/control/data';
import { refresh, type Person, type Work } from './data';
import { PRIO } from './look';
import { ICON, Icon, Popup } from './parts';
import { readTable } from './sheet';

interface Row { id: string; prio: Priority; title: string; desc: string; /** Ids. */ camp: string; tent: string; hours: string; who: string; fault?: string }
const MOST = 500, AT_ONCE = 4, PRIORITIES = Object.keys(PRIO) as Priority[];
const COLUMNS = ['Title', 'Description', 'Sector', 'Camp', 'Tent', 'Priority', 'Time limit', 'Manager'] as const;
/** Other words for the same column. */
const ALSO: Record<string, (typeof COLUMNS)[number]> = { task: 'Title', request: 'Title', item: 'Title', details: 'Description', 'camp number': 'Camp', 'camp no': 'Camp', 'tent number': 'Tent', 'tent no': 'Tent', sla: 'Time limit', 'time limit (h)': 'Time limit', hours: 'Time limit', assignee: 'Manager', 'assign to': 'Manager', 'assigned to': 'Manager',
  'المهمة': 'Title', 'العنوان': 'Title', 'التفاصيل': 'Description', 'الوصف': 'Description', 'القطاع': 'Sector', 'المخيم': 'Camp', 'الخيمة': 'Tent', 'الأولوية': 'Priority', 'المهلة': 'Time limit', 'المدير': 'Manager' };
const plain = (s: string) => s.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).trim(), low = (s: string) => plain(s).toLowerCase();
const TEMPLATE = `\uFEFF${COLUMNS.join(',')}\r\nReplace broken AC fan,Outdoor unit fan blade is broken and noisy.,Arafat,21/56,012,High,6,\r\n`;

/** Who looks after a camp, unless the file names somebody. */
const managerOf = (camp: string, people: readonly Person[]) => people.find((p) => p.g === 'cm' && p.on && p.at.camp === camp)?.id ?? '';

function toRows(table: string[][], { places, people }: Work): Row[] {
  const head = table[0].map((h) => COLUMNS.find((c) => c.toLowerCase() === low(h)) ?? ALSO[low(h)]);
  if (!head.includes('Title') || !head.includes('Camp')) throw new Error('columns');
  return table.slice(1).map((line) => {
    const get = (c: (typeof COLUMNS)[number]) => plain(line[head.indexOf(c)] ?? ''), sector = low(get('Sector')), number = low(get('Camp')).replace(/^camp\s*/, '').replace(/\s/g, '');
    const zone = places.sectors.find((s) => [s.name, s.code].some((x) => x.toLowerCase() === sector))?.id, found = number ? places.camps.filter((c) => c.name.toLowerCase() === number && (!sector || c.sector_id === zone)) : [];
    // The same number in both sectors: the person has to say which one.
    const camp = found.length === 1 ? found[0].id : '', no = Number(get('Tent').replace(/^\D+/, '')), who = low(get('Manager')), hours = String(Number.parseFloat(get('Time limit')));
    const prio = low(get('Priority'));
    return {
      id: crypto.randomUUID(), title: get('Title').slice(0, 200), desc: get('Description').slice(0, 4000), camp, tent: get('Tent'), prio: PRIORITIES.find((p) => p.toLowerCase() === prio) ?? (prio === 'urgent' ? 'Critical' : 'Medium'),
      hours: LIMITS.some((l) => l.k === hours) ? hours : '', who: (who && people.find((p) => p.name.toLowerCase() === who)?.id) || managerOf(camp, people), ...(no > 0 ? { tent: String(no) } : {}),
    };
  });
}

export function ImportPopup({ work, onMade, onClose }: { work: Work; onMade: (n: number) => void; onClose: () => void }) {
  const [rows, setRows] = useState<Row[]>([]), [file, setFile] = useState(''), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), alive = useRef(true);
  const { places, people } = work, review = !!file;
  const tentOf = (r: Row) => places.tents.find((t) => t.camp_id === r.camp && t.number === Number(r.tent));
  const wrong = (r: Row) => ({ title: !r.title.trim(), camp: !r.camp, tent: !!r.camp && !!r.tent && !tentOf(r) });
  const open = rows.filter((r) => Object.values(wrong(r)).some(Boolean)).length;
  const camps = places.sectors.map((s) => ({ s, l: places.camps.filter((c) => c.sector_id === s.id).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })) }));
  const set = (id: string, change: Partial<Row>) => setRows((l) => l.map((r) => (r.id === id ? { ...r, fault: undefined, ...change } : r)));

  const take = async (f?: File) => {
    if (!f) return;
    setBad('');
    try {
      const table = await readTable(f);
      if (table.length < 2) { setBad('There are no rows in this file.'); return; }
      if (table.length - 1 > MOST) { setBad(`This file has ${table.length - 1} rows. Up to ${MOST} can be imported at once.`); return; }
      setRows(toRows(table, work)); setFile(f.name);
    } catch (e) {
      setBad(e instanceof Error && e.message === 'columns' ? `The first row has to name the columns, at least Title and Camp.` : 'This file could not be read. Save it as .xlsx or .csv and try again.');
    }
  };
  const template = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv' })); a.download = 'qq-requests.csv'; a.click(); URL.revokeObjectURL(a.href);
  };
  /** Rows that were not stored stay with the reason. Their ids stay too, so trying again never makes a task twice. */
  const make = async () => {
    if (busy || open || !rows.length) return;
    setBusy(true);
    const left = [...rows]; let made = 0;
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let r = left.shift(); r; r = left.shift()) {
        const row = r, tent = row.tent ? tentOf(row)?.id : undefined;
        try {
          await createTask({ id: row.id, title: row.title.trim(), description: row.desc.trim(), priority: row.prio, program: 'q', hours: Number(row.hours), who: row.who || undefined, at: tent ? { scope_kind: 'tent', scope_id: tent } : { scope_kind: 'camp', scope_id: row.camp } });
          made++; setRows((l) => l.filter((x) => x.id !== row.id));
        } catch (e) { const [fault] = explain(e); setRows((l) => l.map((x) => (x.id === row.id ? { ...x, fault } : x))); }
      }
    }));
    onMade(made); void refresh(true);
    setBusy(false);
    if (made === rows.length && alive.current) onClose();
  };

  return (
    <Popup label="Import Q&Q" wide={review} onClose={() => { if (!busy) { alive.current = false; onClose(); } }} head={<><b>Import Q&amp;Q</b>{review && <span>{file}</span>}</>}>
      {!review ? (
        <div className="mbup">
          <Icon d={ICON.upload} size={40} />
          <h2 className="mbpt">Upload the Q&amp;Q file</h2>
          <p className="mbem">.xlsx or .csv, one request in each row</p>
          <div className="mbac"><label><input type="file" accept=".xlsx,.csv" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} />Choose file</label><button type="button" onClick={template}>Download template</button></div>
          <p className={`mbem${bad ? ' bad' : ''}`} role="status">{bad || `Columns: ${COLUMNS.join(', ')}`}</p>
        </div>
      ) : (
        <>
          <div className="mbir mbih" aria-hidden="true">{['Priority', 'Title', 'Description', 'Camp', 'Tent', 'Limit', 'Manager'].map((h) => <span key={h} className="mblb">{h}</span>)}</div>
          <div className="mbil">
            {rows.map((r) => { const w = wrong(r); return (
              <div key={r.id} className="mbir">
                <select aria-label="Priority" value={r.prio} onChange={(e) => set(r.id, { prio: e.target.value as Priority })}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select>
                <input aria-label="Task title" maxLength={200} aria-invalid={w.title} value={r.title} onChange={(e) => set(r.id, { title: e.target.value })} />
                <input aria-label="Description" maxLength={4000} value={r.desc} onChange={(e) => set(r.id, { desc: e.target.value })} />
                <select aria-label="Camp" aria-invalid={w.camp} value={r.camp} onChange={(e) => set(r.id, { camp: e.target.value, who: managerOf(e.target.value, people) || r.who })}>
                  <option value="">Choose</option>{camps.map(({ s, l }) => <optgroup key={s.id} label={s.name}>{l.map((c) => <option key={c.id} value={c.id}>{s.name} {c.name}</option>)}</optgroup>)}
                </select>
                <input aria-label="Tent number" aria-invalid={w.tent} value={r.tent} placeholder="All" onChange={(e) => set(r.id, { tent: plain(e.target.value) })} />
                <select aria-label="Time limit" value={r.hours} onChange={(e) => set(r.id, { hours: e.target.value })}><option value="">None</option>{LIMITS.map((l) => <option key={l.k} value={l.k}>{l.k}h</option>)}</select>
                <select aria-label="Assigned manager" value={r.who} onChange={(e) => set(r.id, { who: e.target.value })}><option value="">Nobody yet</option>{people.filter((p) => (p.on && p.g !== 'gpm') || p.id === r.who).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                <button type="button" className="mbx" aria-label={`Remove ${r.title}`} disabled={busy} onClick={() => setRows((l) => l.filter((x) => x.id !== r.id))}><Icon d={ICON.close} size={16} /></button>
                {(r.fault || w.tent) && <p role="alert">{r.fault ?? 'This camp has no tent with this number.'}</p>}
              </div>
            ); })}
            {!rows.length && <p className="mbem">No requests left</p>}
          </div>
          <div className="mbac end">
            {open > 0 && <span role="status">{open} {open === 1 ? 'row needs' : 'rows need'} a title, a camp or another tent</span>}
            <button type="button" disabled={busy} onClick={() => { setRows([]); setFile(''); }}>Replace file</button>
            <button type="button" className="go" disabled={busy || !rows.length || open > 0} onClick={() => void make()}>{busy ? 'Creating…' : `Create ${rows.length} ${rows.length === 1 ? 'task' : 'tasks'}`}</button>
          </div>
        </>
      )}
    </Popup>
  );
}
