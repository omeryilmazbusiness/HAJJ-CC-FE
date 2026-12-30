/** A region with its centre on the ground. The camps that come later draw its real extent. */
import { createRegion, renameRegion, setCenter } from '../../api/places';
import { explain } from '../../api/problems';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SECTORS, SECTOR_NAMES, words, type Text } from '../site/data';
import { faultsOf } from './check';
import { readPoints, toGeo, toLocal, written, type Pt } from './geo';
import { HOME } from './PlaceEditor';
import { PlaceMap } from './PlaceMap';
import './place.css';

const NONE = new Map();
export interface RegionStart { /** In the backend, when it is stored already. */ id: string; sector: number; name: string; code: string; at: Pt | null }
export interface RegionEditorProps { lang: 'en' | 'ar'; start?: Partial<RegionStart>; regions: { id: string; sector: number; code: string }[]; version: number; onClose: (stored?: { id: string; text: Text; done: boolean }) => void }
export function RegionEditor({ lang, start = {}, regions, version, onClose }: RegionEditorProps) {
  const w = useMemo(() => words(lang), [lang]), { T, X } = w;
  const [sector, setSector] = useState(start.sector ?? 1), [name, setName] = useState(start.name ?? ''), [code, setCode] = useState(start.code ?? ''), [at, setAt] = useState<Pt | null>(start.at ?? null);
  const say = (p: Pt | null) => (p ? written(toGeo(sector, p)).join(', ') : ''), [text, setText] = useState(say(start.at ?? null)), [said, setSaid] = useState<Text | null>(null), [touched, touch] = useState(false), [leaving, setLeaving] = useState(false), [busy, setBusy] = useState(false), [fault, setFault] = useState<Text | null>(null), old = start.id;
  const far = !!at && faultsOf(sector, [at]).some((f) => f.kind === 'far'), taken = !old && regions.some((r) => r.sector === sector && r.code === code), ready = !!name.trim() && /^[A-Z]{2}$/.test(code) && !taken && !!at && !far;
  const type = (v: string) => { setText(v); touch(true); const got = readPoints(v); setAt(got.points[0] ? toLocal(sector, got.points[0]) : null); setSaid(got.swapped ? ['Latitude and longitude were the other way round and are corrected.', 'كان خط العرض والطول معكوسين وتم تصحيحهما.'] : got.grid ? ['Converted from the Saudi grid.', 'حُوّلت من الشبكة السعودية.'] : null); };
  const save = async () => {
    if (busy || !ready) return;
    const [lat, lng] = toGeo(sector, at!), center = { lat, lng };
    setFault(null); setBusy(true);
    try {
      if (old && name.trim() !== start.name) await renameRegion(old, name.trim());
      const { id } = old ? await setCenter(old, center) : await createRegion({ sector: SECTORS[sector], name: name.trim(), country: code, center });
      onClose({ id, done: true, text: old ? [`${name.trim()} saved`, `تم حفظ ${name.trim()}`] : [`${name.trim()} added`, `تمت إضافة ${name.trim()}`] });
    } catch (e) { setFault(explain(e)); setBusy(false); }
  };
  const away = () => { if (busy) return; if (leaving) setLeaving(false); else if (touched) setLeaving(true); else onClose(); };
  const escape = useRef(away); escape.current = away;
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === 'Escape') escape.current(); }; document.addEventListener('keydown', on); return () => document.removeEventListener('keydown', on); }, []);
  const label = name.trim() || T('New region', 'منطقة جديدة');
  return (
    <div className="pl" role="dialog" aria-modal="true" aria-label={label} dir={w.ar ? 'rtl' : 'ltr'}>
      <PlaceMap sector={sector} version={version} w={w} d={{ parts: [[]], part: 0, gate: at, spots: [] }} step={0} label={label} faults={[]} bad={NONE} tool="gate" picked={-1} hover={-1} onPick={() => {}} onMove={() => {}} onStart={() => {}} onSplit={() => {}} onClick={(p) => { setAt(p); setText(say(p)); setSaid(null); touch(true); }} frame={0} home={start.at ? { x: start.at[0], z: start.at[1], s: .6 } : HOME[sector]} />
      <i className="pl-shade" aria-hidden="true" />
      <section className="pl-side" aria-label={label}>
        <h1>{label}</h1>
        <p className="pl-sub">{X(SECTOR_NAMES[sector])}</p>
        <div className="pl-body" style={{ marginTop: 14 }}>
          <div className="pl-line"><span className="pl-lb">{T('Sector', 'القطاع')}</span><span className="pl-seg">{SECTORS.map((s, i) => <button key={s} type="button" aria-pressed={i === sector} disabled={!!old && i !== sector} onClick={() => { if (i !== sector) { setSector(i); setAt(null); setText(''); } }}>{X(SECTOR_NAMES[i])}</button>)}</span></div>
          <label className="pl-line"><span className="pl-lb">{T('Name', 'الاسم')}</span><input id="rg-name" value={name} placeholder={T('Country or area', 'الدولة أو المنطقة')} onChange={(e) => { setName(e.target.value); touch(true); }} /></label>
          <label className="pl-line"><span className="pl-lb">{T('Country code', 'رمز الدولة')}</span><input id="rg-code" value={code} readOnly={!!old} placeholder={T('Two letters', 'حرفان')} onChange={(e) => { setCode(e.target.value.toUpperCase().slice(0, 2)); touch(true); }} /></label>
          <label className="pl-line"><span className="pl-lb">{T('Centre', 'المركز')}</span><input id="rg-at" dir="ltr" value={text} placeholder={sector ? '21.418000, 39.891500' : '21.356000, 39.984500'} onChange={(e) => type(e.target.value)} /></label>
          {taken && <p className="pl-warn" role="alert">{T('This sector already has this country.', 'هذه الدولة موجودة في هذا القطاع.')}</p>}
          {said && <p className="pl-said" role="status">{X(said)}</p>}
          {far && <p className="pl-warn" role="alert">{T(`This point is outside ${X(SECTOR_NAMES[sector])}.`, `هذه النقطة خارج ${X(SECTOR_NAMES[sector])}.`)}</p>}
          <p className="pl-tip">{T('Type the coordinates or click on the map. The extent of the region follows from its camps.', 'اكتب الإحداثيات أو انقر على الخريطة. تتحدد مساحة المنطقة من مخيماتها.')}</p>
        </div>
        <footer className="pl-foot">
          {fault && <p className="pl-warn" role="alert">{X(fault)}</p>}
          {leaving ? <><p className="pl-warn" role="alert">{T('Leave without saving?', 'الخروج دون حفظ؟')}</p><div className="pl-two"><button type="button" className="pl-quiet" onClick={() => setLeaving(false)}>{T('Keep working', 'متابعة العمل')}</button><button type="button" className="pl-go" onClick={() => onClose()}>{T('Leave', 'خروج')}</button></div></>
            : <button type="button" className="pl-go" disabled={busy || !ready} aria-busy={busy} onClick={() => void save()}>{busy ? T('Saving…', 'جارٍ الحفظ…') : old ? T('Save', 'حفظ') : T('Add region', 'إضافة المنطقة')}</button>}
        </footer>
      </section>
      <button type="button" className="pl-x" aria-label={T('Close', 'إغلاق')} disabled={busy} onClick={away}>×</button>
    </div>
  );
}
