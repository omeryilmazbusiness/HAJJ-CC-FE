// @ts-nocheck
/** Personnel Spotlight: the people as a tree, and one person at a time with their tasks. State lives in TasksBoardEngine. */
import { useEffect, useRef } from 'react';
import { Soft } from '../../shell/Soft';
import { Column, Facts, Filters, ICON, Icon, Popup, Row, Status, tint } from './parts';
import './spotlight.css';

const Face = ({ src, flip }: any) => <img className="psf" src={src} alt="" style={flip ? { transform: 'scaleX(-1)' } : undefined} />;

function People({ v }: any) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [v.cur.key]);
  return (
    <aside className="psl" aria-label="Personnel">
      <div className="psq" onKeyDown={(e) => { if (e.key === 'Escape') v.closeSpFo(); }}>
        <label className="mbs"><Icon d={ICON.search} /><input type="search" value={v.spQ} placeholder="Search people" aria-label="Search people" onChange={v.onSpQ} /></label>
        <button type="button" className={`mbx${v.spFo || v.spFon ? ' on' : ''}`} aria-label="Filter people" title="Filter" aria-expanded={v.spFo} onClick={v.toggleSpFo}><Icon d={ICON.filter} size={20} /></button>
        <Soft>{v.spFo && <Filters groups={v.spFilters} label="Filter people" onClose={v.closeSpFo} />}</Soft>
      </div>
      {v.spFon && <button type="button" className="psc" onClick={v.clearSp}>Clear filters</button>}
      <div className="psp" ref={list}>
        {v.people.map((p: any) => (
          <div key={p.name} className={`psr${p.on ? ' on' : ''}${p.susp ? ' off' : ''}`} style={{ paddingInlineStart: p.depth * 14 }}>
            {p.kids ? <button type="button" className="pst" aria-expanded={p.exp} aria-label={`Reports of ${p.name}`} onClick={p.toggle}><Icon d={ICON.chevron} size={16} /></button> : <span className="pst" />}
            <button type="button" className="psb" aria-pressed={p.on} onClick={p.go}>
              <Face src={p.photo} flip={p.flip} />
              <span><b>{p.name}</b><small style={{ color: p.rc }}>{p.role}</small></span>
              {p.iss > 0 && <em title={`${p.iss} open ${p.iss > 1 ? 'issues' : 'issue'}`}><Icon d={ICON.alert} size={14} />{p.iss}</em>}
            </button>
          </div>
        ))}
        {!v.people.length && <p className="mbem">No one matches</p>}
      </div>
    </aside>
  );
}

function Person({ c, onProfile }: any) {
  return (
    <div className="psn" key={c.key}>
      <div className="psh">
        <button type="button" className="psa" style={tint(c.rc)} aria-haspopup="dialog" aria-label={`Profile of ${c.name}`} onClick={onProfile}>
          <svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="101" /><path d="M224 120A104 104 0 0 1 120 224" /></svg>
          <Face src={c.photo} flip={c.flip} />
        </button>
        <div className="psi">
          <span className="psro" style={{ color: c.rc }}><img src={c.rank} alt="" />{c.role}{c.susp && <Status col="#F59E0B">Suspended</Status>}</span>
          <h2>{c.name}</h2>
          <p>{c.scope}</p>
          <p className="psrp">Reports to <b>{c.reports}</b></p>
        </div>
        <a className="psqr" href={c.tel} aria-label={`Call ${c.phone}`}>
          {c.qr && <svg viewBox="0 0 29 29" width="136" height="136" shapeRendering="crispEdges" aria-hidden="true"><rect width="29" height="29" fill="#0B1322" /><path d={c.qr} fill="#7DD3FC" transform="translate(4 4)" /></svg>}
          <span><Icon d={ICON.phone} />{c.qr ? 'Scan to Call' : 'Call'}</span>
          <b>{c.phone}</b>
        </a>
      </div>
      <div className="psm">
        <div style={tint('#38BDF8')}><span className="mblb">Completion</span><b>{c.avg}<small>%</small></b><span className="mbbar"><i style={{ width: `${c.avg}%` }} /></span></div>
        {c.metrics.map((m: any) => (
          <button key={m.key} type="button" className={m.on ? 'on' : ''} style={tint(m.col)} aria-pressed={m.on} title={`Show only ${m.label}`} onClick={m.go}><span className="mblb">{m.label}</span><b>{m.n}</b><span className="mbbar"><i style={{ width: m.on ? '100%' : 0 }} /></span></button>
        ))}
        <div className="psal" style={tint(c.alerts.length ? '#FB7185' : '#34D399')}>
          <span className="mblb">{c.alertT}</span>
          {c.alerts.map((a: any) => <button key={a.key} type="button" aria-haspopup="dialog" onClick={a.go}><i />{a.t}<Icon d={ICON.chevron} size={14} /></button>)}
          {!c.alerts.length && <Status col="#34D399">All clear</Status>}
        </div>
      </div>
      <div className="mbcs">{c.cols.map((k: any) => <Column key={k.key} c={k} />)}</div>
    </div>
  );
}

export function Spotlight({ v }: any) {
  return (
    <main className="ps">
      <People v={v} />
      <section className="psv" aria-label={v.cur.name}>
        <div className="psx">
          <button type="button" className="mbx" aria-label="Previous person" title="Previous" onClick={v.prev}><Icon d={ICON.prev} /></button>
          <button type="button" className="mbx" aria-label={v.play ? 'Pause sequence' : 'Resume sequence'} title={v.play ? 'Pause' : 'Play'} onClick={v.togglePlay}><Icon d={v.play ? ICON.pause : ICON.play} /></button>
          <button type="button" className="mbx" aria-label="Next person" title="Next" onClick={v.next}><Icon d={ICON.chevron} /></button>
          <span>{v.spCount}</span>
          {/* The line is the clock of the sequence: when it is full, the next person comes. */}
          <i className={v.held ? 'held' : ''}><u key={v.cur.key} onAnimationEnd={v.next} /></i>
          <button type="button" className="psd" aria-haspopup="dialog" onClick={v.pfOpen}>Profile details</button>
        </div>
        <Person key={v.cur.key} c={v.cur} onProfile={v.pfOpen} />
      </section>
    </main>
  );
}

function TaskPopup({ m }: any) {
  return (
    <Popup label={m.title} col={m.stc} onClose={m.close} head={<><b style={{ color: m.typeCol }}>{m.type}</b><span>{m.id}</span></>}>
      <h2 className="mbpt">{m.title}</h2>
      <Status col={m.stc}>{m.st}</Status>
      <p className="mbd psds">{m.desc}</p>
      {m.issue && <p className="mbd why">{m.issue}</p>}
      <div className="mbpg"><div><b>{m.pr}<small>%</small></b></div><span className="mbbar"><i style={{ width: `${m.pr}%` }} /></span></div>
      <Facts rows={m.facts} />
    </Popup>
  );
}

function IssuePopup({ m }: any) {
  return (
    <Popup label={m.title} col="#FB7185" onClose={m.close} head={<><b>QMS issue</b><span>{m.id}</span></>}>
      <h2 className="mbpt">{m.title}</h2>
      <Status col="#FB7185">Unresolved</Status>
      <Facts rows={m.facts} />
      {m.rows.length > 0 && <div className="mbl pslk"><h3>Linked tasks</h3>{m.rows.map((r: any) => <Row key={r.id} r={r} />)}</div>}
    </Popup>
  );
}

function Field({ label, wide, children, ...input }: any) {
  return <label className={wide ? 'wide' : ''}><span className="mblb">{label}</span>{children || <input {...input} />}</label>;
}

function ProfilePopup({ p }: any) {
  return (
    <Popup label={`Profile of ${p.name}`} col={p.rc} onClose={p.close} head={<><b>Profile</b><span>{p.id}</span></>}>
      <div className="psph">
        <Face src={p.photo} flip={p.flip} />
        <div>
          <h2>{p.name}</h2>
          <span className="psro" style={{ color: p.rc }}><img src={p.rank} alt="" />{p.roleFull}<Status col={p.susp ? '#F59E0B' : '#34D399'}>{p.status}</Status></span>
        </div>
      </div>
      <div className="mbtabs">{p.tabs.map((t: any) => <button key={t.key} type="button" aria-pressed={t.on} onClick={t.go}>{t.label}</button>)}</div>
      <div className="mbpv pspv" key={p.tab}>
        {p.tab === 'ov' && (
          <>
            <dl className="psst">{p.stats.map((s: any) => <div key={s.k}><dt>{s.k}</dt><dd>{s.v}</dd></div>)}</dl>
            <Facts rows={p.info.map((r: any) => [r.k, r.v])} />
            {p.kids.length > 0 && <div className="pssc"><span className="mblb">Direct reports</span><p>{p.kids.join(' · ')}</p></div>}
            {!p.noLog && <div className="pssc"><span className="mblb">Recent changes</span>{p.log.map((l: any, i: number) => <p key={i}><time>{l.t}</time>{l.x}</p>)}</div>}
          </>
        )}
        {p.tab === 'ed' && (
          <>
            <div className="psfm">
              <Field label="Full name" value={p.d.name} onChange={p.fn} />
              <Field label="Phone" value={p.d.phone} onChange={p.fp} inputMode="tel" />
              <Field label="Sector" value={p.d.sector} onChange={p.fs} />
              <Field label="Region / country" value={p.d.region} onChange={p.fr} />
              <Field label="Camp / tent scope" value={p.d.scope} onChange={p.fc} />
              <Field label="Location tag" value={p.d.tag} onChange={p.ft} />
              {!p.isRoot && <Field label="Reports to" wide><select value={p.d.reports} onChange={p.fb}>{p.mgrs.map((m: string) => <option key={m}>{m}</option>)}</select></Field>}
            </div>
            <div className="mbac end"><button type="button" onClick={p.reset}>Reset</button><button type="button" className="go" onClick={p.save}>Save changes</button></div>
          </>
        )}
        {p.tab === 'rk' && (
          <>
            <ol className="psld">{p.ladder.map((l: any) => <li key={l.label} className={l.on ? 'on' : ''} aria-current={l.on || undefined}><i />{l.label}</li>)}</ol>
            {p.isRoot ? <p className="mbem">The General Project Manager is the top rank and cannot be changed.</p> : (
              <>
                <div className="psfm"><Field label="Note (optional)" wide value={p.note} onChange={p.onNote} placeholder="Reason for the change" /></div>
                <div className="mbac end">
                  {p.canDown && <button type="button" onClick={p.down}>Demote to {p.dnLabel}</button>}
                  {p.canUp && <button type="button" className="go" onClick={p.up}>Promote to {p.upLabel}</button>}
                </div>
              </>
            )}
          </>
        )}
        {p.tab === 'mg' && (
          <>
            {p.canAdd && (
              <>
                <h3>Add a {p.addRank}</h3>
                <div className="psfm"><Field label="Full name" value={p.nn} onChange={p.onNn} /><Field label="Phone" value={p.np} onChange={p.onNp} inputMode="tel" placeholder="+966…" /></div>
                <div className="mbac end"><button type="button" className="go" onClick={p.add}>Create profile</button></div>
              </>
            )}
            {!p.isRoot && (
              <>
                <div className="psac"><div><h3>{p.susTxt}</h3><p>{p.susSub}</p></div><button type="button" onClick={p.sus}>{p.susp ? 'Reactivate' : 'Suspend'}</button></div>
                <div className="psac red">
                  <div><h3>Delete profile</h3><p>{p.del ? p.delInfo + p.delTasks : 'Permanently removes this profile.'}</p></div>
                  {p.del ? <><button type="button" onClick={p.delNo}>Cancel</button><button type="button" className="del" onClick={p.delGo}>Confirm delete</button></> : <button type="button" className="del" onClick={p.delAsk}>Delete</button>}
                </div>
              </>
            )}
          </>
        )}
      </div>
      <p className="pser" role="alert">{p.err}</p>
    </Popup>
  );
}

export function SpotlightPopups({ v }: any) {
  return (
    <>
      <Soft>{v.spIssue && <IssuePopup m={v.spIssue} />}</Soft>
      <Soft>{v.spTask && <TaskPopup key={v.spTask.id} m={v.spTask} />}</Soft>
      <Soft>{v.pfv && <ProfilePopup p={v.pfv} />}</Soft>
      <div className="psto" role="status">{v.pfToast && <Status col="#34D399">{v.pfToast}</Status>}</div>
    </>
  );
}
