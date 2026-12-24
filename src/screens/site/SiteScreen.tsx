/**
 * Tents screen with the real camps of Hajj 2027: the map in three looks (radar, detailed, realistic), the countries and
 * their camps, the record of each camp, and every tent with its real plan, contents and measures.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react';
import './site.css';
import { Stage } from '../../dc/Stage';
import type { ShellProps } from '../../dc/types';
import { GpmHeader } from '../../shell/GpmHeader';
import { ViewSwitch, type TentsView } from '../tents/ViewSwitch';
import { CompanyLogo } from '../contractor/logos';
import { useIssues, type Issue } from '../qms/issues';
import { CAMPS, COUNTRIES, KINDS, KIND_ONE, KIND_ORDER, PARCELS, PLACES, POIS, SECTORS, SECTOR_NAMES, TENTS, THINGS, areaOf, areaWorld, countryOf, handover, issueLine, openIssues, rowsOf, typeName, words, type IssueMap, type Row, type Text, type Words } from './data';
import { firmsOf } from './contractors';
import { QIBLA, SiteMap, VIEW, type Mode } from './field';
import { middle } from './drone';
import { TentScene, type Dim, type TentViewName } from './inside';
import { PART, topOf } from './tents';

const STATUS: Record<Issue['status'], Text> = { awaiting: ['Awaiting approval', 'بانتظار الاعتماد'], blocked: ['Blocked', 'متوقفة'], returned: ['Sent back', 'أُعيدت'], approved: ['Approved', 'معتمدة'] };
const MODES: { id: Mode; name: Text; d: string }[] = [
  { id: 'auto', name: ['Auto', 'تلقائي'], d: 'M12 3a9 9 0 109 9M12 3l3 3M12 3l-3 3' },
  { id: 'overview', name: ['Overview', 'نظرة عامة'], d: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z' },
  { id: 'top', name: ['Top-down', 'علوي'], d: 'M3 3h18v18H3zM3 12h18M12 3v18' },
  { id: 'street', name: ['Street', 'الشارع'], d: 'M4 21L9 3M20 21L15 3M12 5v3M12 11v3M12 17v3' },
  { id: 'target', name: ['QMS issues', 'مشكلات الجودة'], d: 'M12 2v4M12 18v4M2 12h4M18 12h4M12 8a4 4 0 100 8 4 4 0 000-8z' },
  { id: 'hill', name: ['Hill', 'الجبل'], d: 'M3 20l6-11 4 6 3-4 5 9H3z' },
];
/** Rules and dates from the camp documents. */
const NEWS: [Text, Text][] = [
  [['Handover defects', 'عيوب التسليم'], ['report within 5 days of taking over the camp', 'يُبلَّغ عنها خلال ٥ أيام من استلام المخيم']],
  [['Mina alterations', 'تعديلات منى'], ['permit and correction deadline was 15 December 2026', 'انتهت مهلة التصاريح والتصحيح في ١٥ ديسمبر ٢٠٢٦']],
  [['Before any addition', 'قبل أي إضافة'], ['a Tasleem permit is required', 'يلزم تصريح من منصة تسليم']],
  [['Arafat', 'عرفات'], ['traditional tents are banned, only fire-resistant tents may stand', 'تُمنع الخيام التقليدية ويُسمح بالخيام المقاومة للحريق فقط']],
  [['Unlicensed work', 'أعمال بلا ترخيص'], ['fine of 50,000 SAR', 'غرامة ٥٠٬٠٠٠ ريال']],
  [['Plans', 'المخططات'], ['Kidana and Civil Defence must approve them before work starts', 'يلزم اعتماد كدانة والدفاع المدني قبل بدء العمل']],
];
const TRANSPORT: Record<string, Text> = { Klasik: ['Regular buses', 'حافلات عادية'], Mekik: ['Shuttle buses', 'حافلات ترددية'] };
const DEVELOPER: Record<string, Text> = { Kidana: ['Kidana', 'كدانة'], 'Yüklenici': ['Contractor', 'مقاول'], 'Belirtilmemiş': ['Not stated', 'غير مذكور'] };
const DIMS: Record<Dim['key'], Text> = { width: ['Width', 'العرض'], length: ['Length', 'الطول'], wall: ['Wall', 'الجدار'], top: ['Ridge', 'القمة'], bedW: ['Bed width', 'عرض السرير'], bedL: ['Bed length', 'طول السرير'], aisle: ['Aisle', 'الممر'], corridor: ['Corridor', 'الممر الرئيسي'], door: ['Door', 'الباب'] };
const SRC: Record<'assumed' | 'plan', Text> = { assumed: ['assumed', 'تقديري'], plan: ['on plan only', 'في المخطط فقط'] };
const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const tint = (v: string) => ({ '--c': v }) as CSSProperties;
const put = (el: HTMLElement | SVGElement | null, p: readonly number[] | null) => { if (!el) return; el.style.visibility = p ? 'visible' : 'hidden'; if (p) el.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; };
const Icon = ({ d, size = 18 }: { d: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

function useKeys(target: RefObject<{ steer(x: number, y: number): void } | null>, on: boolean) {
  useEffect(() => {
    if (!on) return;
    const held = new Set<string>(), go = () => { let x = 0, y = 0; held.forEach((k) => { x += ARROWS[k][0]; y += ARROWS[k][1]; }); target.current?.steer(x, y); };
    const down = (e: KeyboardEvent) => { if (!ARROWS[e.key] || (e.target as HTMLElement).closest?.('[role=menu]')) return; e.preventDefault(); held.add(e.key); go(); }, up = (e: KeyboardEvent) => { if (held.delete(e.key)) go(); }, drop = () => { held.clear(); go(); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', drop);
    return () => { drop(); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', drop); };
  }, [target, on]);
}

const arc = (r: number, from: number, to: number) => { const p = (t: number) => { const a = t * Math.PI * 2 - Math.PI / 2; return `${(110 + Math.cos(a) * r).toFixed(2)} ${(110 + Math.sin(a) * r).toFixed(2)}`; }; return `M${p(from)}A${r} ${r} 0 ${to - from > .5 ? 1 : 0} 1 ${p(to)}`; };
/** Share of every country in the pilgrims, around how full the official places are. */
function Dial({ w, country, pilgrims, places }: { w: Words; country: number; pilgrims: number; places: number }) {
  const total = CAMPS.reduce((a, k) => a + k.pilgrims, 0); let at = 0;
  return (
    <div className="dial">
      <svg viewBox="0 0 220 220" aria-hidden="true">
        {COUNTRIES.map((k, i) => { const from = at; at += k.pilgrims / total; return <path key={k.key} className="grow" pathLength="1" d={arc(98, from + .003, at - .003)} stroke={k.color} strokeWidth="9" opacity={country < 0 || country === i ? 1 : .22} />; })}
        <circle cx="110" cy="110" r="84" strokeWidth="3" className="rail" /><path key={places} className="grow fill" pathLength="1" d={arc(84, 0, Math.min(.999, pilgrims / places))} strokeWidth="3" />
        <g className="spin"><path d={`${arc(107, 0, .12)}${arc(107, .3, .36)}${arc(107, .55, .8)}`} strokeWidth="1.2" className="thin" /></g>
      </svg>
      <p><b>{w.n(pilgrims)}</b><span>{w.T('pilgrims', 'حاج')}</span><small>{w.T(`${w.n(places)} official places`, `${w.n(places)} مكان رسمي`)}</small></p>
    </div>
  );
}

function PanLine({ upright, label, thumb, onMove }: { upright?: boolean; label: string; thumb: RefObject<HTMLDivElement | null>; onMove: (v: number) => void }) {
  const grip = useRef<number | null>(null), at = (e: PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(); return upright ? 1 - ((e.clientY - b.top) / b.height) * 2 : ((e.clientX - b.left) / b.width) * 2 - 1; }, drop = () => { grip.current = null; };
  return <div ref={thumb} className={`pan ${upright ? 'v' : 'h'}`} role="slider" tabIndex={0} aria-label={label} aria-orientation={upright ? 'vertical' : 'horizontal'} aria-valuemin={-100} aria-valuemax={100} aria-valuenow={0} onPointerDown={(e) => { const now = Number(e.currentTarget.dataset.at ?? 0), v = at(e); e.currentTarget.setPointerCapture(e.pointerId); grip.current = Math.abs(v - now) < .12 ? now - v : 0; if (!grip.current) onMove(v); }} onPointerMove={(e) => { if (grip.current !== null) onMove(at(e) + grip.current); }} onPointerUp={drop} onPointerCancel={drop}><i /></div>;
}
const setPan = (el: HTMLDivElement | null, v: number) => { if (!el) return; const at = Math.max(-1, Math.min(1, v)).toFixed(3); if (el.dataset.at === at) return; el.dataset.at = at; el.style.setProperty('--at', at); el.setAttribute('aria-valuenow', String(Math.round(+at * 100))); };

/* ---------- one tent ---------- */
/** What the panel of a tent lists: the things in it, or the contractors who deliver them. */
type SideTab = 'items' | 'firms';
export function TentDetail({ tent, holo, issues, w, first = 'exterior', firstDims = false, firstPart = '', firstTab = 'items', onScene, onClose }: { tent: number; holo: boolean; issues: IssueMap; w: Words; first?: TentViewName; firstDims?: boolean; firstPart?: string; firstTab?: SideTab; onScene?: (s: TentScene) => void; onClose: () => void }) {
  const { T, X, n, N, ar } = w, t = TENTS[tent], tpl = t.tpl!, issue = issues.get(tent);
  const [view, setView] = useState<TentViewName>(first), [dims, setDims] = useState(firstDims), [part, setPart] = useState(firstPart), [tab, setTab] = useState<SideTab>(firstTab), [failed, setFailed] = useState(false);
  const rows = useMemo(() => rowsOf(t), [t]);
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<TentScene | null>(null), box = useRef<HTMLDivElement>(null), tags = useRef<(HTMLElement | null)[]>([]), tag = useRef<HTMLElement>(null), live = useRef({ part });
  useEffect(() => { live.current = { part }; });
  const [list, setList] = useState<Dim[]>([]);
  useEffect(() => {
    let s: TentScene;
    try {
      s = new TentScene(canvas.current!, { holo, still: still(), onFrame: (v) => {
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
    scene.current = s; s.setTent(tent); setList(s.dimList); onScene?.(s);
    return () => { s.destroy(); scene.current = null; };
  }, [tent, holo, onScene]);
  useEffect(() => { const s = scene.current; if (!s) return; s.setView(view); s.dims = dims || view === 'plan'; s.ar = ar; s.part = part ? PART[part] : -1; s.bad = issue ? PART[issueLine(issue, t)] : -1; }, [view, dims, part, issue, t, ar, tent, holo]);
  useKeys(scene, true);
  useEffect(() => { const from = document.activeElement as HTMLElement | null; box.current?.focus(); const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', key); return () => { window.removeEventListener('keydown', key); from?.focus?.(); }; }, [onClose]);
  const views: [TentViewName, string][] = [['exterior', holo ? T('Whole tent', 'الخيمة كاملة') : T('Exterior', 'من الخارج')], ['open', T('Roof lifted', 'رفع السقف')], ['interior', T('Interior', 'من الداخل')], ['plan', T('Plan', 'المخطط')]];
  const m = (v: number) => `${N(Number.isInteger(v) ? v : v.toFixed(2))} ${T('m', 'م')}`;
  const facts: [string, string][] = [[T('Size', 'المقاس'), `${N(t.w)} × ${N(t.l)} ${T('m', 'م')}`], [T('Floor', 'الأرضية'), `${N(t.w * t.l)} ${T('m²', 'م²')}`], [T('Wall / ridge', 'الجدار / القمة'), `${N(tpl.wall_h)} / ${N(topOf(tpl))} ${T('m', 'م')}`]];
  if (t.kind === 'pilgrim') facts.push([T('Per pilgrim', 'لكل حاج'), `${n(t.w * t.l / t.pilgrims, 2)} ${T('m²', 'م²')}`]);
  const firms = useMemo(() => firmsOf(t, issue), [t, issue]), line = issue ? issueLine(issue, t) : '';
  const picked = firms.flatMap((f) => f.rows).find((r) => r.key === part) ?? rows.find((r) => r.key === part);
  const row = (r: Row, bad: boolean) => <button key={r.key} type="button" className={`rw${bad ? ' bad' : ''}`} aria-pressed={part === r.key} onClick={() => setPart(part === r.key ? '' : r.key)} title={THINGS[r.key].rule ? N(X(THINGS[r.key].rule!)) : undefined}><span>{N(X(THINGS[r.key].name))}</span>{r.src !== 'doc' && r.key !== 'shell' && <em>{X(SRC[r.src])}</em>}<b>{n(r.count)}</b></button>;
  return (
    <div className="pop" role="dialog" aria-modal="true" aria-label={`${w.tent(tent)}, ${w.place(tent)}`} tabIndex={-1} ref={box}>
      <div className="popbg" onClick={onClose} />
      <div className="popc">
        <canvas ref={canvas} role="img" aria-label={T('3D model of the tent with everything in it. Drag to turn, scroll to zoom, arrow keys to walk inside.', 'نموذج ثلاثي الأبعاد للخيمة بكل محتوياتها. اسحب للتدوير، ومرّر للتكبير، واستخدم الأسهم للمشي في الداخل.')} />
        <div className="popv" aria-hidden="true" />
        {failed && <p className="nogl">{T('3D view is not available on this device', 'العرض ثلاثي الأبعاد غير متاح على هذا الجهاز')}</p>}
        <div className="labs" dir="ltr">
          {list.map((d, i) => <span key={d.key} className="dim" ref={(el) => { tags.current[i] = el; }}><span dir={ar ? 'rtl' : 'ltr'}><b>{m(d.m)}</b>{X(DIMS[d.key])}</span></span>)}
          <span className="ptag" ref={tag}>{picked && <span dir={ar ? 'rtl' : 'ltr'}><b>{n(picked.count)}</b>{X(THINGS[picked.key].name)}</span>}</span>
        </div>
        <div className="poph">
          <h2>{w.tent(tent)}</h2>
          <p>{w.place(tent)}{T(', ', '، ')}{X(SECTOR_NAMES[t.sector])}</p>
          <p className="ty">{X(KIND_ONE[t.kind])}{T(', ', '، ')}{N(X(typeName(tpl))).replace(/^[A-Z](?=[a-z])/, (q) => q.toLowerCase())}</p>
        </div>
        <aside className="side">
          {t.kind === 'pilgrim' && <p className="big">{n(t.pilgrims)}<span>{T(`pilgrims, room for ${tpl.capacity}`, `حاجًا، وتتسع لـ ${N(tpl.capacity)}`)}</span></p>}
          <dl className="fx">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {issue && <div className="iss"><h3>{X(issue.title)}</h3><p>{X(STATUS[issue.status])}{T(', ', '، ')}{X(issue.contractor)}, <span dir="ltr">{N(issue.id)}</span></p></div>}
          <div className="tabs" role="group" aria-label={T('In this tent', 'في هذه الخيمة')}>
            <button type="button" aria-pressed={tab === 'items'} onClick={() => setTab('items')}>{T('Contents', 'المحتويات')}</button>
            <button type="button" aria-pressed={tab === 'firms'} onClick={() => setTab('firms')}>{T('Contractors', 'المقاولون')}<b>{N(firms.length)}</b></button>
          </div>
          {tab === 'items' ? <div className="rows">{rows.map((r) => row(r, line === r.key))}</div> : (
            <div className="rows firms" tabIndex={0} role="region" aria-label={T('Contractors', 'المقاولون')}>
              {firms.map(({ firm, rows: own, issue: open }) => (
                <section key={firm.k}>
                  <h4><CompanyLogo id={firm.k} /><span>{X(firm.n)}<small>{X(firm.spec)}</small></span></h4>
                  {open && <p className="bad">{X(open.title)}</p>}
                  {own.map((r) => row(r, !!open && line === r.key))}
                </section>
              ))}
            </div>
          )}
          <p className="rule">{tab === 'firms' ? T('Contractors are sample data until the contracts are entered.', 'المقاولون بيانات تجريبية إلى حين إدخال العقود.') : picked?.rule ? `${T('Rule', 'القاعدة')}: ${N(X(picked.rule))}` : t.kind === 'wc' ? T('Placeholder: the existing toilet blocks still have to be counted on site.', 'مؤقت: يلزم حصر دورات المياه القائمة في الموقع.') : T('Quantities follow the camp documents; "assumed" ones have no clause.', 'الكميات حسب وثائق المخيم، والتقديري منها بلا بند.')}</p>
        </aside>
        <div className="seg" role="group" aria-label={T('View', 'العرض')}>
          {views.map(([id, name]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{name}</button>)}
          <i />
          <button type="button" aria-pressed={dims || view === 'plan'} disabled={view === 'interior' || view === 'plan'} onClick={() => setDims(!dims)}><Icon size={17} d="M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4" />{T('Measures', 'المقاسات')}</button>
          {view === 'interior' && <span className="hint">{T('Drag to look around, arrow keys to walk, scroll to zoom', 'اسحب للنظر حولك، والأسهم للمشي، ومرّر للتكبير')}</span>}
        </div>
        <button type="button" className="x" aria-label={T('Close', 'إغلاق')} onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" size={22} /></button>
      </div>
    </div>
  );
}

/* ---------- one camp ---------- */
function CampCard({ w, camp, sector, kit, onKit }: { w: Words; camp: number; sector: number; kit: boolean; onKit: () => void }) {
  const { T, X, n, N } = w, k = CAMPS[camp], a = areaOf(camp, sector), ps = PARCELS.filter((p) => p.camp === camp && p.sector === sector), m2 = T('m²', 'م²'), r = a.corridor_rules, e = a.camp_level;
  const max = Math.max(...Object.values(a.tents)), facts: [string, string][] = [
    [T('Pilgrims', 'الحجاج'), n(k.pilgrims)], [T('Official places', 'الأماكن الرسمية'), n(k.official_capacity)],
    [T('Ground', 'الأرض'), `${n(a.area_m2)} ${m2}`], [T('Open ground', 'المساحة المفتوحة'), `${n(a.open_area_m2)} ${m2}`],
    [T('Ground per pilgrim', 'الأرض لكل حاج'), `${n(a.m2_per_pilgrim_parcel, 2)} ${m2}`], [T('Tent per pilgrim', 'الخيمة لكل حاج'), `${n(a.m2_per_pilgrim_tent, 2)} ${m2}`],
    [T('Class', 'الفئة'), N(k.class)],    [T('Square', 'المربع'), N(k.square)], [T('Built by', 'التطوير'), X(DEVELOPER[k.developer])],
    [T('Transport', 'النقل'), X(TRANSPORT[k.transport])], [T('Handover paper', 'محضر التسليم'), handover(camp, sector) ? T('Found', 'موجود') : T('Not found', 'غير موجود')],
    [ps.length > 1 ? T(`${ps.length} parcels`, `${N(ps.length)} قطع`) : T('Parcel', 'القطعة'), ps.length > 1 ? ps.map((p) => `${N(Math.round(p.L))}×${N(Math.round(p.S))}`).join(',  ') : `${n(ps[0].L, 1)} × ${n(ps[0].S, 1)} ${T('m', 'م')}`],
  ];
  const extra: [string, string][] = [[X(THINGS.gates.name), N(e.gates)], [X(THINGS.glass_door_fridges_1400l.name), N(e.glass_door_fridges_1400l)], [X(THINGS.ice_cream_freezers_800l.name), N(e.ice_cream_freezers_800l)], [X(THINGS.water_heaters_50l.name), N(e.water_heaters_50l)]];
  return (
    <section className="card">
      <h2 className="cn" style={tint(COUNTRIES[countryOf(camp)].color)}><i />{w.camp(camp)}</h2>
      <p className="cs">{X(COUNTRIES[countryOf(camp)].name)}{T(', camp number ', '، رقم المخيم ')}{N(k.camp_no)}</p>
      {a.shortfall > 0 && <p className="warn">{T(`${n(a.shortfall)} pilgrims have no place in ${SECTORS[sector]}`, `${n(a.shortfall)} حاجًا بلا مكان في ${X(SECTOR_NAMES[sector])}`)}</p>}
      <dl className="fx">{facts.map(([t, v]) => <div key={t} className={v.length > 17 ? 'wide' : undefined}><dt>{t}</dt><dd>{v}</dd></div>)}</dl>
      <h3>{T(`${a.tents_total} tents`, `${N(a.tents_total)} خيمة`)}</h3>
      {KIND_ORDER.filter((q) => a.tents[q]).map((q) => <p className="kd" key={q} style={{ ...tint(KINDS[q].color), '--v': `${(a.tents[q]! / max) * 100}%` } as CSSProperties}><span>{X(KINDS[q].name).split(/[:：]/)[0]}</span><b>{N(a.tents[q]!)}</b><i /></p>)}
      <h3>{T('For the whole camp', 'لكامل المخيم')}</h3>
      {extra.map(([t, v]) => <p className="ex" key={t}><span>{N(t)}</span><b>{v}</b></p>)}
      <button type="button" className="kit" aria-pressed={kit} onClick={onKit}><span>{T('Shade, mist fans and lights in the lanes', 'التظليل ومراوح الرذاذ وإنارة الممرات')}<small>{T(`at least ${r.shade_min_pct}% shade, a fan every ${r.mist_fan_max_spacing_m} m, a light every ${r.led_max_spacing_m} m`, `تظليل ${N(r.shade_min_pct)}٪ على الأقل، ومروحة كل ${N(r.mist_fan_max_spacing_m)} م، وإنارة كل ${N(r.led_max_spacing_m)} م`)}</small></span><i /></button>
    </section>
  );
}

export interface SiteStart { country?: number; camp?: number; mode?: Mode; open?: number; view?: TentViewName; dims?: boolean; part?: string; tab?: SideTab; kit?: boolean; place?: number; target?: number; onMap?: (m: SiteMap) => void; onTent?: (s: TentScene) => void }
export function SiteScreen({ view: look, onView, start = {}, ...shell }: ShellProps & { view: TentsView; onView: (v: TentsView) => void; start?: SiteStart }) {
  const w = useMemo(() => words(shell.lang), [shell.lang]), { T, X, n, N, ar } = w;
  const sector = Math.max(0, SECTORS.indexOf(shell.sector)), all = useIssues(), issues = useMemo(() => openIssues(all), [all]), holo = look !== 'real';
  const [mode, setMode] = useState<Mode>(start.mode ?? (still() ? 'overview' : 'auto')), [country, setCountry] = useState(start.country ?? (start.camp !== undefined ? countryOf(start.camp) : -1)), [camp, setCamp] = useState(start.camp ?? -1);
  const [target, setTarget] = useState(start.target ?? -1), [filmed, setFilmed] = useState<[number, number]>([-1, -1]), [hover, setHover] = useState(-1), [open, setOpen] = useState(start.open ?? -1), [place, setPlace] = useState(start.place ?? -1), [kit, setKit] = useState(start.kit ?? false), [failed, setFailed] = useState(false);
  const contacts = useMemo(() => [...issues.keys()].filter((t) => TENTS[t].sector === sector), [issues, sector]);
  const tour = useMemo(() => contacts.filter((t) => (camp >= 0 ? TENTS[t].camp === camp : country < 0 || countryOf(TENTS[t].camp) === country)), [contacts, camp, country]);
  const spot = mode === 'auto' ? filmed[0] : mode === 'target' ? (tour.includes(target) ? target : tour[0] ?? -1) : -1, aim = mode === 'target' ? spot : -1;

  const canvas = useRef<HTMLCanvasElement>(null), map = useRef<SiteMap | null>(null), names = useRef<(HTMLElement | null)[]>([]), pins = useRef(new Map<number, HTMLElement>()), roads = useRef<(HTMLElement | null)[]>([]), sight = useRef<HTMLButtonElement>(null), tip = useRef<HTMLSpanElement>(null), qib = useRef<HTMLSpanElement>(null), across = useRef<HTMLDivElement>(null), ahead = useRef<HTMLDivElement>(null);
  const [first] = useState(start);
  const mids = useMemo(() => CAMPS.map((_, i) => middle(i, sector)), [sector]), order = useMemo(() => CAMPS.map((_, i) => i).sort((a, b) => CAMPS[b].pilgrims - CAMPS[a].pilgrims), []), streets = useMemo(() => areaWorld(sector).names.filter((r) => (/[^\d]/.test(r[0]) || r[5] < 2) && (ar || !!r[1] || !/[\u0600-\u06ff]/.test(r[0]))).sort((a, b) => b[6] - a[6]).slice(0, 26), [sector, ar]);
  const live = useRef({ spot, mode, camp, country, mids, filmed, streets, sector, ar }); useEffect(() => { live.current = { spot, mode, camp, country, mids, filmed, streets, sector, ar }; });

  useEffect(() => {
    let f: SiteMap;
    try {
      f = new SiteMap(canvas.current!, { look, still: still(), onPick: (t) => { if (TENTS[t].tpl) setOpen(t); }, onHover: setHover, onShot: (t, c) => setFilmed([t, c]), onFrame: (s) => {
        const L = live.current, inside = (p: readonly number[] | null) => { if (!p) return null; const x = L.ar ? 1920 - p[0] : p[0]; return x > 430 && x < 1530 && p[1] > 90 && p[1] < 870 ? p : null; }, taken: number[][] = [];
        const room = (p: readonly number[] | null, wd: number) => { if (!p) return null; const b = [p[0] - wd / 2, p[1] - 13, p[0] + wd / 2, p[1] + 13]; if (taken.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) return null; taken.push(b); return p; };
        const calm = s.act < 0 && !s.lighting && L.mode !== 'street';
        order.forEach((i) => { const el = names.current[i]; if (!el) return; const of = L.camp >= 0 ? i === L.camp : L.country < 0 || countryOf(i) === L.country, [x, z] = L.mids[i], ok = calm && (of || s.far < 900) && !(L.mode === 'auto' && !s.wide && s.far < 90); put(el, ok ? room(inside(s.project(x, s.ground(x, z) + (s.far > 900 ? 6 : 12), z)), i === L.camp ? 120 : 74) : null); });
        roads.current.forEach((el, i) => { const r = L.streets[i]; if (!el || !r) return put(el, null); put(el, calm && s.far > 300 ? room(inside(s.project(r[2], s.ground(r[2], r[3]) + 1, r[3])), (el.firstElementChild as HTMLElement).offsetWidth + 14) : null); });
        pins.current.forEach((el, i) => { const p = POIS[L.sector][i]; put(el, p ? inside(s.project(p.x, s.ground(p.x, p.z) + 6, p.z)) : null); });
        const at = L.spot >= 0 ? TENTS[L.spot] : null; put(sight.current, at ? inside(s.project(at.x, s.ground(at.x, at.z) + 2, at.z)) : null);
        const h = s.hover >= 0 ? TENTS[s.hover] : null; put(tip.current, h ? s.project(h.x, s.ground(h.x, h.z) + 4.6, h.z) : null);
        const V = VIEW[L.sector], q = QIBLA[L.sector] * Math.PI / 180, qx = V.x + Math.sin(q) * V.r * 1.12, qz = V.z - Math.cos(q) * V.r * 1.12; put(qib.current, s.look !== 'real' && s.far > V.r ? inside(s.project(qx, 20, qz)) : null);
        const [px, pz] = s.panned(); setPan(across.current, px); setPan(ahead.current, pz);
      } });
    } catch { setFailed(true); return; }
    map.current = f; first.onMap?.(f);
    return () => { f.destroy(); map.current = null; };
    // One scene serves the three looks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { map.current?.setLook(look === 'real' ? 'real' : look); }, [look]);
  useEffect(() => { map.current?.setData([...issues.keys()], ar); }, [issues, ar]);
  useEffect(() => { map.current?.power(sector); }, [sector]);
  useEffect(() => { const f = map.current; if (f) { f.tour = tour; f.go(mode, country, camp, aim); } }, [mode, country, camp, aim, tour, sector]);
  useEffect(() => { if (map.current) map.current.kit = kit; }, [kit]);
  useEffect(() => { if (map.current) map.current.paused = open >= 0; }, [open]);
  useKeys(map, open < 0);
  const settle = () => { if (mode === 'target' || mode === 'hill') setMode('overview'); };
  const pickCountry = (i: number) => { setCamp(-1); setCountry(country === i ? -1 : i); settle(); }, pickCamp = (i: number) => { const on = camp !== i; setCamp(on ? i : -1); if (on) setCountry(countryOf(i)); setMode('overview'); };
  const [close] = useState(() => () => setOpen(-1));

  const set = camp >= 0 ? [camp] : country >= 0 ? COUNTRIES[country].camps : CAMPS.map((_, i) => i), sum = (f: (i: number) => number) => set.reduce((a, i) => a + f(i), 0);
  const pilgrims = sum((i) => CAMPS[i].pilgrims), figures: [string, string, string?][] = [[T('Tents', 'الخيام'), n(sum((i) => areaOf(i, sector).tents_total))], [T('Pilgrims', 'الحجاج'), n(pilgrims)], [T('Camp ground, m²', 'أرض المخيمات، م²'), n(sum((i) => areaOf(i, sector).area_m2))]];
  const short = sum((i) => areaOf(i, sector).shortfall); if (short) figures.push([T('Without a place', 'بلا مكان'), n(short), 'amber']); figures.push([T('QMS issues', 'مشكلات الجودة'), n(tour.length), tour.length ? 'red' : '']);
  const title = country >= 0 ? X(COUNTRIES[country].name) : X(SECTOR_NAMES[sector]), dir = ar ? 'rtl' : 'ltr';
  const shownCamp = camp >= 0 ? camp : -1;

  return (
    <Stage className={`sc-site ${holo ? 'holo' : 'real'}`} onNavigate={shell.onNavigate}>
      <div dir={dir} className={`scr ${ar ? 'rtl' : ''}`}>
        <GpmHeader {...shell} active="camp" />
        <main>
          <canvas ref={canvas} className="map" role="img" aria-label={T('3D map of the camps. Drag to turn, scroll to zoom, arrow keys to move, click a tent to open it.', 'خريطة ثلاثية الأبعاد للمخيمات. اسحب للتدوير ومرّر للتكبير واستخدم الأسهم للتحريك واضغط على خيمة لفتحها.')} />
          <div className="veil" aria-hidden="true" />
          {failed && <p className="nogl">{T('3D view is not available on this device', 'العرض ثلاثي الأبعاد غير متاح على هذا الجهاز')}</p>}
          <div className="labs" dir="ltr">
            {streets.map((r, i) => <span key={`${sector}-${i}`} className="st" ref={(el) => { roads.current[i] = el; }}><span>{ar ? r[0] : r[1] ?? r[0]}</span></span>)}
            {CAMPS.map((k, i) => <button key={k.code} type="button" tabIndex={-1} aria-hidden="true" className={`cl${camp === i ? ' on' : ''}`} style={tint(COUNTRIES[countryOf(i)].color)} ref={(el) => { names.current[i] = el; }} onClick={() => pickCamp(i)}><span>{N(k.code)}</span></button>)}
            {place >= 0 && POIS[sector].map((p, i) => (PLACES[place].kinds.includes(p.kind) ? <span key={`${sector}-${i}`} className="pin" style={tint(PLACES[place].color)} ref={(el) => { if (el) pins.current.set(i, el); else pins.current.delete(i); }}><span title={X(p.name)}><Icon size={15} d={PLACES[place].icon} /></span></span> : null))}
            <span className="qib" ref={qib}><span dir={dir}><Icon size={20} d="M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9M4 11.5l8 4 8-4" />{T('Qibla', 'القبلة')}</span></span>
            <button type="button" className={`sight${spot >= 0 ? '' : ' off'}`} ref={sight} tabIndex={spot >= 0 ? 0 : -1} aria-label={spot >= 0 ? w.tent(spot) : ''} onClick={() => setOpen(spot)}>
              {spot >= 0 && <span key={spot}><svg viewBox="-150 -150 300 300" aria-hidden="true"><g className="spin"><circle r="118" pathLength="120" strokeDasharray="22 8 4 6" /></g><g className="snap"><path d="M-92 -62V-92H-62M62 -92H92V-62M92 62V92H62M-62 92H-92V62" strokeWidth="3" /></g><path d="M94 -94L150 -150" /></svg><span className="cap" dir={dir}><b>{w.tent(spot)}</b><em>{X(issues.get(spot)?.title ?? ['', ''])}</em><small>{w.place(spot)}</small></span></span>}
            </button>
            <span className={`tip${hover >= 0 && hover !== spot ? '' : ' off'}`} ref={tip}>{hover >= 0 && <span dir={dir}><b>{w.tent(hover)}</b>{X(KIND_ONE[TENTS[hover].kind])}{TENTS[hover].pilgrims > 0 && `${T(', ', '، ')}${n(TENTS[hover].pilgrims)} ${T('pilgrims', 'حاجًا')}`}</span>}</span>
          </div>
          {!holo && <><PanLine label={T('Move the map left and right', 'تحريك الخريطة يمينًا ويسارًا')} thumb={across} onMove={(v) => map.current?.pan(v, null)} /><PanLine upright label={T('Move the map forward and back', 'تحريك الخريطة للأمام والخلف')} thumb={ahead} onMove={(v) => map.current?.pan(null, v)} /></>}

          <ViewSwitch view={look} lang={shell.lang} onView={onView} />
          <nav className="left" aria-label={T('Countries and camps', 'الدول والمخيمات')}>
            <h1>{title}</h1>
            <p className="sub">{(() => { const c = country >= 0 ? COUNTRIES[country].camps.length : CAMPS.length, at = country >= 0 ? `${X(SECTOR_NAMES[sector])}${T(', ', '، ')}` : ''; return at + T(`${c} ${c === 1 ? 'camp' : 'camps'}, Hajj 2027`, `${N(c)} ${c > 10 ? 'مخيمًا' : 'مخيمات'}، حج ٢٠٢٧`); })()}</p>
            <Dial w={w} country={country} pilgrims={pilgrims} places={sum((i) => CAMPS[i].official_capacity)} />
            {COUNTRIES.map((k, i) => {
              const bad = contacts.filter((t) => countryOf(TENTS[t].camp) === i).length;
              return (
                <div key={k.key} className="ctry">
                  <button type="button" className="row" aria-pressed={country === i} onClick={() => pickCountry(i)}><i className="key" style={tint(k.color)} /><span>{X(k.name)}</span>{bad > 0 && <em aria-label={T(`${bad} QMS issues`, `${N(bad)} مشكلات جودة`)}>{N(bad)}</em>}<b>{n(k.pilgrims)}</b></button>
                  {country === i && <div className="chips">{k.camps.map((c) => <button key={c} type="button" aria-pressed={camp === c} className={contacts.some((t) => TENTS[t].camp === c) ? 'bad' : ''} onClick={() => pickCamp(c)}>{N(CAMPS[c].code)}</button>)}</div>}
                </div>
              );
            })}
            {country < 0 && <><h2>{T('Public places nearby', 'المرافق العامة القريبة')}</h2>{PLACES.map((g, i) => { const c = POIS[sector].filter((p) => g.kinds.includes(p.kind)).length; return c ? <button key={g.id} type="button" className="row s" aria-pressed={place === i} onClick={() => setPlace(place === i ? -1 : i)}><Icon size={17} d={g.icon} /><span>{X(g.name)}</span><b>{N(c)}</b></button> : null; })}</>}
          </nav>

          <aside className="right" aria-label={T('Details', 'التفاصيل')}>
            {shownCamp >= 0 && <CampCard w={w} camp={shownCamp} sector={sector} kit={kit} onKit={() => setKit(!kit)} />}
            {(shownCamp < 0 || tour.length > 0) && <h2>{T('Tents with a QMS issue', 'خيام بها مشكلة جودة')}</h2>}
            {tour.map((t) => <button key={t} type="button" className="con" aria-pressed={t === spot} onClick={() => { setTarget(t); setMode('target'); if (t === spot) setOpen(t); }}><b>{N(TENTS[t].number)}</b><span>{X(issues.get(t)!.title)}<small>{w.place(t)}</small></span></button>)}
            {!tour.length && shownCamp < 0 && <p className="none">{T('No QMS issue here', 'لا توجد مشكلة جودة هنا')}</p>}
          </aside>

          <div className="foot">
            <dl>{figures.map(([t, v, k]) => <div key={t}><dt>{t}</dt><dd className={k}>{v}</dd></div>)}</dl>
            <div className="cams" role="group" aria-label={T('Camera', 'الكاميرا')}>
              {MODES.map((m) => <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => { if (m.id === 'target') { if (!tour.length) return; setTarget(mode === 'target' ? tour[(tour.indexOf(spot) + 1) % tour.length] : tour.includes(target) ? target : tour[0]); } setMode(m.id); }}><Icon d={m.d} />{X(m.name)}</button>)}
            </div>
          </div>
          <div className="news"><div>{[...NEWS, ...NEWS].map(([a, b], i) => <span key={i} aria-hidden={i >= NEWS.length}><b>{X(a)}</b>{X(b)}</span>)}</div></div>
          <p className="src" dir="ltr">© OpenStreetMap contributors, Overture Maps. Heights: SRTM</p>
        </main>
        {open >= 0 && <TentDetail key={open} tent={open} holo={holo} issues={issues} w={w} first={first.view} firstDims={first.dims} firstPart={first.part} firstTab={first.tab} onScene={first.onTent} onClose={close} />}
      </div>
    </Stage>
  );
}
export default SiteScreen;
