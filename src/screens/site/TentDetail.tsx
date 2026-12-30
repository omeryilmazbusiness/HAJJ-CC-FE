/** One tent with its real plan, contents and measures, and who delivers them. */
import { OPENED, useLeaving } from '../../shell/Soft';
import { useEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react';
import './site.css';
import { FirmLogo } from '../contractor/logos';
import { STATUS } from '../qms/ui';
import { firmsOf, useCampParts } from './contractors';
import { KIND_ONE, SECTOR_NAMES, TENTS, allOf, issueLine, thing, typeName, type IssueMap, type Row, type Text, type Words } from './data';
import { TentScene, type Dim, type TentViewName } from './inside';
import { STATES, allRows, stateInfo, stateOf, thingOf, type State } from './progress';
import { ItemsForm, PartsForm } from './TentEdit';
import { PART, topOf } from './tents';
import { Icon, put, still, useDialog, useKeys } from './ui';

const DIMS: Record<Dim['key'], Text> = { width: ['Width', 'العرض'], length: ['Length', 'الطول'], wall: ['Wall', 'الجدار'], top: ['Ridge', 'القمة'], bedW: ['Bed width', 'عرض السرير'], bedL: ['Bed length', 'طول السرير'], aisle: ['Aisle', 'الممر'], corridor: ['Corridor', 'الممر الرئيسي'], door: ['Door', 'الباب'] };
const SRC: Partial<Record<Row['src'], Text>> = { assumed: ['assumed', 'تقديري'], plan: ['on plan only', 'في المخطط فقط'] };

/** Things that stand outside or can be seen from there. */
const OUTSIDE = new Set(['shell', 'door', 'ramp', 'hvac']);
/** The mark of a state: a tick, a half circle or an empty ring, so that it also reads without the colour. */
const Mark = ({ id }: { id: State }) => <svg className="mk" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" />{id === 'done' ? <path className="tick" d="M5 8.2l2.1 2.1L11 6.2" /> : id === 'doing' ? <path className="half" d="M8 1.8a6.2 6.2 0 010 12.4z" /> : null}</svg>;

/** What the panel of a tent lists: the things in it, or the contractors who deliver them. */
export type SideTab = 'items' | 'firms';
export function TentDetail({ tent, holo, issues, w, first = 'exterior', firstDims = false, firstPart = '', firstTab = 'items', onScene, onClose }: { tent: number; holo: boolean; issues: IssueMap; w: Words; first?: TentViewName; firstDims?: boolean; firstPart?: string; firstTab?: SideTab; onScene?: (s: TentScene) => void; onClose: () => void }) {
  const { T, X, n, N, ar } = w, t = TENTS[tent], tpl = t.tpl!, issue = issues.get(tent);
  const [view, setView] = useState<TentViewName>(first), [dims, setDims] = useState(firstDims), [part, setPart] = useState(firstPart), [tab, setTab] = useState<SideTab>(firstTab), [failed, setFailed] = useState(false);
  const { state: known, parts } = useCampParts(t.live ? { id: t.live.campId } : { sector: t.sector, camp: t.camp });
  /** A form is open in the panel. */
  const [edit, setEdit] = useState(false);
  // The tour runs until the viewer touches the window, and goes on from there with Auto.
  const [auto, setAuto] = useState(() => !still());
  const rows = useMemo(() => allRows(t), [t]);
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<TentScene | null>(null), tags = useRef<(HTMLElement | null)[]>([]), tag = useRef<HTMLElement>(null), labels = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), live = useRef({ part });
  useEffect(() => { live.current = { part: part && thingOf(part, t) }; });
  const [list, setList] = useState<Dim[]>([]);
  const [ready, setReady] = useState(false), leaving = useLeaving();
  // The model is built once the window has opened, because that work would make the opening stutter.
  useEffect(() => {
    let s: TentScene | null = null;
    const build = () => { try {
      s = new TentScene(canvas.current!, { holo, still: still(), onTurn: setView, onFrame: (v) => {
        labels.current!.style.opacity = v.lamp.toFixed(2); bar.current!.style.setProperty('--leg', v.passed.toFixed(3));
        // Labels that would cover each other slide up or down, with a line back to the measure.
        const placed: number[][] = [];
        v.dimList.forEach((d, i) => {
          const el = tags.current[i]; if (!el) return;
          const p = v.shows(d) ? v.project([(d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2, (d.a[2] + d.b[2]) / 2]) : null; put(el, p);
          if (!p) { el.dataset.dy = ''; return; }
          const free = (dy: number) => placed.every(([x, y]) => Math.abs(x - p[0]) > 112 || Math.abs(y - p[1] - dy) > 54), was = el.dataset.dy ? Number(el.dataset.dy) : null;
          let to = 0;
          for (let s = 0; s < 260 && !free(to); s += 6) { const side = was !== null && was < 0 ? -1 : 1; to = s * side; if (!free(to)) to = -to; }
          const dy = was === null || v.opt.still ? to : was + (to - was) * .18;
          el.dataset.dy = String(dy); el.style.setProperty('--dy', `${dy.toFixed(1)}px`); placed.push([p[0], p[1] + to]);
        });
        const a = live.current.part ? v.model.anchors.get(live.current.part) : null; const q = a ? v.project(a) : null; if (q) q[0] = Math.min(q[0], v.w - 160); put(tag.current, q);
      } });
    } catch { setFailed(true); return; }
    scene.current = s; s.setTent(tent); setList(s.dimList); setReady(true); onScene?.(s); };
    const id = window.setTimeout(build, still() ? 0 : OPENED);
    return () => { window.clearTimeout(id); s?.destroy(); scene.current = null; };
  }, [tent, holo, onScene]);
  /** The contents as the model shows them. Other ones are drawn when they are stored. */
  const drawn = useRef(t.eq);
  useEffect(() => { if (drawn.current === t.eq) return; drawn.current = t.eq; const s = scene.current; if (s) { s.setTent(tent); setList(s.dimList); } }, [t.eq, tent]);
  useEffect(() => { scene.current?.tour(auto); }, [auto, tent, holo, ready]);
  useEffect(() => { if (leaving) scene.current?.hold(); }, [leaving]);
  useEffect(() => { const s = scene.current; if (!s) return; s.setView(view); s.dims = dims || view === 'plan'; s.ar = ar; s.part = part ? PART[thingOf(part, t)] ?? -1 : -1; if (part) s.tint = stateInfo(stateOf(part, t, parts, issue)).rgb; s.bad = issue ? PART[issueLine(issue, t)] : -1; }, [view, dims, part, parts, issue, t, ar, tent, holo, ready]);
  useKeys(scene, !edit);
  const hold = (e: SyntheticEvent) => { if (!(e.target as Element).closest('.auto')) setAuto(false); };
  // Escape leaves the form first.
  const away = useRef(onClose); useEffect(() => { away.current = edit ? () => setEdit(false) : onClose; });
  const [leave] = useState(() => () => away.current());
  const box = useDialog(leave);
  const views: [TentViewName, string][] = [['exterior', holo ? T('Whole tent', 'الخيمة كاملة') : T('Exterior', 'من الخارج')], ['open', T('Roof lifted', 'رفع السقف')], ['interior', T('Interior', 'من الداخل')], ['plan', T('Plan', 'المخطط')]];
  const m = (v: number) => `${N(Number.isInteger(v) ? v : v.toFixed(2))} ${T('m', 'م')}`;
  const facts: [string, string][] = [[T('Size', 'المقاس'), `${N(t.w)} × ${N(t.l)} ${T('m', 'م')}`], [T('Floor', 'الأرضية'), `${N(t.w * t.l)} ${T('m²', 'م²')}`], [T('Wall / ridge', 'الجدار / القمة'), `${N(tpl.wall_h)} / ${N(topOf(tpl))} ${T('m', 'م')}`]];
  if (t.kind === 'pilgrim' && t.pilgrims) facts.push([T('Per pilgrim', 'لكل حاج'), `${n(t.w * t.l / t.pilgrims, 2)} ${T('m²', 'م²')}`]);
  const firms = useMemo(() => firmsOf(t, parts, issue), [t, parts, issue]), lines = allOf(issue).map((x) => issueLine(x, t));
  const picked = firms.flatMap((f) => f.rows).find((r) => r.key === part) ?? rows.find((r) => r.key === part);
  const shown = tab === 'items' ? rows : firms.flatMap((f) => f.rows);
  // The work inside cannot be seen under the roof, so picking it from outside lifts the roof.
  const pick = (key: string) => { const on = part !== key; setPart(on ? key : ''); if (on && view === 'exterior' && !OUTSIDE.has(key)) setView('open'); };
  const stateName = (key: string) => stateInfo(stateOf(key, t, parts, issue));
  const row = (r: Row, bad: boolean) => { const st = stateName(r.key); return <button key={r.key} type="button" className={`rw ${st.id}`} aria-pressed={part === r.key} onClick={() => pick(r.key)} title={thing(r.key).rule ? N(X(thing(r.key).rule!)) : undefined}><Mark id={st.id} /><span>{N(X(thing(r.key).name))}<i className="vh">, {X(st.name)}</i></span>{bad && <em className="q">{T('QMS issue', 'مشكلة جودة')}</em>}{!bad && SRC[r.src] && r.key !== 'shell' && <em>{X(SRC[r.src]!)}</em>}<b>{n(r.count)}</b></button>; };
  return (
    <div className="pop" role="dialog" aria-modal="true" aria-label={`${w.tent(tent)}, ${w.place(tent)}`} tabIndex={-1} ref={box} onPointerDownCapture={hold} onClickCapture={hold} onKeyDownCapture={(e) => { if (e.key.startsWith('Arrow')) setAuto(false); }}>
      <div className="popbg" onClick={onClose} />
      <div className="popc">
        <canvas ref={canvas} className={ready ? 'on' : undefined} role="img" onWheel={hold} aria-label={T('3D model of the tent with everything in it. Drag to turn, scroll to zoom, arrow keys to walk inside.', 'نموذج ثلاثي الأبعاد للخيمة بكل محتوياتها. اسحب للتدوير، ومرّر للتكبير، واستخدم الأسهم للمشي في الداخل.')} />
        <div className="popv" aria-hidden="true" />
        {failed && <p className="nogl">{T('3D view is not available on this device', 'العرض ثلاثي الأبعاد غير متاح على هذا الجهاز')}</p>}
        <div className="labs" dir="ltr" ref={labels}>
          {list.map((d, i) => <span key={d.key} className="dim" ref={(el) => { tags.current[i] = el; }}><span dir={ar ? 'rtl' : 'ltr'}><b>{m(d.m)}</b>{X(DIMS[d.key])}</span></span>)}
          <span className={`ptag ${picked ? stateName(picked.key).id : ''}`} ref={tag}>{picked && <span dir={ar ? 'rtl' : 'ltr'}><b>{n(picked.count)}</b>{X(thing(picked.key).name)}<small>{X(stateName(picked.key).name)}</small></span>}</span>
        </div>
        <div className="poph">
          <h2>{w.tent(tent)}</h2>
          <p>{w.place(tent)}{T(', ', '، ')}{X(SECTOR_NAMES[t.sector])}</p>
          <p className="ty">{X(KIND_ONE[t.kind])}{T(', ', '، ')}{N(X(typeName(tpl))).replace(/^[A-Z](?=[a-z])/, (q) => q.toLowerCase())}</p>
        </div>
        <aside className="side">
          {t.kind === 'pilgrim' && <p className="big">{n(t.pilgrims)}<span>{T(`pilgrims, room for ${tpl.capacity}`, `حاجًا، وتتسع لـ ${N(tpl.capacity)}`)}</span></p>}
          <dl className="fx">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {allOf(issue).slice(0, 2).map((x) => <div key={x.id} className="iss"><h3>{X(x.title)}</h3><p>{X(STATUS[x.status].t)}{x.contractor && <>{T(', ', '، ')}{x.contractor.name}</>}{T(', ', '، ')}<span dir="ltr">{N(x.no)}</span></p></div>)}
          {allOf(issue).length > 2 && <p className="iss">{T(`${allOf(issue).length - 2} more on the QMS board`, `${N(allOf(issue).length - 2)} أخرى في لوحة الجودة`)}</p>}
          <div className="tabs" role="group" aria-label={T('In this tent', 'في هذه الخيمة')}>
            <button type="button" aria-pressed={tab === 'items'} onClick={() => { setTab('items'); setEdit(false); }}>{T('Contents', 'المحتويات')}</button>
            <button type="button" aria-pressed={tab === 'firms'} onClick={() => { setTab('firms'); setEdit(false); }}>{T('Contractors', 'المقاولون')}<b>{N(firms.length)}</b></button>
            {t.live && !edit && (tab === 'items' || known === 'ready') && <button type="button" className="ed" onClick={() => setEdit(true)}>{T('Edit', 'تعديل')}</button>}
          </div>
          {edit ? (tab === 'items' ? <ItemsForm w={w} index={tent} tent={t} onDone={() => setEdit(false)} onCancel={() => setEdit(false)} /> : <PartsForm w={w} tent={t} parts={parts.filter((p) => p.tent_number === t.number)} onDone={() => setEdit(false)} onCancel={() => setEdit(false)} />) : <>
          <ul className="states" aria-label={T('Installation status', 'حالة التركيب')}>{STATES.map((s) => <li key={s.id} className={s.id}><Mark id={s.id} />{X(s.name)}<b>{n(shown.filter((r) => stateOf(r.key, t, parts, issue) === s.id).length)}</b></li>)}</ul>
          {tab === 'items' && !Object.keys(t.eq).length && t.live ? <p className="tnone">{T('Nothing is entered for this tent yet.', 'لم يُدخل شيء لهذه الخيمة بعد.')}</p> : null}
          {tab === 'items' ? <div className={`rows${rows.length + (issue ? 3 : 0) - (t.kind === 'pilgrim' ? 0 : 4) > 18 ? ' dense' : ''}`}>{rows.map((r) => row(r, lines.includes(r.key)))}</div> : (
            <div className="rows firms" tabIndex={0} role="region" aria-label={T('Contractors', 'المقاولون')}>
              {!firms.length && <p className="rule" role="status">{known === 'loading' ? T('Loading…', 'جارٍ التحميل…') : known === 'failed' ? T('The contractors could not be loaded.', 'تعذّر تحميل المقاولين.') : T('No contractor holds a part of this tent yet.', 'لا يوجد مقاول مسؤول عن هذه الخيمة بعد.')}</p>}
              {firms.map(({ firm, rows: own, issues: open }) => (
                <section key={firm.id}>
                  <h4><FirmLogo name={firm.name} /><span>{firm.name}<small>{firm.work}</small></span></h4>
                  {open.map((x) => <p key={x.id} className="bad">{X(x.title)}</p>)}
                  {own.map((r) => row(r, open.length > 0 && lines.includes(r.key)))}
                </section>
              ))}
            </div>
          )}
          <p className="rule">{tab === 'firms' ? T('The status is the handover of the part that a thing belongs to.', 'الحالة هي حالة تسليم الجزء الذي ينتمي إليه كل بند.') : picked?.rule ? `${T('Rule', 'القاعدة')}: ${N(X(picked.rule))}` : t.kind === 'wc' ? T('Placeholder: the existing toilet blocks still have to be counted on site. The status follows the handover.', 'مؤقت: يلزم حصر دورات المياه القائمة في الموقع. الحالة حسب التسليم.') : T('Quantities follow the camp documents; "assumed" ones have no clause. The status follows the handover.', 'الكميات حسب وثائق المخيم، والتقديري منها بلا بند. الحالة حسب التسليم.')}</p></>}
        </aside>
        <div className={`seg${auto ? ' on' : ''}`} role="group" aria-label={T('View', 'العرض')} ref={bar}>
          <button type="button" className="auto" aria-pressed={auto} title={auto ? T('Stop', 'إيقاف') : T('Go on by itself', 'متابعة تلقائية')} onClick={() => setAuto(!auto)}><Icon size={17} d={auto ? 'M8 5v14M16 5v14' : 'M7 4l13 8-13 8z'} />{T('Auto', 'تلقائي')}</button>
          <i />
          {views.map(([id, name]) => <button key={id} type="button" className="vw" aria-pressed={view === id} onClick={() => setView(id)}>{name}</button>)}
          <i />
          <button type="button" aria-pressed={dims || view === 'plan'} disabled={view === 'interior' || view === 'plan'} onClick={() => setDims(!dims)}><Icon size={17} d="M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4" />{T('Measures', 'المقاسات')}</button>
          {view === 'interior' && !auto && <span className="hint">{T('Drag to look around, arrow keys to walk, scroll to zoom', 'اسحب للنظر حولك، والأسهم للمشي، ومرّر للتكبير')}</span>}
        </div>
        <button type="button" className="x" aria-label={T('Close', 'إغلاق')} onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" size={22} /></button>
      </div>
    </div>
  );
}
