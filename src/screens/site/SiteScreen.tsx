/**
 * Tents screen with the real camps of Hajj 2027: the map in three looks (radar, detailed, realistic), the countries and
 * their camps, the record of each camp, and every tent with its real plan, contents and measures.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import './site.css';
import { Stage } from '../../dc/Stage';
import type { ShellProps } from '../../dc/types';
import { GpmHeader } from '../../shell/GpmHeader';
import { Soft } from '../../shell/Soft';
import { useIssues } from '../qms/issues';
import { ViewSwitch, type TentsView } from '../tents/ViewSwitch';
import { MODES, SiteMapView, useSiteView } from './SiteMapView';
import { SiteWait } from './SiteWait';
import { useSite } from './live';
import { TentDetail, type SideTab } from './TentDetail';
import { CAMPS, COUNTRIES, KINDS, KIND_ONE, KIND_ORDER, PARCELS, PLACES, POIS, SECTORS, SECTOR_NAMES, TENTS, THINGS, areaOf, campsIn, countIssues, countryOf, kitOf, openIssues, planned, words, type Text, type Words } from './data';
import type { Mode, SiteMap } from './field';
import type { TentScene, TentViewName } from './inside';
import { Icon, tint } from './ui';

/** Rules and dates from the camp documents. */
const NEWS: [Text, Text][] = [
  [['Handover defects', 'عيوب التسليم'], ['report within 5 days of taking over the camp', 'يُبلَّغ عنها خلال ٥ أيام من استلام المخيم']],
  [['Mina alterations', 'تعديلات منى'], ['permit and correction deadline was 15 December 2026', 'انتهت مهلة التصاريح والتصحيح في ١٥ ديسمبر ٢٠٢٦']],
  [['Before any addition', 'قبل أي إضافة'], ['a Tasleem permit is required', 'يلزم تصريح من منصة تسليم']],
  [['Arafat', 'عرفات'], ['traditional tents are banned, only fire-resistant tents may stand', 'تُمنع الخيام التقليدية ويُسمح بالخيام المقاومة للحريق فقط']],
  [['Unlicensed work', 'أعمال بلا ترخيص'], ['fine of 50,000 SAR', 'غرامة ٥٠٬٠٠٠ ريال']],
  [['Plans', 'المخططات'], ['Kidana and Civil Defence must approve them before work starts', 'يلزم اعتماد كدانة والدفاع المدني قبل بدء العمل']],
];
const TRANSPORT: Record<string, Text> = { regular: ['Regular buses', 'حافلات عادية'], shuttle: ['Shuttle buses', 'حافلات ترددية'] };
const DEVELOPER: Record<string, Text> = { kidana: ['Kidana', 'كدانة'], contractor: ['Contractor', 'مقاول'], '': ['Not stated', 'غير مذكور'] };

const arc = (r: number, from: number, to: number) => { const p = (t: number) => { const a = t * Math.PI * 2 - Math.PI / 2; return `${(110 + Math.cos(a) * r).toFixed(2)} ${(110 + Math.sin(a) * r).toFixed(2)}`; }; return `M${p(from)}A${r} ${r} 0 ${to - from > .5 ? 1 : 0} 1 ${p(to)}`; };
/** Share of every country in the pilgrims, around how full the official places are. */
function Dial({ w, sector, country, pilgrims, places }: { w: Words; sector: number; country: number; pilgrims: number; places: number }) {
  const shares = COUNTRIES.map((_, i) => campsIn(sector, i).reduce((a, c) => a + planned(c, sector).pilgrims, 0)), total = shares.reduce((a, b) => a + b, 0) || 1; let at = 0;
  return (
    <div className="dial">
      <svg viewBox="0 0 220 220" aria-hidden="true">
        {COUNTRIES.map((k, i) => { const from = at; at += shares[i] / total; return shares[i] > 0 && <path key={k.key} className="grow" pathLength="1" d={arc(98, from + .003, at - .003)} stroke={k.color} strokeWidth="9" opacity={country < 0 || country === i ? 1 : .22} />; })}
        <circle cx="110" cy="110" r="84" strokeWidth="3" className="rail" /><path key={places} className="grow fill" pathLength="1" d={arc(84, 0, places ? Math.min(.999, pilgrims / places) : 0)} strokeWidth="3" />
        <g className="spin"><path d={`${arc(107, 0, .12)}${arc(107, .3, .36)}${arc(107, .55, .8)}`} strokeWidth="1.2" className="thin" /></g>
      </svg>
      <p><b>{w.n(pilgrims)}</b><span>{w.T('pilgrims', 'حاج')}</span><small>{w.T(`${w.n(places)} official places`, `${w.n(places)} مكان رسمي`)}</small></p>
    </div>
  );
}

/* ---------- one camp ---------- */
function CampCard({ w, camp, sector, kit, onKit }: { w: Words; camp: number; sector: number; kit: boolean; onKit: () => void }) {
  const { T, X, n, N } = w, k = CAMPS[camp], p = planned(camp, sector), a = areaOf(camp, sector), ps = PARCELS.filter((p) => p.camp === camp && p.sector === sector), m2 = T('m²', 'م²'), r = a.corridor_rules, e = a.camp_level;
  /** A dash for what nobody has said yet. */
  const known = (v: number, unit = '', digits?: number) => (v ? `${n(v, digits)}${unit && ` ${unit}`}` : '–');
  const max = Math.max(...Object.values(a.tents)), facts: [string, string][] = [
    [T('Pilgrims', 'الحجاج'), known(p.pilgrims)], [T('Official places', 'الأماكن الرسمية'), known(p.official_places)],
    [T('Ground', 'الأرض'), known(a.area_m2, m2)], [T('Open ground', 'المساحة المفتوحة'), a.area_m2 ? `${n(a.open_area_m2)} ${m2}` : known(0)],
    [T('Ground per pilgrim', 'الأرض لكل حاج'), known(a.m2_per_pilgrim_parcel, m2, 2)], [T('Tent per pilgrim', 'الخيمة لكل حاج'), known(a.m2_per_pilgrim_tent, m2, 2)],
    [T('Class', 'الفئة'), known(p.package_class)], [T('Square', 'المربع'), p.square ? N(p.square) : known(0)], [T('Built by', 'التطوير'), X(DEVELOPER[p.built_by])],
    [T('Transport', 'النقل'), p.transport ? X(TRANSPORT[p.transport]) : known(0)], [T('Handover paper', 'محضر التسليم'), p.handover_paper ? T('Found', 'موجود') : T('Not found', 'غير موجود')],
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
      {kitOf(camp, sector) && <button type="button" className="kit" aria-pressed={kit} onClick={onKit}><span>{T('Shade, mist fans and lights in the lanes', 'التظليل ومراوح الرذاذ وإنارة الممرات')}<small>{T(`at least ${r.shade_min_pct}% shade, a fan every ${r.mist_fan_max_spacing_m} m, a light every ${r.led_max_spacing_m} m`, `تظليل ${N(r.shade_min_pct)}٪ على الأقل، ومروحة كل ${N(r.mist_fan_max_spacing_m)} م، وإنارة كل ${N(r.led_max_spacing_m)} م`)}</small></span><i /></button>}
    </section>
  );
}

/** Tents without a place that are listed at once. */
const LISTED = 6;
export interface SiteStart { country?: number; camp?: number; mode?: Mode; open?: number; view?: TentViewName; dims?: boolean; part?: string; tab?: SideTab; kit?: boolean; place?: number; target?: number; onMap?: (m: SiteMap) => void; onTent?: (s: TentScene) => void }
type SiteProps = ShellProps & { view: TentsView; onView: (v: TentsView) => void; start?: SiteStart };
export function SiteScreen(shell: SiteProps) {
  const site = useSite(), ar = shell.lang === 'ar';
  return (
    <Stage className={`sc-site ${shell.view !== 'real' ? 'holo' : 'real'}`} onNavigate={shell.onNavigate}>
      <div dir={ar ? 'rtl' : 'ltr'} className={`scr ${ar ? 'rtl' : ''}`}>
        <GpmHeader {...shell} active="camp" />
        {site.state === 'ready' ? <Site key={site.version} {...shell} /> : <main><SiteWait site={site} lang={shell.lang} /></main>}
      </div>
    </Stage>
  );
}

function Site({ view: look, onView, start = {}, ...shell }: SiteProps) {
  const w = useMemo(() => words(shell.lang), [shell.lang]), { T, X, n, N } = w;
  const sector = Math.max(0, SECTORS.indexOf(shell.sector)), all = useIssues(), issues = useMemo(() => openIssues(all), [all]), holo = look !== 'real';
  const [first] = useState(start), map = useSiteView(issues, sector, first), { mode, country, camp, contacts, tour, spot, pickMode, pickCountry, pickCamp, pickTent } = map;
  const [open, setOpen] = useState(start.open ?? -1), [place, setPlace] = useState(start.place ?? -1), [kit, setKit] = useState(start.kit ?? false);

  const [close] = useState(() => () => setOpen(-1));

  const set = camp >= 0 ? [camp] : campsIn(sector, country), sum = (f: (i: number) => number) => set.reduce((a, i) => a + f(i), 0);
  const pilgrims = sum((i) => planned(i, sector).pilgrims), figures: [string, string, string?][] = [[T('Tents', 'الخيام'), n(sum((i) => areaOf(i, sector).tents_total))], [T('Pilgrims', 'الحجاج'), n(pilgrims)], [T('Camp ground, m²', 'أرض المخيمات، م²'), n(sum((i) => areaOf(i, sector).area_m2))]];
  const short = sum((i) => areaOf(i, sector).shortfall); if (short) figures.push([T('Without a place', 'بلا مكان'), n(short), 'amber']); figures.push([T('QMS issues', 'مشكلات الجودة'), n(countIssues(issues, tour)), tour.length ? 'red' : '']);
  const title = country >= 0 ? X(COUNTRIES[country].name) : X(SECTOR_NAMES[sector]);
  /** Added by hand: nobody has surveyed where they stand. */
  const loose = useMemo(() => TENTS.flatMap((t, i) => (t.loose && t.sector === sector && (camp >= 0 ? t.camp === camp : country < 0 || (t.camp >= 0 && countryOf(t.camp) === country)) ? [i] : [])), [sector, camp, country]);
  const shownCamp = camp >= 0 ? camp : -1;

  return (
    <>
        <main>
          <SiteMapView w={w} view={map} issues={issues} look={look} place={place} kit={kit} paused={open >= 0} onOpen={setOpen} onMap={first.onMap} />

          <ViewSwitch view={look} lang={shell.lang} onView={onView} />
          <nav className="left" aria-label={T('Countries and camps', 'الدول والمخيمات')}>
            <div className="secs" role="group" aria-label={T('Sector', 'القطاع')}>{SECTORS.map((s, i) => <button key={s} type="button" aria-pressed={i === sector} onClick={() => shell.onSector(s)}>{X(SECTOR_NAMES[i])}</button>)}</div>
            <h1>{title}</h1>
            <p className="sub">{(() => { const c = campsIn(sector, country).length, at = country >= 0 ? `${X(SECTOR_NAMES[sector])}${T(', ', '، ')}` : ''; return at + T(`${c} ${c === 1 ? 'camp' : 'camps'}, Hajj 2027`, `${N(c)} ${c > 10 ? 'مخيمًا' : 'مخيمات'}، حج ٢٠٢٧`); })()}</p>
            <Dial w={w} sector={sector} country={country} pilgrims={pilgrims} places={sum((i) => planned(i, sector).official_places)} />
            {COUNTRIES.map((k, i) => {
              const camps = campsIn(sector, i); if (!camps.length) return null;
              const bad = countIssues(issues, contacts.filter((t) => countryOf(TENTS[t].camp) === i));
              return (
                <div key={k.key} className="ctry">
                  <button type="button" className="row" aria-pressed={country === i} onClick={() => pickCountry(i)}><i className="key" style={tint(k.color)} /><span>{X(k.name)}</span>{bad > 0 && <em aria-label={T(`${bad} QMS issues`, `${N(bad)} مشكلات جودة`)}>{N(bad)}</em>}<b>{n(camps.reduce((a, c) => a + planned(c, sector).pilgrims, 0))}</b></button>
                  {country === i && <div className="chips">{camps.map((c) => <button key={c} type="button" aria-pressed={camp === c} className={contacts.some((t) => TENTS[t].camp === c) ? 'bad' : ''} onClick={() => pickCamp(c)}>{N(CAMPS[c].code)}</button>)}</div>}
                </div>
              );
            })}
            {country < 0 && <><h2>{T('Public places nearby', 'المرافق العامة القريبة')}</h2>{PLACES.map((g, i) => { const c = POIS[sector].filter((p) => g.kinds.includes(p.kind)).length; return c ? <button key={g.id} type="button" className="row s" aria-pressed={place === i} onClick={() => setPlace(place === i ? -1 : i)}><Icon size={17} d={g.icon} /><span>{X(g.name)}</span><b>{N(c)}</b></button> : null; })}</>}
          </nav>

          <aside className="right" aria-label={T('Details', 'التفاصيل')}>
            {shownCamp >= 0 && <CampCard w={w} camp={shownCamp} sector={sector} kit={kit} onKit={() => setKit(!kit)} />}
            {(shownCamp < 0 || tour.length > 0) && <h2>{T('Tents with a QMS issue', 'خيام بها مشكلة جودة')}</h2>}
            {tour.map((t) => <button key={t} type="button" className="con" aria-pressed={t === spot} onClick={() => { pickTent(t); if (t === spot) setOpen(t); }}><b>{N(TENTS[t].number)}</b><span>{X(issues.get(t)!.title)}<small>{w.place(t)}</small></span></button>)}
            {!tour.length && shownCamp < 0 && <p className="none">{T('No QMS issue here', 'لا توجد مشكلة جودة هنا')}</p>}
            {loose.length > 0 && <><h2>{T(`${loose.length} not on the map`, `${N(loose.length)} ليست على الخريطة`)}</h2>
              {loose.slice(0, LISTED).map((t) => <button key={t} type="button" className={`con${issues.has(t) ? '' : ' calm'}`} onClick={() => setOpen(t)}><b>{N(TENTS[t].number)}</b><span>{X(issues.get(t)?.title ?? KIND_ONE[TENTS[t].kind])}<small>{w.place(t)}</small></span></button>)}
              {loose.length > LISTED && <p className="none">{T(`and ${loose.length - LISTED} more; choose a camp`, `و${N(loose.length - LISTED)} أخرى؛ اختر مخيمًا`)}</p>}</>}
          </aside>

          <div className="foot">
            <dl>{figures.map(([t, v, k]) => <div key={t}><dt>{t}</dt><dd className={k}>{v}</dd></div>)}</dl>
            <div className="cams" role="group" aria-label={T('Camera', 'الكاميرا')}>
              {MODES.map((m) => <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => pickMode(m.id)}><Icon d={m.d} />{X(m.name)}</button>)}
            </div>
          </div>
          <div className="news"><div>{[...NEWS, ...NEWS].map(([a, b], i) => <span key={i} aria-hidden={i >= NEWS.length}><b>{X(a)}</b>{X(b)}</span>)}</div></div>
          <p className="src" dir="ltr">© OpenStreetMap contributors, Overture Maps. Heights: SRTM</p>
        </main>
        <Soft>{open >= 0 && <TentDetail key={open} tent={open} holo={holo} issues={issues} w={w} first={first.view} firstDims={first.dims} firstPart={first.part} firstTab={first.tab} onScene={first.onTent} onClose={close} />}</Soft>
    </>
  );
}
