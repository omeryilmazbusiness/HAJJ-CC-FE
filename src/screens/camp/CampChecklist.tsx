import { useMemo, useState } from 'react';
import { Stage } from '../../dc/Stage';
import type { ShellProps } from '../../dc/types';
import { GpmHeader } from '../../shell/GpmHeader';
import { useIssues } from '../qms/issues';
import {
  REGIONS, SECTORS, SECTOR_NAMES, SHARED, TENTS_PER_REGION, TENTS_PER_SECTOR,
  locate, meanReadiness, openIssues, tally, type SharedTent, type Text,
} from './camps';
import { GROUPS, LAYERS, SHARED_INFO, colorOf } from './sharedInfo';
import { CAMERAS, TentMap, useMapView } from './TentMap';
import type { MapMode } from './tentscape';
import { ViewSwitch, type TentsView } from '../tents/ViewSwitch';
import { BAD, Icon, OK, SECTOR_COLORS, SKY, SharedPopup, TentPopup, WARN, bar, color, readinessColor, words } from './tentViews';

const NEWS: { name: Text; color: string; items: [Text, Text][] }[] = [
  { name: ['Reminders', 'التذكيرات'], color: SKY, items: [
    [['Camp 2 checklist review', 'مراجعة قائمة فحص المخيم ٢'], ['14:00', '١٤:٠٠']],
    [['Contractor sign-off · Al Baddad', 'اعتماد المقاول · البداد'], ['16:30', '١٦:٣٠']],
    [['Water pressure re-test · Fonten', 'إعادة اختبار الضغط · فونتن'], ['Tomorrow 08:00', 'غدًا ٠٨:٠٠']],
    [['Fire exit audit · Nigeria', 'تدقيق مخارج الحريق · نيجيريا'], ['Tomorrow 10:30', 'غدًا ١٠:٣٠']],
  ] },
  { name: ['Announcements', 'الإعلانات'], color: WARN, items: [
    [['Arafat tent handover window opens', 'بدء نافذة تسليم خيام عرفات'], ['Day −3', 'اليوم −٣']],
    [['Mina checklist deadline moved up 12h', 'تقديم موعد قائمة منى ١٢ ساعة'], ['Notice', 'تنبيه']],
    [['New SLA policy for critical faults', 'سياسة مهلة جديدة للأعطال الحرجة'], ['Ops', 'العمليات']],
    [['Weather advisory · heat 41°C', 'تنبيه طقس · حرارة ٤١°'], ['Advisory', 'إرشاد']],
  ] },
];
/** How far the map moves aside for the list. */
const MAP_SHIFT = 0.15;
/** Index of the public group, whose areas belong to no camp, and of the fire lanes. */
const PUBLIC = GROUPS.length - 1;
const FIRE_LANE = 24;

export function CampChecklist({ onView, ...shell }: ShellProps & { onView: (view: TentsView) => void }) {
  const w = words(shell.lang);
  const { T, N, X, pct, rtl } = w;
  const sector = Math.max(0, SECTORS.indexOf(shell.sector));
  const [region, setRegion] = useState(-1);
  const [open, setOpen] = useState(-1);
  /** Shared tent in view (index into SHARED) and the kind picked in the list. */
  const [focus, setFocus] = useState(-1);
  const [kind, setKind] = useState(-1);
  /** Kind of shared tent whose window is open. */
  const [openKind, setOpenKind] = useState(-1);
  /** Heading of the area list that is open. */
  const [group, setGroup] = useState(PUBLIC);
  const [picked, setPicked] = useState(0);
  const all = useIssues();
  const issues = useMemo(() => openIssues(all), [all]);

  // The header can change the sector too: a region of the other sector is then no longer selected.
  const reg = region >= 0 && locate(region * TENTS_PER_REGION).sector === sector ? region : -1;
  if (reg !== region) setRegion(-1);
  const near = focus >= 0 && SHARED[focus].sector === sector ? focus : -1;
  if (near !== focus) { setFocus(-1); setKind(-1); }

  const map = useMapView({ issues, sector, reg, near });
  const { act, spot, shown, camera, failed, settle } = map;
  /** The layer shown on its own; picking the fire lanes shows theirs. Nothing on the ground is coloured until then. */
  const layer = picked || (kind === FIRE_LANE ? LAYERS.length : 0);
  const leave = () => { setFocus(-1); setKind(-1); };
  const pickSector = (s: number) => { leave(); shell.onSector(SECTORS[s]); setRegion(-1); settle(); };
  // With a shared tent in view, the region in use brings its own view back first.
  const pickRegion = (r: number) => { leave(); shell.onSector(SECTORS[r >> 2]); setRegion(reg === r && near < 0 ? -1 : r); settle(); };
  const pickCamera = (id: MapMode) => { leave(); map.pickCamera(id); };

  /** The shared tents of one kind in the sector, or in the region when one is selected. */
  const ofKind = (k: number) => SHARED.flatMap((t, i) => (t.type === k && t.sector === sector && (reg < 0 || t.region < 0 || t.region === reg) ? [i] : []));
  // Pressing a kind again goes on to its next tent.
  const pickKind = (k: number) => { const list = ofKind(k); setKind(k); setFocus(list[(list.indexOf(near) + 1) % list.length]); };

  const ready = SECTORS.map((_, s) => pct(Math.round((tally(s * TENTS_PER_SECTOR, (s + 1) * TENTS_PER_SECTOR, issues).ready / TENTS_PER_SECTOR) * 100)));
  const readyText = (s: number) => T(`${ready[s]} ready`, `${ready[s]} جاهزة`);
  const c = reg >= 0 ? tally(reg * TENTS_PER_REGION, (reg + 1) * TENTS_PER_REGION, issues) : tally(sector * TENTS_PER_SECTOR, (sector + 1) * TENTS_PER_SECTOR, issues);
  const stats: [string, number, string][] = [
    [T('Ready', 'جاهزة'), c.ready, OK],
    [T('At risk', 'معرّضة للخطر'), c.risk, WARN],
    [T('QMS issues', 'مشكلات الجودة'), c.issue, BAD],
    [T('Blocked', 'متعثرة'), c.blocked, '#FDA4AF'],
    [T('Shared areas', 'مناطق مشتركة'), SHARED.filter((t) => (reg >= 0 ? t.region === reg : t.sector === sector)).length, '#7DD3FC'],
  ];
  const place = locate(Math.max(0, act));
  const head = near >= 0
    ? { over: w.place(SHARED[near]), name: X(SHARED_INFO[SHARED[near].type].name), c: colorOf(SHARED[near].type) }
    : spot
    ? { over: X(SECTOR_NAMES[sector]), name: `${X(REGIONS[place.region].name)}${T(', ', '، ')}${w.camp(place.camp)}`, c: SECTOR_COLORS[sector] }
    : reg >= 0
      ? { over: X(SECTOR_NAMES[sector]), name: X(REGIONS[reg].name), c: SECTOR_COLORS[sector] }
      : { over: readyText(sector), name: X(SECTOR_NAMES[sector]), c: OK };
  // Pins: the public areas by default, those under the open heading once a region is selected, one kind once it is picked.
  const wanted = (t: SharedTent) => {
    if (kind >= 0) return t.type === kind && (reg < 0 || t.region < 0 || t.region === reg);
    if (layer) return false;
    return reg >= 0 ? t.region === reg && (group === PUBLIC || GROUPS[group]?.kinds.includes(t.type)) && (group !== PUBLIC || SHARED_INFO[t.type].layer === 1) : t.region < 0;
  };
  const pinned = SHARED.flatMap((t, i) => (t.sector === sector && i !== shown && wanted(t) ? [i] : []));
  const inner = rtl ? 'rtl' : 'ltr';

  return (
    <Stage className="sc-camp" onNavigate={shell.onNavigate}>
      <div dir={inner} className={`scr ${inner}`}>
        <GpmHeader {...shell} active="camp" />
        <main>
          <TentMap
            w={w}
            issues={issues}
            view={map}
            shift={MAP_SHIFT}
            layer={layer}
            pinned={pinned}
            paused={open >= 0 || openKind >= 0}
            // Clear of the list, the title and the figures below.
            room={(x, y) => x > 460 && x < 1880 && y > (x > 1360 ? 130 : 86) && y < 900}
            onRegion={pickRegion}
            onArea={(i) => { setKind(SHARED[i].type); setFocus(i); }}
            onTent={setOpen}
            onKind={setOpenKind}
          />

          <ViewSwitch view="real" lang={shell.lang} onView={onView} />

          <nav className="tree" aria-label={T('Regions and shared areas', 'المناطق والمرافق المشتركة')}>
            {SECTORS.map((s, si) => (
              <div key={s} className="grp">
                <button type="button" className="sec" style={color(SECTOR_COLORS[si])} onClick={() => pickSector(si)}>{X(SECTOR_NAMES[si])}<span>{readyText(si)}</span></button>
                {REGIONS.map((r, i) => {
                  if (i >> 2 !== si || si !== sector) return null;
                  const p = meanReadiness(r);
                  const count = [...issues.keys()].filter((t) => locate(t).region === i).length;
                  return (
                    <div key={r.name[0]}>
                      <button type="button" className="row" aria-pressed={reg === i} onClick={() => pickRegion(i)}>
                        <i className="dot" style={color(readinessColor(p))} />
                        <span className="nm">{X(r.name)}</span>
                        {count > 0 && <span className="crt" role="img" aria-label={T(`${count} QMS issues`, `${N(count)} مشكلات جودة`)}><Icon d="M3 20L12 4l9 16H3zM12 10v4M12 17v.2" size={13} width={2.2} />{N(count)}</span>}
                        <span className="pc">{pct(p)}</span>
                      </button>
                      {reg === i && (
                        <div className="cps">
                          {r.camps.map((v, ci) => <div key={ci}><span>{w.camp(ci)}</span><i className="bar" style={bar(readinessColor(v), v)} /><span className="pc">{pct(v)}</span></div>)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
            <div className="grp sh">
              {GROUPS.map((g, gi) => (
                <div key={g.name[0]}>
                  <button type="button" className="gr" aria-expanded={group === gi} onClick={() => setGroup(group === gi ? -1 : gi)}>
                    <span className="nm">{X(g.name)}</span><span className="pc">{N(g.kinds.length)}</span><Icon d="M6 9l6 6 6-6" size={16} width={2} />
                  </button>
                  {group === gi && g.kinds.map((k) => (
                    <button key={k} type="button" className="row" aria-pressed={kind === k} style={color(colorOf(k))} onClick={() => pickKind(k)}>
                      <Icon d={SHARED_INFO[k].icon} size={19} /><span className="nm">{X(SHARED_INFO[k].name)}</span><span className="pc">{N(ofKind(k).length)}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </nav>

          {!failed && (
            <div className="lays" role="group" aria-label={T('Layers', 'الطبقات')}>
              <div>
                {LAYERS.map((l, i) => <button key={l.code} type="button" aria-pressed={layer === i + 1} style={color(l.color)} onClick={() => setPicked(layer === i + 1 ? 0 : i + 1)}><i className="dot" />{X(l.name)}</button>)}
              </div>
              {layer > 0 && <p key={layer}><b dir="ltr">{LAYERS[layer - 1].code}</b>{X(LAYERS[layer - 1].rule)}</p>}
            </div>
          )}

          <div className="head" style={color(head.c)}><p>{head.over}</p><h1>{head.name}</h1></div>

          <div className="foot">
            <dl>{stats.map(([name, v, col]) => <div key={name}><dt style={color(col)}><i className="dot" />{name}</dt><dd>{N(v)}</dd></div>)}</dl>
            {!failed && (
              <div className="tabs" role="group" aria-label={T('Camera', 'الكاميرا')}>
                {CAMERAS.map((m) => <button key={m.id} type="button" aria-pressed={camera === m.id && near < 0} onClick={() => pickCamera(m.id)}><Icon d={m.d} />{X(m.name)}</button>)}
              </div>
            )}
          </div>

          <div className="news">
            {NEWS.map((n) => (
              <div key={n.name[0]}>
                <span className="st" style={color(n.color)}><i />{X(n.name)}</span>
                <div className="mq"><div>{[...n.items, ...n.items].map(([title, when], i) => <span key={i} aria-hidden={i >= n.items.length}><b>{X(title)}</b>{X(when)}</span>)}</div></div>
              </div>
            ))}
          </div>
        </main>
        {open >= 0 && <TentPopup tent={open} issues={issues} w={w} onClose={() => setOpen(-1)} />}
        {openKind >= 0 && <SharedPopup type={openKind} w={w} onType={setOpenKind} onClose={() => setOpenKind(-1)} />}
      </div>
    </Stage>
  );
}

export default CampChecklist;
