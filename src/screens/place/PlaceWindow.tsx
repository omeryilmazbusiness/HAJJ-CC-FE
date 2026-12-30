/** The place editors over the whole screen. They start when the maps show what the backend holds now. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SiteWait } from '../site/SiteWait';
import { PARCELS, SECTORS, TENTS, type Text } from '../site/data';
import { campAt, renew, useSite } from '../site/live';
import { readPoints, toLocal, type Pt } from './geo';
import { PlaceEditor, type Start } from './PlaceEditor';
import { RegionEditor } from './RegionEditor';
import './place.css';

type Rec = Record<string, string> & { id: string };
/** A new record, or the one with this id; `tent` is the tent that it is about. */
export interface PlaceAsk { kind: 'region' | 'camp'; id?: string; sector?: string; region?: string; tent?: string }
export interface Stored { id: string; text: Text; /** Everything was stored. */ done: boolean }
export interface PlaceWindowProps { lang: 'en' | 'ar'; ask: PlaceAsk; regions: Rec[]; camps: Rec[]; onClose: (stored?: Stored) => void; onNewRegion: (sector: string) => void }

const sectorOf = (name?: string) => Math.max(0, (SECTORS as readonly string[]).indexOf(name ?? ''));
const pointOf = (r?: Rec): Pt | undefined => { const at = r?.at ? readPoints(r.at).points[0] : undefined; return at && toLocal(sectorOf(r!.sector), at); };

/** A stored camp as the editor takes it: its boundary, the tents that stand and those that wait for a place. */
function campFrom(r: Rec, tent?: string): Partial<Start> {
  const sector = sectorOf(r.sector), own = campAt(r.id), ground = own < 0 ? [] : PARCELS.filter((p) => p.sector === sector && p.camp === own), tents = TENTS.filter((t) => t.live?.campId === r.id);
  const spots = tents.map((t) => ({ id: t.number, key: t.id, use: t.kind, cap: t.pilgrims, w: t.w, l: t.l, ...(t.loose ? {} : { set: true, x: t.x, z: t.z, rot: t.rot }) }));
  const parts = ground.map((p) => p.ring.map(([x, z]): Pt => [x, z])), loose = spots.filter((s) => !('x' in s));
  return {
    id: r.id, own, sector, name: r.name, region: r.region, people: r.pilgrims, from: r.src || 'plan', loose, step: parts.length && (tent || loose.length) ? 2 : 1, picked: tents.find((t) => t.id === tent)?.number ?? -1,
    d: { parts: parts.length ? parts : [[]], part: 0, gate: ground[0] ? [ground[0].gate.x, ground[0].gate.y] : null, spots: spots.flatMap((s) => ('x' in s ? [s as Start['d']['spots'][number]] : [])) },
  };
}

export function PlaceWindow({ lang, ask, regions, camps, onClose, onNewRegion }: PlaceWindowProps) {
  const site = useSite(), [ready, setReady] = useState<'no' | 'yes' | 'failed'>('no'), stage = useMemo(() => document.querySelector('.dcs-stage'), []);
  /** What the maps showed when the backend did not answer: not good enough to work on. */
  const stale = useRef<number | null>(null);
  // A region needs no season; a camp cannot be there without one.
  useEffect(() => { let on = true; void renew().then((ok) => { if (on) { stale.current = ok ? null : site.version; setReady(ok || ask.kind === 'region' ? 'yes' : 'failed'); } }); return () => { on = false; }; }, [ask.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (site.state === 'ready' && ready === 'failed' && site.version !== stale.current) setReady('yes'); }, [site, ready]);
  const start = useMemo(() => (ready === 'yes' && ask.kind === 'camp' ? ask.id ? campFrom(camps.find((c) => c.id === ask.id)!, ask.tent) : { sector: sectorOf(ask.sector), region: ask.region ?? '' } : undefined), [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const old = ask.kind === 'region' && ask.id ? regions.find((r) => r.id === ask.id) : undefined;
  return createPortal(
    <div className="pl-window" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {ready !== 'yes' ? <><SiteWait site={ready === 'failed' ? { ...site, state: 'failed' } : { state: 'loading', version: 0 }} lang={lang} /><button type="button" className="pl-x" aria-label={lang === 'ar' ? 'إغلاق' : 'Close'} onClick={() => onClose()}>×</button></>
        : ask.kind === 'region' ? <RegionEditor lang={lang} version={site.version} regions={regions.map((r) => ({ id: r.id, sector: sectorOf(r.sector), code: r.code }))} start={old ? { id: old.id, sector: sectorOf(old.sector), name: old.name, code: old.code, at: pointOf(old) ?? null } : { sector: sectorOf(ask.sector) }} onClose={onClose} />
          : <PlaceEditor lang={lang} version={site.version} start={start} regions={regions.map((r) => ({ id: r.id, sector: sectorOf(r.sector), name: (lang === 'ar' && r.ar) || r.name, at: pointOf(r) }))} camps={camps.map((c) => ({ sector: sectorOf(c.sector), region: c.region, name: c.name }))} onClose={onClose} onNewRegion={ask.id ? undefined : (s) => onNewRegion(SECTORS[s])} />}
    </div>, stage ?? document.body);
}
