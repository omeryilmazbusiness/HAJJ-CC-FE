/** A new camp at its real place: who it is for, its boundary by coordinates, and its tents inside the boundary. */
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { CAMPS, KINDS, KIND_ONE, SECTORS, SECTOR_NAMES, TEMPLATES, words, type Kind, type Text } from '../site/data';
import { badSpots, facing, faultsOf, fill, onEdge, type Fault, type Pattern } from './check';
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

export interface Start { sector: number; step: number; name: string; region: string; people: string; text: string; from: string; d: Drawing; pattern: Partial<Pattern>; count: number; picked: number; saved: boolean }
export function PlaceEditor({ lang, start = {} }: { lang: 'en' | 'ar'; start?: Partial<Start> }) {
  const w = useMemo(() => words(lang), [lang]), { T, N, X, n } = w;
  const [sector, setSector] = useState(start.sector ?? 1), [step, setStep] = useState(start.step ?? 0);
  const [name, setName] = useState(start.name ?? ''), [region, setRegion] = useState(start.region ?? ''), [people, setPeople] = useState(start.people ?? '');
  const [d, setD] = useState<Drawing>(start.d ?? EMPTY), [text, setText] = useState(start.text ?? ''), [from, setFrom] = useState(start.from ?? 'survey');
  const [tool, setTool] = useState<'move' | 'corner' | 'gate' | 'tent'>('move'), [picked, setPicked] = useState(start.picked ?? -1), [frame, setFrame] = useState(0), [said, setSaid] = useState<Text | null>(null), [saved, setSaved] = useState(start.saved ?? false);
  const [p, setP] = useState<Pattern>({ w: SIZES[sector][0][1], l: SIZES[sector][0][2], turn: 0, deep: 2, lane: 3, gap: sector ? 0 : 2, ...start.pattern }), [count, setCount] = useState(start.count ?? 0);
  const past = useRef<Drawing[]>([]), [, tick] = useState(0), file = useRef<HTMLInputElement>(null);
  const keep = () => { past.current = [...past.current.slice(-40), d]; tick((v) => v + 1); };
  const put = (next: Drawing) => { keep(); setD(next); };
  const undo = () => { const last = past.current.pop(); if (last) setD(last); tick((v) => v + 1); };

  const ring = d.parts[d.part], whole = d.parts.filter((r) => r.length > 2);
  const faults = useMemo(() => faultsOf(sector, ring), [sector, ring]), others = useMemo(() => d.parts.some((r, i) => i !== d.part && faultsOf(sector, r).length > 0), [sector, d.parts, d.part]);
  const bad = useMemo(() => badSpots(d.spots, whole, d.gate), [d.spots, d.parts, d.gate]);
  const room = useMemo(() => (step === 2 && whole.length ? fill(whole, p, 9999, d.gate).length : 0), [step, d.parts, d.gate, p]);
  const [each, setEach] = useState(() => capacityOf(sector, p.w, p.l)), places = d.spots.filter((s) => (s.use ?? 'pilgrim') === 'pilgrim').length * each;
  const m2 = whole.reduce((a, r) => a + area(r), 0), one = d.spots.find((s) => s.id === picked);
  const taken = CAMPS.some((c) => c.code === name.trim());
  const why = (f: Fault): string => ({
    few: T('A boundary needs at least 3 corners.', 'تحتاج الحدود إلى ٣ زوايا على الأقل.'),
    crossed: T(`The boundary crosses itself at corners ${f.at.map((i) => i + 1).join(', ')}. Check their order.`, `الحدود تتقاطع مع نفسها عند الزوايا ${N(f.at.map((i) => i + 1).join('، '))}. تحقق من ترتيبها.`),
    far: T(`Corner ${f.at.map((i) => i + 1).join(', ')} is outside ${X(SECTOR_NAMES[sector])}.`, `الزاوية ${N(f.at.map((i) => i + 1).join('، '))} خارج ${X(SECTOR_NAMES[sector])}.`),
    camp: T(`It lies over camp ${f.camp}. The place is marked on the map.`, `تتداخل مع مخيم ${N(f.camp ?? '')}. الموضع محدد على الخريطة.`),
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
  const retype = (i: number, k: 0 | 1, v: string) => { const g = toGeo(sector, ring[i]), x = Number(v.replace(',', '.')); if (!Number.isFinite(x) || !v.trim() || g[k].toFixed(6) === x.toFixed(6)) return; g[k] = x; setRing(ring.map((q, j) => (j === i ? toLocal(sector, g) : q))); };
  const go = (to: number) => {
    setTool('move'); setPicked(-1); setSaid(null); setStep(to); setSaved(false);
    if (to === 1 && whole.length) setFrame((v) => v + 1);
    if (to === 2) { const turn = facing(whole[0]); setP((q) => ({ ...q, turn })); if (!d.spots.length) { const all = fill(whole, { ...p, turn }, 9999, d.gate); setCount(all.length); setD({ ...d, spots: all }); } }
  };
  const lay = (q: Pattern, c = count || 9999) => { setP(q); const use = new Map(d.spots.map((s) => [s.id, s.use])), all = fill(whole, q, c, d.gate).map((s) => ({ ...s, use: use.get(s.id) })); put({ ...d, spots: all }); setPicked(-1); };
  const click = (at: Pt) => {
    if (tool === 'corner') setRing([...ring, at]);
    if (tool === 'gate' && whole.length) { put({ ...d, gate: whole.map((r) => onEdge(at, r).at).sort((a, b) => dist(a, at) - dist(b, at))[0] }); setTool('move'); }
    if (tool === 'tent') { const id = Math.max(0, ...d.spots.map((s) => s.id)) + 1; put({ ...d, spots: [...d.spots, { id, x: at[0], z: at[1], w: p.w, l: p.l, rot: p.turn * Math.PI / 180 }] }); setCount(d.spots.length + 1); setPicked(id); setTool('move'); }
  };
  const ready = [!!name.trim() && !taken && /^\d+(\/\d+)?$/.test(name.trim()) && !!region.trim(), whole.length === d.parts.length && !faults.length && !others && !!d.gate, d.spots.length > 0 && !bad.size];
  const lacks = [taken ? T('This number is already taken', 'هذا الرقم مستخدم') : '', whole.length === d.parts.length && !faults.length && !others && !d.gate ? T('Set the gate as well', 'حدد البوابة أيضًا') : '', bad.size ? T(bad.size === 1 ? '1 tent needs another place' : `${bad.size} tents need another place`, `${N(bad.size)} خيمة تحتاج إلى مكان آخر`) : ''][step];

  const Line = (lb: Text, body: ReactNode) => <div className="pl-line"><span className="pl-lb">{X(lb)}</span>{body}</div>;
  const Seg = (l: { k: string; n: Text }[], v: string, on: (k: string) => void) => <span className="pl-seg">{l.map((o) => <button key={o.k} type="button" aria-pressed={o.k === v} onClick={() => on(o.k)}>{N(X(o.n))}</button>)}</span>;
  const Num = (v: number, unit: string, on: (v: number) => void, by = 1, least = 0, most = 999) => <span className="pl-num"><button type="button" aria-label={T('Less', 'أقل')} disabled={v <= least} onClick={() => on(Math.max(least, v - by))}>−</button><b>{n(v, 1)}{unit}</b><button type="button" aria-label={T('More', 'أكثر')} disabled={v >= most} onClick={() => on(Math.min(most, v + by))}>+</button></span>;
  const Tool = (k: typeof tool, t: Text) => <button type="button" className="pl-tool" aria-pressed={tool === k} onClick={() => setTool(tool === k ? 'move' : k)}>{X(t)}</button>;

  const label = name.trim() ? T(`Camp ${name}`, `مخيم ${N(name)}`) : T('New camp', 'مخيم جديد');
  return (
    <main className="pl" dir={w.ar ? 'rtl' : 'ltr'}>
      <PlaceMap sector={sector} w={w} d={d} step={step} label={label} faults={step === 1 && ring.length ? faults : []} bad={bad} tool={tool} picked={picked} hover={step === 1 ? picked : -1} onPick={setPicked} onStart={keep} onMove={setD} onClick={click} onSplit={(i, at) => setRing([...ring.slice(0, i + 1), at, ...ring.slice(i + 1)])} frame={frame} home={HOME[sector]} />
      <i className="pl-shade" aria-hidden="true" />
      <section className="pl-side" aria-label={label}>
        <h1>{label}</h1>
        <p className="pl-sub">{[region, X(SECTOR_NAMES[sector]), m2 > 0 && T(`${n(Math.round(m2))} m²`, `${n(Math.round(m2))} م²`), d.spots.length > 0 && T(`${n(d.spots.length)} tents`, `${n(d.spots.length)} خيمة`)].filter(Boolean).join(' · ')}</p>
        <nav className="pl-steps">{STEPS.map((s, i) => <button key={i} type="button" aria-current={i === step ? 'step' : undefined} className={i < step && ready[i] ? 'ok' : ''} disabled={i > step && !ready.slice(0, i).every(Boolean)} onClick={() => go(i)}>{X(s)}</button>)}</nav>

        {step === 0 && <div className="pl-body">
          {Line(['Sector', 'القطاع'], Seg(SECTORS.map((_, i) => ({ k: String(i), n: SECTOR_NAMES[i] })), String(sector), (k) => { if (+k === sector) return; setSector(+k); setD(EMPTY); setP((q) => ({ ...q, w: SIZES[+k][0][1], l: SIZES[+k][0][2], gap: +k ? 0 : 2 })); setEach(capacityOf(+k, SIZES[+k][0][1], SIZES[+k][0][2])); past.current = []; }))}
          <label className="pl-line"><span className="pl-lb">{T('Region', 'المنطقة')}</span><input id="pl-region" value={region} placeholder={T('Country or area', 'الدولة أو المنطقة')} onChange={(e) => setRegion(e.target.value)} /></label>
          <label className="pl-line"><span className="pl-lb">{T('Camp number', 'رقم المخيم')}</span><input id="pl-name" value={name} placeholder="7/56" onChange={(e) => setName(e.target.value)} /></label>
          <label className="pl-line"><span className="pl-lb">{T('Pilgrims', 'الحجاج')}</span><input id="pl-people" inputMode="numeric" value={people} placeholder="0" onChange={(e) => setPeople(e.target.value.replace(/\D/g, ''))} /></label>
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
            {ring.length > 2 && !faults.length && <p className="pl-good">{T(`${n(Math.round(area(ring)))} m², ${n(Math.round(around(ring)))} m around, no conflict with the ${CAMPS.length} other camps`, `${n(Math.round(area(ring)))} م²، المحيط ${n(Math.round(around(ring)))} م، لا تعارض مع المخيمات الأخرى وعددها ${N(CAMPS.length)}`)}</p>}
            {Line(['Gate', 'البوابة'], <span className="pl-gate"><b dir="ltr">{d.gate ? written(toGeo(sector, d.gate)).join(', ') : ''}</b>{whole.length > 0 && Tool('gate', d.gate ? ['Move', 'نقل'] : ['Set on the map', 'تحديد على الخريطة'])}</span>)}
            {Line(['Source', 'المصدر'], Seg(FROM, from, setFrom))}
            {ring.length > 2 && <p className="pl-tools"><button type="button" className="pl-tool" onClick={() => put({ ...d, parts: [...d.parts, []], part: d.parts.length })}>{T('Add another parcel', 'إضافة قطعة أخرى')}</button>{d.parts.length > 1 && <button type="button" className="pl-tool" onClick={() => put({ ...d, parts: d.parts.filter((_, i) => i !== d.part), part: 0 })}>{T('Remove this parcel', 'حذف هذه القطعة')}</button>}</p>}
          </div>
        </>}

        {step === 2 && <div className="pl-body">
          <p className="pl-big"><b>{n(d.spots.length)}</b><span>{T(`tents placed, ${n(room)} fit in this layout`, `خيمة موضوعة، ويتسع هذا الترتيب لـ ${n(room)}`)}</span></p>
          {Line(['Tent size', 'مقاس الخيمة'], Seg(SIZES[sector].map(([k]) => ({ k, n: [`${k} m`, `${k} م`] as Text })), SIZES[sector].find(([, a, b]) => a === p.w && b === p.l)![0], (k) => { const s = SIZES[sector].find((q) => q[0] === k)!; lay({ ...p, w: s[1], l: s[2] }, 9999); setCount(0); setEach(capacityOf(sector, s[1], s[2])); }))}
          {Line(['How many', 'العدد'], Num(d.spots.length, '', (v) => { setCount(v); lay(p, v); }, 1, 1, Math.max(1, room)))}
          {Line(['Pilgrims in each', 'الحجاج في كل خيمة'], <>{Num(each, '', setEach, 1, 1, 400)}<small className={`pl-room${places < +people ? ' few' : ''}`}>{+people ? T(`${n(places)} places for ${n(+people)}`, `${n(places)} مكانًا لـ ${n(+people)}`) : T(`${n(places)} places`, `${n(places)} مكانًا`)}</small></>)}
          {Line(['Direction', 'الاتجاه'], <><input type="range" id="pl-turn" min={0} max={179} value={p.turn} aria-label={T('Direction', 'الاتجاه')} onChange={(e) => lay({ ...p, turn: +e.target.value })} /><b className="pl-val">{N(p.turn)}°</b></>)}
          {Line(['Rows together', 'صفوف متلاصقة'], Num(p.deep, '', (v) => lay({ ...p, deep: v }), 1, 1, 3))}
          {Line(['Lane', 'الممر'], Num(p.lane, T(' m', ' م'), (v) => lay({ ...p, lane: v }), .5, 1, 12))}
          {Line(['Between tents', 'بين الخيام'], Num(p.gap, T(' m', ' م'), (v) => lay({ ...p, gap: v }), .5, 0, 10))}
          <p className="pl-tools">{Tool('tent', ['Add one tent', 'إضافة خيمة'])}</p>
          {one && <div className="pl-one"><h2>{T(`Tent ${one.id}`, `خيمة ${N(one.id)}`)}</h2><p dir="ltr">{written(toGeo(sector, [one.x, one.z])).join(', ')}</p>
            {bad.has(one.id) && <p className="pl-warn" role="alert">{(() => { const b = bad.get(one.id)!; return b.out ? T(`It stands ${b.out.toFixed(1)} m outside the boundary.`, `تخرج عن الحدود بمقدار ${N(b.out.toFixed(1))} م.`) : b.gate ? T('It closes the way in at the gate.', 'تسد المدخل عند البوابة.') : T(`It stands on tent ${b.on.join(', ')}.`, `تقف فوق الخيمة ${N(b.on.join('، '))}.`); })()}</p>}
            {Line(['Use', 'الاستخدام'], <span className="pl-uses">{USES.map((k) => <button key={k} type="button" aria-pressed={(one.use ?? 'pilgrim') === k} onClick={() => put({ ...d, spots: d.spots.map((s) => (s.id === one.id ? { ...s, use: k } : s)) })}><i style={{ background: KINDS[k].color }} />{X(KIND_ONE[k])}</button>)}</span>)}
            {Line(['Turn', 'الدوران'], Num(Math.round(one.rot * 180 / Math.PI), '°', (v) => put({ ...d, spots: d.spots.map((s) => (s.id === one.id ? { ...s, rot: v * Math.PI / 180 } : s)) }), 1, -180, 360))}
            <p className="pl-tools"><button type="button" className="pl-tool" onClick={() => { put({ ...d, spots: d.spots.filter((s) => s.id !== one.id) }); setPicked(-1); }}>{T('Remove this tent', 'حذف هذه الخيمة')}</button></p></div>}
        </div>}

        <footer className="pl-foot">
          {lacks && <p className="pl-warn">{lacks}</p>}
          {saved ? <p className="pl-done" role="status">{T(`${label} is ready with ${d.spots.length} tents. In this design nothing is stored.`, `${label} جاهز مع ${N(d.spots.length)} خيمة. لا يُحفظ شيء في هذا التصميم.`)}</p>
            : <button type="button" className="pl-go" disabled={!ready[step]} onClick={() => (step < 2 ? go(step + 1) : setSaved(true))}>{step < 2 ? T(`Next: ${STEPS[step + 1][0].toLowerCase()}`, `التالي: ${STEPS[step + 1][1]}`) : T(`Save camp and ${d.spots.length} tents`, `حفظ المخيم و${N(d.spots.length)} خيمة`)}</button>}
        </footer>
      </section>
      <button type="button" className="pl-undo" disabled={!past.current.length} onClick={undo}>{T('Undo', 'تراجع')}</button>
    </main>
  );
}
