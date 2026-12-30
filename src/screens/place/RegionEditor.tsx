/** A new region with its centre on the ground. The camps that come later draw its real extent. */
import { useMemo, useState } from 'react';
import { SECTORS, SECTOR_NAMES, words, type Text } from '../site/data';
import { faultsOf } from './check';
import { readPoints, toGeo, toLocal, written, type Pt } from './geo';
import { HOME } from './PlaceEditor';
import { PlaceMap } from './PlaceMap';
import './place.css';

const NONE = new Map();
export interface RegionStart { sector: number; name: string; code: string; at: Pt | null }
export function RegionEditor({ lang, start = {} }: { lang: 'en' | 'ar'; start?: Partial<RegionStart> }) {
  const w = useMemo(() => words(lang), [lang]), { T, X } = w;
  const [sector, setSector] = useState(start.sector ?? 1), [name, setName] = useState(start.name ?? ''), [code, setCode] = useState(start.code ?? ''), [at, setAt] = useState<Pt | null>(start.at ?? null);
  const say = (p: Pt | null) => (p ? written(toGeo(sector, p)).join(', ') : ''), [text, setText] = useState(say(start.at ?? null)), [said, setSaid] = useState<Text | null>(null), [saved, setSaved] = useState(false);
  const far = !!at && faultsOf(sector, [at]).some((f) => f.kind === 'far'), ready = !!name.trim() && /^[A-Z]{2}$/.test(code) && !!at && !far;
  const type = (v: string) => { setText(v); setSaved(false); const got = readPoints(v); setAt(got.points[0] ? toLocal(sector, got.points[0]) : null); setSaid(got.swapped ? ['Latitude and longitude were the other way round and are corrected.', 'كان خط العرض والطول معكوسين وتم تصحيحهما.'] : got.grid ? ['Converted from the Saudi grid.', 'حُوّلت من الشبكة السعودية.'] : null); };
  const label = name.trim() || T('New region', 'منطقة جديدة');
  return (
    <main className="pl" dir={w.ar ? 'rtl' : 'ltr'}>
      <PlaceMap sector={sector} w={w} d={{ parts: [[]], part: 0, gate: at, spots: [] }} step={0} label={label} faults={[]} bad={NONE} tool="gate" picked={-1} hover={-1} onPick={() => {}} onMove={() => {}} onStart={() => {}} onSplit={() => {}} onClick={(p) => { setAt(p); setText(say(p)); setSaid(null); setSaved(false); }} frame={0} home={HOME[sector]} />
      <i className="pl-shade" aria-hidden="true" />
      <section className="pl-side" aria-label={label}>
        <h1>{label}</h1>
        <p className="pl-sub">{X(SECTOR_NAMES[sector])}</p>
        <div className="pl-body" style={{ marginTop: 14 }}>
          <div className="pl-line"><span className="pl-lb">{T('Sector', 'القطاع')}</span><span className="pl-seg">{SECTORS.map((s, i) => <button key={s} type="button" aria-pressed={i === sector} onClick={() => { if (i !== sector) { setSector(i); setAt(null); setText(''); } }}>{X(SECTOR_NAMES[i])}</button>)}</span></div>
          <label className="pl-line"><span className="pl-lb">{T('Name', 'الاسم')}</span><input id="rg-name" value={name} placeholder={T('Country or area', 'الدولة أو المنطقة')} onChange={(e) => setName(e.target.value)} /></label>
          <label className="pl-line"><span className="pl-lb">{T('Country code', 'رمز الدولة')}</span><input id="rg-code" value={code} placeholder={T('Two letters', 'حرفان')} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 2))} /></label>
          <label className="pl-line"><span className="pl-lb">{T('Centre', 'المركز')}</span><input id="rg-at" dir="ltr" value={text} placeholder="21.418000, 39.891500" onChange={(e) => type(e.target.value)} /></label>
          {said && <p className="pl-said" role="status">{X(said)}</p>}
          {far && <p className="pl-warn" role="alert">{T(`This point is outside ${X(SECTOR_NAMES[sector])}.`, `هذه النقطة خارج ${X(SECTOR_NAMES[sector])}.`)}</p>}
          <p className="pl-tip">{T('Type the coordinates or click on the map. The extent of the region follows from its camps.', 'اكتب الإحداثيات أو انقر على الخريطة. تتحدد مساحة المنطقة من مخيماتها.')}</p>
        </div>
        <footer className="pl-foot">{saved ? <p className="pl-done" role="status">{T('The region is ready. In this design nothing is stored.', 'المنطقة جاهزة. لا يُحفظ شيء في هذا التصميم.')}</p> : <button type="button" className="pl-go" disabled={!ready} onClick={() => setSaved(true)}>{T('Add region', 'إضافة المنطقة')}</button>}</footer>
      </section>
    </main>
  );
}
