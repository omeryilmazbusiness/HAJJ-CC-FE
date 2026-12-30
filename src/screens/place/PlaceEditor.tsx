/** A camp at its real place: who it is for, its boundary by coordinates, and its tents inside the boundary. A camp that is stored already comes without the first step. */
import { createCamp, createTents, numbersIn, setPlace, type CampPlace, type NewTent, type Standing } from '../../api/places';
import { explain } from '../../api/problems';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { KINDS, KIND_ONE, SECTORS, SECTOR_NAMES, TEMPLATES, campsIn, digits, words, type Kind, type Text } from '../site/data';
import { badSpots, facing, faultsOf, fill, onEdge, settle, type Fault, type Pattern, type Spot } from './check';
import { area, around, dist, readPoints, toGeo, toLocal, written, type Pt } from './geo';
import { PlaceMap, type Drawing } from './PlaceMap';
import './place.css';

const EMPTY: Drawing = { parts: [[]], part: 0, gate: null, spots: [] };
const STEPS: Text[] = [['Camp', 'المخيم'], ['Boundary', 'الحدود'], ['Tents', 'الخيام']];
const FROM: { k: string; n: Text }[] = [{ k: 'survey', n: ['Survey', 'مسح ميداني'] }, { k: 'plan', n: ['Company plan', 'مخطط الشركة'] }, { k: 'map', n: ['Map', 'الخريطة'] }];
const SIZES: [string, number, number][][] = [[['20 × 10', 20, 10], ['10 × 10', 10, 10]], [['8 × 8', 8, 8]]];
const USES: Kind[] = ['pilgrim', 'service', 'kitchen', 'dining', 'wc'];
/** As in the plans of the catalogue. */
const capacityOf = (sector: number, w: number, l: number) => Object.values(TEMPLATES).find((t) => t.kind === 'pilgrim' && t.id[0] === 'AM'[sector] && t.w === w && t.l === l)?.capacity ?? 50;
export const HOME = [{ x: -100, z: -100, s: .24 }, { x: 0, z: 0, s: .42 }];

const latin = (s: string) => s.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x)));
const pad = (n: number) => String(n).padStart(3, '0');

export interface Start {
  /** The camp in the backend, when it is stored already, and its index on the maps, or -1. */ id: string; own: number;
  sector: number; step: number; name: string; /** Id in the backend. */ region: string; people: string; from: string; d: Drawing; picked: number;
  /** Tents of the camp that have no place yet. */ loose: Omit<Spot, 'x' | 'z' | 'rot'>[];
}
export interface Region { id: string; sector: number; name: string; at?: Pt }
export interface PlaceEditorProps {
  lang: 'en' | 'ar'; start?: Partial<Start>; regions: Region[]; /** The camps that there are, to know which numbers are taken. */ camps: { sector: number; region: string; name: string }[];
  version: number; /** The way out: something was stored, or nothing. */ onClose: (stored?: { id: string; text: Text; done: boolean }) => void; onNewRegion?: (sector: number) => void;
}
export function PlaceEditor({ lang, start = {}, regions, camps, version, onClose, onNewRegion }: PlaceEditorProps) {
  const old = start.id !== undefined, own = start.own ?? -1, loose = start.loose ?? [];
  const w = useMemo(() => words(lang), [lang]), { T, N, X, n } = w;
  const [sector, setSector] = useState(start.sector ?? 1), [step, setStep] = useState(start.step ?? 0);
  const [name, setName] = useState(start.name ?? ''), [region, setRegion] = useState(start.region ?? ''), [people, setPeople] = useState(start.people ?? '');
  const [d, setD] = useState<Drawing>(start.d ?? EMPTY), [text, setText] = useState(''), [from, setFrom] = useState(start.from ?? 'survey');
  const [tool, setTool] = useState<'move' | 'corner' | 'gate' | 'tent'>('move'), [picked, setPicked] = useState(start.picked ?? -1), [frame, setFrame] = useState(0), [said, setSaid] = useState<Text | null>(null), [leaving, setLeaving] = useState(false), [busy, setBusy] = useState(false), [fault, setFault] = useState<Text | null>(null);
  const [p, setP] = useState<Pattern>({ w: SIZES[sector][0][1], l: SIZES[sector][0][2], turn: 0, deep: 2, lane: 3, gap: sector ? 0 : 2 }), [count, setCount] = useState(0);
  /** What the backend has stored already, when a later part of the saving failed. */
  const made = useRef({ id: start.id, placed: false, tried: false });
  const past = useRef<Drawing[]>([]), [, tick] = useState(0), file = useRef<HTMLInputElement>(null);
  const keep = () => { past.current = [...past.current.slice(-40), d]; tick((v) => v + 1); };
  const put = (next: Drawing) => { keep(); setD(next); };
  const undo = () => { const last = past.current.pop(); if (last) setD(last); tick((v) => v + 1); };

  const ring = d.parts[d.part], whole = d.parts.filter((r) => r.length > 2);
  const faults = useMemo(() => faultsOf(sector, ring, own, d.parts.filter((r) => r !== ring)), [sector, ring, d.parts, own, version]), others = useMemo(() => d.parts.some((r, i) => i !== d.part && faultsOf(sector, r, own).length > 0), [sector, d.parts, d.part, own, version]);
  const rest = useMemo(() => new Set(d.spots.filter((s) => start.d?.spots.includes(s)).map((s) => s.id)), [d.spots, start.d]), moved = !start.d?.gate || !d.gate || dist(start.d.gate, d.gate) > .01;
  const bad = useMemo(() => badSpots(d.spots, whole, d.gate, rest, moved), [d.spots, d.parts, d.gate, rest, moved]);
  const stand = old ? d.spots.filter((s) => s.set) : [], room = useMemo(() => (step === 2 && whole.length ? fill(whole, p, 9999, d.gate, stand).length : 0), [step, d.parts, d.gate, p, old ? d.spots : null]);
  /** Stored tents that still wait for a place, and new ones that the rows hold. */
  const waiting = loose.filter((t) => !d.spots.some((s) => s.id === t.id)), extra = d.spots.filter((s) => !s.key && !s.set).length;
  const [each, setEach] = useState(() => capacityOf(sector, p.w, p.l)), places = d.spots.filter((s) => (s.use ?? 'pilgrim') === 'pilgrim').reduce((a, s) => a + (s.key ? s.cap ?? 0 : each), 0);
  const m2 = whole.reduce((a, r) => a + area(r), 0), one = d.spots.find((s) => s.id === picked);
  const number = name.trim(), here = camps.filter((c) => c.sector === sector), bare = (s: string) => s.replace('/', '');
  const taken = here.some((c) => c.name === number) || here.some((c) => c.region === region && bare(c.name) === bare(number)), long = bare(number).length > 5;
  const land = regions.find((r) => r.id === region), lands = regions.filter((r) => r.sector === sector), home = land?.at ? { x: land.at[0], z: land.at[1], s: .9 } : HOME[sector];
  const why = (f: Fault): string => ({
    few: T('A boundary needs at least 3 corners.', 'تحتاج الحدود إلى ٣ زوايا على الأقل.'),
    crossed: T(`The boundary crosses itself at corners ${f.at.map((i) => i + 1).join(', ')}. Check their order.`, `الحدود تتقاطع مع نفسها عند الزوايا ${N(f.at.map((i) => i + 1).join('، '))}. تحقق من ترتيبها.`),
    far: T(`Corner ${f.at.map((i) => i + 1).join(', ')} is outside ${X(SECTOR_NAMES[sector])}.`, `الزاوية ${N(f.at.map((i) => i + 1).join('، '))} خارج ${X(SECTOR_NAMES[sector])}.`),
    camp: T(`It lies over camp ${f.camp}. The place is marked on the map.`, `تتداخل مع مخيم ${N(f.camp ?? '')}. الموضع محدد على الخريطة.`),
    many: T('A boundary can have 500 corners at most.', 'الحد الأقصى ٥٠٠ زاوية.'),
    part: T('It lies over another parcel of this camp. The place is marked on the map.', 'تتداخل مع قطعة أخرى من هذا المخيم. الموضع محدد على الخريطة.'),
    small: T('This is smaller than 100 m². Check the corners.', 'المساحة أقل من ١٠٠ م². تحقق من الزوايا.'),
  })[f.kind];

  const setRing = (r: Pt[], go = false) => { put({ ...d, parts: d.parts.map((q, i) => (i === d.part ? r : q)), gate: d.gate && r.length > 2 ? onEdge(d.gate, r).at : d.gate }); if (go) setFrame((v) => v + 1); };
  const take = (raw: string) => {
    const got = readPoints(raw); if (!got.points.length) { setSaid(['No coordinates were found in it.', 'لم يُعثر على إحداثيات.']); return; }
    setRing([...ring, ...got.points.map((q) => toLocal(sector, q))], true); setText('');
    const c = got.points.length, bits: Text[] = [[`${c} corners read`, `قُرئت ${N(c)} زاوية`]];
    if (got.swapped) bits.push(['latitude and longitude were the other way round and are corrected', 'كان خط العرض والطول معكوسين وتم تصحيحهما']);
    if (got.grid) bits.push(['converted from the Saudi grid', 'حُوّلت من الشبكة السعودية']);
    if (got.bad.length) bits.push([`line ${got.bad.join(', ')} was not understood`, `لم يُفهم السطر ${N(got.bad.join('، '))}`]);
    setSaid([`${bits.map((b) => b[0]).join('; ')}.`, `${bits.map((b) => b[1]).join('؛ ')}.`]);
  };
  const retype = (i: number, k: 0 | 1, v: string) => { const g = toGeo(sector, ring[i]), x = Number(latin(v).replace(/[,٫]/, '.')); if (!Number.isFinite(x) || !v.trim() || g[k].toFixed(6) === x.toFixed(6)) return; g[k] = x; setRing(ring.map((q, j) => (j === i ? toLocal(sector, g) : q))); };
  const go = (to: number) => {
    setTool('move'); setPicked(-1); setSaid(null); setFault(null); setStep(to);
    if (to === 1 && whole.length) setFrame((v) => v + 1);
    if (to === 2 && old) { const turn = stand.length ? Math.round((stand[0].rot * 180 / Math.PI % 180 + 180) % 180) : facing(whole[0]); setP((q) => ({ ...q, turn })); if (waiting.length) { keep(); setD({ ...d, spots: rows({ ...p, turn }, extra) }); } }
    if (to === 2 && !old) { const turn = facing(whole[0]); setP((q) => ({ ...q, turn })); if (!d.spots.length) { const all = fill(whole, { ...p, turn }, 9999, d.gate); setCount(all.length); setD({ ...d, spots: all }); } }
  };
  /** For a stored camp: the tents that have a place stay, the others and `more` new ones are set in rows between them. */
  const rows = (q: Pattern, more: number): Spot[] => {
    const had = new Map(d.spots.map((s) => [s.id, s.use])), last = Math.max(0, ...stand.map((s) => s.id), ...loose.map((s) => s.id));
    const need = [...loose.filter((t) => !stand.some((s) => s.id === t.id)), ...Array.from({ length: more }, (_, i) => ({ id: last + 1 + i, w: q.w, l: q.l, use: had.get(last + 1 + i) }))];
    return [...stand, ...settle(whole, q, need, stand, d.gate)];
  };
  // Tents without a place get one as soon as the editor opens at them.
  useEffect(() => { if (old && step === 2) { const { picked: at } = start; go(2); if (at !== undefined) setPicked(at); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const lay = (q: Pattern, c = count || 9999) => { setP(q); if (old) { put({ ...d, spots: rows(q, c === 9999 ? extra : c) }); setPicked(-1); return; } const use = new Map(d.spots.map((s) => [s.id, s.use])), all = fill(whole, q, c, d.gate).map((s) => ({ ...s, use: use.get(s.id) })); put({ ...d, spots: all }); setPicked(-1); };
  const click = (at: Pt) => {
    if (tool === 'corner') setRing([...ring, at]);
    if (tool === 'gate' && whole.length) { put({ ...d, gate: whole.map((r) => onEdge(at, r).at).sort((a, b) => dist(a, at) - dist(b, at))[0] }); setTool('move'); }
    if (tool === 'tent') { const id = Math.max(0, ...d.spots.map((s) => s.id), ...loose.map((s) => s.id)) + 1; put({ ...d, spots: [...d.spots, { id, ...(old && { set: true }), x: at[0], z: at[1], w: p.w, l: p.l, rot: p.turn * Math.PI / 180 }] }); setCount(d.spots.length + 1); setPicked(id); setTool('move'); }
  };
  const ready = [old || (!taken && !long && /^\d+(\/\d+)?$/.test(number) && +bare(number) > 0 && !!land), whole.length === d.parts.length && !faults.length && !others && !!d.gate, !bad.size];
  const lacks = [taken ? T('This number is already taken', 'هذا الرقم مستخدم') : long ? T('A camp number has five digits at most', 'الحد الأقصى لرقم المخيم خمسة أرقام') : '', whole.length === d.parts.length && !faults.length && !others && !d.gate ? T('Set the gate as well', 'حدد البوابة أيضًا') : '', bad.size ? T(bad.size === 1 ? '1 tent needs another place' : `${bad.size} tents need another place`, `${N(bad.size)} خيمة تحتاج إلى مكان آخر`) : waiting.length ? T(`${waiting.length} tents do not fit and stay off the map`, `${N(waiting.length)} خيمة لا يتسع لها المكان وتبقى خارج الخريطة`) : ''][step];

  const save = async () => {
    if (busy) return;
    const geo = (q: Pt) => { const [lat, lng] = toGeo(sector, q); return { lat, lng }; }, at = (s: Spot): Standing => ({ ...geo([s.x, s.z]), x: s.x, z: s.z, deg: +((s.rot * 180 / Math.PI % 360 + 360) % 360).toFixed(4) });
    const place: CampPlace = { parcels: whole.map((r) => r.map(geo)), gate: geo(d.gate!), source: from as CampPlace['source'] };
    const fresh = d.spots.filter((s) => !s.key).map((s): NewTent => { const use = (s.use ?? 'pilgrim') as NewTent['use']; return { number: s.id, name: pad(s.id), use, places: use === 'pilgrim' ? each : 0, status: 'planned', width: s.w, length: s.l, at: at(s) }; });
    setFault(null); setBusy(true);
    try {
      const m = made.current;
      m.id ??= (await createCamp(region, number, { pilgrims: +people, official_places: 0, package_class: 0, ground_m2: 0, square: '', transport: '', built_by: '', handover_paper: false }, place)).id;
      // Whatever was drawn again after a first try goes with it.
      if (old || m.tried) await setPlace(m.id, place, d.spots.filter((s) => s.key && !start.d?.spots.includes(s)).map((s) => ({ id: s.key!, ...at(s) })));
      if (fresh.length) {
        const there = m.tried ? await numbersIn(m.id) : new Set<number>(), left = fresh.filter((x) => !there.has(x.number));
        m.tried = true;
        if (left.length) await createTents(m.id, left);
      }
      onClose({ id: m.id, done: true, text: old ? [`Camp ${name} saved`, `تم حفظ مخيم ${digits(name)}`] : [`Camp ${number} added${fresh.length ? ` with ${fresh.length} tents` : ''}`, `تمت إضافة مخيم ${digits(number)}${fresh.length ? ` مع ${digits(fresh.length)} خيمة` : ''}`] });
    } catch (e) {
      const [en, ar] = explain(e);
      setFault(!old && made.current.id ? [`The camp is stored, but its tents are not yet. ${en}`, `حُفظ المخيم، لكن خيامه لم تُحفظ بعد. ${ar}`] : [en, ar]); setBusy(false);
    }
  };
  const leave = () => { const m = made.current; if (busy) return; if (!old && m.id) onClose({ id: m.id, done: false, text: [`Camp ${number} is stored without its tents`, `حُفظ مخيم ${digits(number)} دون خيامه`] }); else onClose(); };
  const away = () => { if (leaving) setLeaving(false); else if (past.current.length || (!old && (number || people))) setLeaving(true); else leave(); };
  const escape = useRef(away); escape.current = away;
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === 'Escape') escape.current(); }; document.addEventListener('keydown', on); return () => document.removeEventListener('keydown', on); }, []);

  const Line = (lb: Text, body: ReactNode) => <div className="pl-line"><span className="pl-lb">{X(lb)}</span>{body}</div>;
  const Seg = (l: { k: string; n: Text }[], v: string, on: (k: string) => void) => <span className="pl-seg">{l.map((o) => <button key={o.k} type="button" aria-pressed={o.k === v} onClick={() => on(o.k)}>{N(X(o.n))}</button>)}</span>;
  const Num = (v: number, unit: string, on: (v: number) => void, by = 1, least = 0, most = 999) => <span className="pl-num"><button type="button" aria-label={T('Less', 'أقل')} disabled={v <= least} onClick={() => on(Math.max(least, v - by))}>−</button><b>{n(v, 1)}{unit}</b><button type="button" aria-label={T('More', 'أكثر')} disabled={v >= most} onClick={() => on(Math.min(most, v + by))}>+</button></span>;
  const Tool = (k: typeof tool, t: Text) => <button type="button" className="pl-tool" aria-pressed={tool === k} onClick={() => setTool(tool === k ? 'move' : k)}>{X(t)}</button>;

  const label = name.trim() ? T(`Camp ${name}`, `مخيم ${N(name)}`) : T('New camp', 'مخيم جديد');
  return (
    <div className="pl" role="dialog" aria-modal="true" aria-label={label} dir={w.ar ? 'rtl' : 'ltr'}>
      <PlaceMap sector={sector} own={own} version={version} w={w} d={d} step={step} label={label} faults={step === 1 && ring.length ? faults : []} bad={bad} tool={tool} picked={picked} hover={step === 1 ? picked : -1} onPick={setPicked} onStart={keep} onMove={setD} onClick={click} onSplit={(i, at) => setRing([...ring.slice(0, i + 1), at, ...ring.slice(i + 1)])} frame={frame} home={home} />
      <i className="pl-shade" aria-hidden="true" />
      <section className="pl-side" aria-label={label}>
        <h1>{label}</h1>
        <p className="pl-sub">{[land?.name, X(SECTOR_NAMES[sector]), m2 > 0 && T(`${n(Math.round(m2))} m²`, `${n(Math.round(m2))} م²`), d.spots.length > 0 && T(`${n(d.spots.length)} tents`, `${n(d.spots.length)} خيمة`)].filter(Boolean).join(' · ')}</p>
        <nav className="pl-steps">{STEPS.map((s, i) => !(old && !i) && <button key={i} type="button" aria-current={i === step ? 'step' : undefined} className={i < step && ready[i] ? 'ok' : ''} disabled={busy || i > step && !ready.slice(0, i).every(Boolean)} onClick={() => go(i)}>{X(s)}</button>)}</nav>

        {step === 0 && <div className="pl-body">
          {Line(['Sector', 'القطاع'], Seg(SECTORS.map((_, i) => ({ k: String(i), n: SECTOR_NAMES[i] })), String(sector), (k) => { if (+k === sector) return; setSector(+k); setRegion(''); setD(EMPTY); setP((q) => ({ ...q, w: SIZES[+k][0][1], l: SIZES[+k][0][2], gap: +k ? 0 : 2 })); setEach(capacityOf(+k, SIZES[+k][0][1], SIZES[+k][0][2])); past.current = []; }))}
          <label className="pl-line"><span className="pl-lb">{T('Region', 'المنطقة')}</span><select id="pl-region" aria-label={T('Region', 'المنطقة')} value={region} onChange={(e) => { setRegion(e.target.value); setFrame((v) => v + 1); }}><option value="" disabled>{lands.length ? T('Choose', 'اختر') : T('No region yet', 'لا توجد منطقة بعد')}</option>{lands.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>{onNewRegion && <button type="button" className="pl-tool" onClick={() => onNewRegion(sector)}>{T('New region', 'منطقة جديدة')}</button>}</label>
          <label className="pl-line"><span className="pl-lb">{T('Camp number', 'رقم المخيم')}</span><input id="pl-name" value={name} placeholder="7/56" onChange={(e) => setName(latin(e.target.value))} /></label>
          <label className="pl-line"><span className="pl-lb">{T('Pilgrims', 'الحجاج')}</span><input id="pl-people" inputMode="numeric" value={people} placeholder="0" onChange={(e) => setPeople(latin(e.target.value).replace(/\D/g, '').slice(0, 6))} /></label>
          <p className="pl-tip">{T('Next, the corners of the camp as they were measured on the ground. The tents are then set inside them.', 'بعد ذلك تُدخل زوايا المخيم كما قيست على الأرض، ثم توضع الخيام داخلها.')}</p>
        </div>}

        {step === 1 && <>
          <div className="pl-in">
            <textarea id="pl-text" rows={3} dir="ltr" value={text} placeholder={T('Paste coordinates, one corner on each line', 'ألصق الإحداثيات، زاوية في كل سطر')} aria-label={T('Coordinates, one corner on each line', 'الإحداثيات، زاوية في كل سطر')} onChange={(e) => setText(e.target.value)} />
            <p className="pl-tools"><button type="button" className="pl-tool main" disabled={!text.trim()} onClick={() => take(text)}>{T('Add these corners', 'إضافة هذه الزوايا')}</button>{Tool('corner', ['Click on the map', 'النقر على الخريطة'])}<button type="button" className="pl-tool" onClick={() => file.current?.click()}>{T('From a file', 'من ملف')}</button><input ref={file} type="file" hidden accept=".csv,.txt,.kml,.geojson,.json" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setFrom('plan'); take(await f.text()); } }} /></p>
            {said && <p className="pl-said" role="status">{X(said)}</p>}
          </div>
          {d.parts.length > 1 && <div className="pl-parts">{d.parts.map((_, i) => <button key={i} type="button" aria-pressed={i === d.part} onClick={() => setD({ ...d, part: i })}>{T(`Parcel ${i + 1}`, `القطعة ${N(i + 1)}`)}</button>)}</div>}
          <div className="pl-body pl-list">
            {ring.length > 0 && <div className="pl-corner head"><i /><span>{T('Latitude', 'خط العرض')}</span><span>{T('Longitude', 'خط الطول')}</span></div>}
            {ring.map((q, i) => { const [a, b] = written(toGeo(sector, q)), wrong = faults.some((f) => f.at.includes(i)); return <div key={`${i}${a}${b}`} className={`pl-corner${wrong ? ' bad' : ''}${i === picked ? ' on' : ''}`} onPointerEnter={() => setPicked(i)} onPointerLeave={() => setPicked(-1)}><i>{N(i + 1)}</i>{[a, b].map((v, k) => <input key={k} id={`pl-${i}-${k}`} dir="ltr" defaultValue={v} aria-label={T(`Corner ${i + 1}, ${k ? 'longitude' : 'latitude'}`, `الزاوية ${N(i + 1)}، ${k ? 'خط الطول' : 'خط العرض'}`)} onBlur={(e) => retype(i, k as 0 | 1, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />)}<button type="button" aria-label={T(`Remove corner ${i + 1}`, `حذف الزاوية ${N(i + 1)}`)} onClick={() => setRing(ring.filter((_, j) => j !== i))}>×</button></div>; })}
            {!ring.length && <p className="pl-tip">{T('Paste the corners in order, one on each line. Degrees and the metres of the Saudi grid are both understood.', 'ألصق الزوايا بالترتيب، زاوية في كل سطر. تُفهم الدرجات وكذلك أمتار الشبكة السعودية.')}</p>}
          </div>
          <div className="pl-more">
            {ring.length > 0 && faults.map((f, i) => <p key={i} className="pl-warn" role="alert">{why(f)}</p>)}
            {ring.length > 2 && !faults.length && <p className="pl-good">{T(`${n(Math.round(area(ring)))} m², ${n(Math.round(around(ring)))} m around, no conflict with the ${campsIn(sector).filter((c) => c !== own).length} other camps`, `${n(Math.round(area(ring)))} م²، المحيط ${n(Math.round(around(ring)))} م، لا تعارض مع المخيمات الأخرى وعددها ${N(campsIn(sector).filter((c) => c !== own).length)}`)}</p>}
            {Line(['Gate', 'البوابة'], <span className="pl-gate"><b dir="ltr">{d.gate ? written(toGeo(sector, d.gate)).join(', ') : ''}</b>{whole.length > 0 && Tool('gate', d.gate ? ['Move', 'نقل'] : ['Set on the map', 'تحديد على الخريطة'])}</span>)}
            {Line(['Source', 'المصدر'], Seg(FROM, from, setFrom))}
            {ring.length > 2 && <p className="pl-tools"><button type="button" className="pl-tool" onClick={() => put({ ...d, parts: [...d.parts, []], part: d.parts.length })}>{T('Add another parcel', 'إضافة قطعة أخرى')}</button>{d.parts.length > 1 && <button type="button" className="pl-tool" onClick={() => put({ ...d, parts: d.parts.filter((_, i) => i !== d.part), part: 0 })}>{T('Remove this parcel', 'حذف هذه القطعة')}</button>}</p>}
          </div>
        </>}

        {step === 2 && <div className="pl-body">
          <p className="pl-big"><b>{n(d.spots.length)}</b><span>{old ? T(`tents placed, room for ${n(Math.max(0, room - d.spots.filter((s) => !s.set).length))} more in rows`, `خيمة موضوعة، ويتسع المكان لـ ${n(Math.max(0, room - d.spots.filter((s) => !s.set).length))} أخرى`) : T(`tents placed, ${n(room)} fit in this layout`, `خيمة موضوعة، ويتسع هذا الترتيب لـ ${n(room)}`)}</span></p>
          {old && Line(['New tents', 'خيام جديدة'], Num(extra, '', (v) => lay(p, v), 1, 0, 999))}
          {(!old || extra + loose.length > 0) && <>
          {Line(['Tent size', 'مقاس الخيمة'], Seg(SIZES[sector].map(([k]) => ({ k, n: [`${k} m`, `${k} م`] as Text })), SIZES[sector].find(([, a, b]) => a === p.w && b === p.l)![0], (k) => { const s = SIZES[sector].find((q) => q[0] === k)!; lay({ ...p, w: s[1], l: s[2] }, 9999); setCount(0); setEach(capacityOf(sector, s[1], s[2])); }))}
          {!old && Line(['How many', 'العدد'], Num(d.spots.length, '', (v) => { if (!v) { put({ ...d, spots: [] }); setPicked(-1); return; } setCount(v); lay(p, v); }, 1, 0, Math.max(1, room)))}
          {Line(['Pilgrims in each', 'الحجاج في كل خيمة'], <>{Num(each, '', setEach, 1, 1, 400)}<small className={`pl-room${places < +people ? ' few' : ''}`}>{+people ? T(`${n(places)} places for ${n(+people)}`, `${n(places)} مكانًا لـ ${n(+people)}`) : T(`${n(places)} places`, `${n(places)} مكانًا`)}</small></>)}
          {Line(['Direction', 'الاتجاه'], <><input type="range" id="pl-turn" min={0} max={179} value={p.turn} aria-label={T('Direction', 'الاتجاه')} onChange={(e) => lay({ ...p, turn: +e.target.value })} /><b className="pl-val">{N(p.turn)}°</b></>)}
          {Line(['Rows together', 'صفوف متلاصقة'], Num(p.deep, '', (v) => lay({ ...p, deep: v }), 1, 1, 3))}
          {Line(['Lane', 'الممر'], Num(p.lane, T(' m', ' م'), (v) => lay({ ...p, lane: v }), .5, 1, 12))}
          {Line(['Between tents', 'بين الخيام'], Num(p.gap, T(' m', ' م'), (v) => lay({ ...p, gap: v }), .5, 0, 10))}
          </>}
          <p className="pl-tools">{Tool('tent', ['Add one tent', 'إضافة خيمة'])}</p>
          {one && <div className="pl-one"><h2>{T(`Tent ${one.id}`, `خيمة ${N(one.id)}`)}</h2><p dir="ltr">{written(toGeo(sector, [one.x, one.z])).join(', ')}</p>
            {bad.has(one.id) && <p className="pl-warn" role="alert">{(() => { const b = bad.get(one.id)!; return b.out ? T(`It stands ${b.out.toFixed(1)} m outside the boundary.`, `تخرج عن الحدود بمقدار ${N(b.out.toFixed(1))} م.`) : b.gate ? T('It closes the way in at the gate.', 'تسد المدخل عند البوابة.') : T(`It stands on tent ${b.on.join(', ')}.`, `تقف فوق الخيمة ${N(b.on.join('، '))}.`); })()}</p>}
            {!one.key && Line(['Use', 'الاستخدام'], <span className="pl-uses">{USES.map((k) => <button key={k} type="button" aria-pressed={(one.use ?? 'pilgrim') === k} onClick={() => put({ ...d, spots: d.spots.map((s) => (s.id === one.id ? { ...s, use: k } : s)) })}><i style={{ background: KINDS[k].color }} />{X(KIND_ONE[k])}</button>)}</span>)}
            {Line(['Turn', 'الدوران'], Num(Math.round(one.rot * 180 / Math.PI), '°', (v) => put({ ...d, spots: d.spots.map((s) => (s.id === one.id ? { ...s, rot: v * Math.PI / 180, set: true } : s)) }), 1, -180, 360))}
            {!one.key && <p className="pl-tools"><button type="button" className="pl-tool" onClick={() => { put({ ...d, spots: d.spots.filter((s) => s.id !== one.id) }); setPicked(-1); }}>{T('Remove this tent', 'حذف هذه الخيمة')}</button></p>}</div>}
        </div>}

        <footer className="pl-foot">
          {fault && <p className="pl-warn" role="alert">{X(fault)}</p>}
          {leaving ? <><p className="pl-warn" role="alert">{T('Leave without saving?', 'الخروج دون حفظ؟')}</p><div className="pl-two"><button type="button" className="pl-quiet" onClick={() => setLeaving(false)}>{T('Keep working', 'متابعة العمل')}</button><button type="button" className="pl-go" onClick={leave}>{T('Leave', 'خروج')}</button></div></>
            : <>{lacks && !fault && <p className="pl-warn">{lacks}</p>}
              <button type="button" className="pl-go" disabled={busy || !ready[step] || (step === 2 && !ready.every(Boolean))} aria-busy={busy} onClick={() => (step < 2 ? go(step + 1) : void save())}>{busy ? T('Saving…', 'جارٍ الحفظ…') : step < 2 ? T(`Next: ${STEPS[step + 1][0].toLowerCase()}`, `التالي: ${STEPS[step + 1][1]}`) : old ? T('Save', 'حفظ') : d.spots.length ? T(`Save camp and ${d.spots.length} tents`, `حفظ المخيم و${N(d.spots.length)} خيمة`) : T('Save camp without tents', 'حفظ المخيم دون خيام')}</button></>}
        </footer>
      </section>
      <button type="button" className="pl-x" aria-label={T('Close', 'إغلاق')} disabled={busy} onClick={away}>×</button>
      <button type="button" className="pl-undo" disabled={busy || !past.current.length} onClick={undo}>{T('Undo', 'تراجع')}</button>
    </div>
  );
}
