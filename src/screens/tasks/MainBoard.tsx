// @ts-nocheck
/** Main Board of Task Management: frameless lists per task type, with details in a popup. State lives in TasksBoardEngine. */
import { Soft } from '../../shell/Soft';
import { useState } from 'react';
import { Column, Facts, Filters, ICON, Icon, Popup, Status, tint } from './parts';

const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
const CAMPS = [1, 2, 3, 4, 5, 6, 7].map((n) => `Camp ${n}`);
const SLAS = ['2h', '4h', '6h', '12h', '24h', '48h'];
const MANAGERS = ['Ahmet K.', 'Mahmoud S.', 'Omar F.'];

export function MainActions({ v }: any) {
  return (
    <div className="mbac">
      <button type="button" onClick={v.openImport}><Icon d={ICON.upload} />Import Q&amp;Q</button>
      <a href="#" data-nav="08_Modal_Create_Task.dc.html"><Icon d={ICON.plus} />New Task</a>
    </div>
  );
}

export function MainBoard({ v }: any) {
  return (
    <main className="mb">
      <div className="mbt" onKeyDown={(e) => { if (e.key === 'Escape') v.closeMenu(); }}>
        <label className="mbs"><Icon d={ICON.search} /><input type="search" value={v.q} placeholder="Search tasks" aria-label="Search tasks" onChange={v.onQ} /></label>
        <div className="mbfw">
          <button type="button" className={`mbtb${v.menuOpen || v.fCount ? ' on' : ''}`} aria-expanded={v.menuOpen} onClick={v.toggleMenu}><Icon d={ICON.filter} />Filter{v.fCount > 0 && <span>{v.fCount}</span>}</button>
          <Soft>{v.menuOpen && <Filters groups={v.filters} onClose={v.closeMenu} />}</Soft>
        </div>
        {v.fCount > 0 && <button type="button" className="mbtb" onClick={v.clearAll}>Clear</button>}
        {v.shown !== v.total && <span className="mbn">{v.shown} of {v.total}</span>}
        <div className="mbfl" role="status">{v.flashTxt && <><Status col="#34D399">{v.flashTxt}</Status><button type="button" className="mbx" aria-label="Dismiss" onClick={v.dismissFlash}><Icon d={ICON.close} size={16} /></button></>}</div>
      </div>
      {v.cmpList.length > 0 && (
        <dl className="mbcm">
          {v.cmpList.map((k: any) => <div key={k.label}><dt>{k.label}</dt><dd><b style={{ color: k.col }}>{k.d}</b>{k.ac}% of {k.ex}% expected</dd></div>)}
        </dl>
      )}
      <div className="mbcs">{v.cols.map((c: any) => <Column key={c.key} c={c} />)}</div>
    </main>
  );
}

function Comments({ m }: any) {
  const [txt, setTxt] = useState('');
  const send = (e: any) => {
    e.preventDefault();
    if (!txt.trim()) return;
    m.comment(txt.trim());
    setTxt('');
  };
  return (
    <>
      <ul className="mbcmts">{m.acts.map((a: any, i: number) => <li key={i}><b>{a.who}</b><time>{a.time}</time><p>{a.txt}</p></li>)}</ul>
      {!m.acts.length && <p className="mbem">No activity yet</p>}
      <form className="mbs mbcf" onSubmit={send}>
        <input value={txt} placeholder="Add a comment" aria-label="Add a comment" onChange={(e) => setTxt(e.target.value)} />
        <button type="submit" className="mbx" aria-label="Send comment" disabled={!txt.trim()}><Icon d={ICON.send} /></button>
      </form>
    </>
  );
}

function TaskPopup({ m }: any) {
  return (
    <Popup label={m.title} col={m.stc} onClose={m.close} head={<><b style={{ color: m.typeCol }}>{m.type}</b><span>{m.id}</span></>}>
      <h2 className="mbpt">{m.title}</h2>
      <Status col={m.stc}>{m.st}</Status>
      <div className="mbtabs">{m.tabs.map((t: any) => <button key={t.key} type="button" aria-pressed={t.on} onClick={t.go}>{t.label}</button>)}</div>
      <div className="mbpv" key={m.sec}>
        {m.sec === 'overview' && (
          <>
            <p className="mbd">{m.desc}</p>
            {m.reason && <p className="mbd why">{m.reason}</p>}
            <div className="mbpg">
              <div><b>{m.pr}<small>%</small></b><span style={{ color: m.planCol }}>{m.plan}</span></div>
              <span className="mbbar" title={`Expected ${m.el}%`}><i style={{ width: `${m.pr}%`, background: m.planCol }} /><u style={{ insetInlineStart: `${Math.min(m.el, 99.6)}%` }} /></span>
              <small>Expected {m.el}%</small>
            </div>
            <Facts rows={m.facts} />
            <a className="mbq" href="#" data-nav="04_QMS_Kanban_Issue_Board.dc.html">{m.qms}<Icon d={ICON.chevron} size={16} /></a>
          </>
        )}
        {m.sec === 'tents' && (
          <>
            <div className="mbct" role="group" aria-label="Filter tents by status">{m.counts.map((c: any) => <button key={c.key} type="button" className={c.on ? 'on' : ''} aria-pressed={c.on} onClick={c.go} style={tint(c.col)}><i />{c.label}<b>{c.n}</b></button>)}</div>
            <div className="mbtn">
              {m.tents.map((x: any) => (
                <button key={x.n} type="button" className={x.on ? 'on' : ''} disabled={!x.why} aria-pressed={x.on} aria-label={`Tent ${x.n}, ${x.label}, ${x.pct}% complete`} onClick={x.pick} style={tint(x.col)}>
                  <b>{x.n}</b><small>{x.timer}</small><span className="mbbar"><i style={{ width: `${x.pct}%` }} /></span>
                </button>
              ))}
            </div>
            <div className="mbwhy" role="status">{m.tent && <><b style={{ color: m.tent.col }}>Tent {m.tent.n} · {m.tent.label}</b><p>{m.tent.reason}</p></>}</div>
          </>
        )}
        {m.sec === 'tl' && <ol className="mbtl">{m.tline.map((e: any) => <li key={e[0]}><i /><b>{e[0]}</b><span>{e[1]}</span></li>)}</ol>}
        {m.sec === 'act' && <Comments m={m} />}
      </div>
    </Popup>
  );
}

function Pick({ label, value, opts, onChange }: any) {
  return <select aria-label={label} value={value} onChange={onChange}>{opts.map((o: string) => <option key={o}>{o}</option>)}</select>;
}

function ImportPopup({ v }: any) {
  const review = v.imp === 'review';
  return (
    <Popup label="Import Q&Q" wide={review} onClose={v.closeImport} head={<><b>Import Q&amp;Q</b>{review && <span>{v.fileName}</span>}</>}>
      {!review && (
        <div className="mbup">
          <Icon d={ICON.upload} size={40} />
          <h2 className="mbpt">Upload the Q&amp;Q file</h2>
          <p className="mbem">.xlsx, .xls or .csv</p>
          <div className="mbac"><label><input type="file" accept=".xlsx,.xls,.csv" onChange={v.onFile} />Choose file</label><button type="button" onClick={v.useSample}>Use sample file</button></div>
          <p className="mbem">Prototype: the file is not read yet, sample requests are shown.</p>
        </div>
      )}
      {review && (
        <>
          <div className="mbir mbih" aria-hidden="true">{['Priority', 'Title', 'Description', 'Camp', 'Tent', 'SLA', 'Manager'].map((h) => <span key={h} className="mblb">{h}</span>)}</div>
          <div className="mbil">
            {v.rows.map((r: any, i: number) => (
              <div key={i} className="mbir">
                <Pick label="Priority" value={r.prio} opts={PRIORITIES} onChange={r.set('prio')} />
                <input aria-label="Task title" value={r.title} onChange={r.set('title')} />
                <input aria-label="Description" value={r.desc} onChange={r.set('desc')} />
                <Pick label="Camp" value={r.camp} opts={CAMPS} onChange={r.set('camp')} />
                <input aria-label="Tent number" value={r.tent} onChange={r.set('tent')} />
                <Pick label="SLA" value={r.sla} opts={SLAS} onChange={r.set('sla')} />
                <Pick label="Assigned manager" value={r.who} opts={MANAGERS} onChange={r.set('who')} />
                <button type="button" className="mbx" aria-label={`Remove ${r.title}`} onClick={r.remove}><Icon d={ICON.close} size={16} /></button>
              </div>
            ))}
            {!v.rows.length && <p className="mbem">No requests left</p>}
          </div>
          <div className="mbac end"><button type="button" onClick={v.backUpload}>Replace file</button><button type="button" className="go" disabled={!v.rows.length} onClick={v.approve}>Create {v.rows.length} {v.rows.length === 1 ? 'task' : 'tasks'}</button></div>
        </>
      )}
    </Popup>
  );
}

export function MainPopups({ v }: any) {
  return (
    <>
      <Soft>{v.imp && <ImportPopup v={v} />}</Soft>
      <Soft>{v.m && <TaskPopup key={v.m.id} m={v.m} />}</Soft>
    </>
  );
}
