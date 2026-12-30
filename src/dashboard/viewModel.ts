/** What Dashboard 1 shows, worked out from the tasks, issues and contractors of one sector. What has no data yet is 0; a dash only says that it could not be loaded. */
import type { MouseEvent } from 'react';
import { SECTOR_CODE } from '../api/places';
import type { Firm } from '../screens/contractor/firms';
import { isOpen, type Issue, type Priority } from '../screens/qms/issues';
import { FACES, REASONS, SATISFIED, type Reason } from '../scan/rating';
import type { IconName } from '../shell/icons';
import { FLAG_URL } from './assets';
import type { Base, Progress, Rated } from './data';

export interface DashState {
  lang: 'en' | 'ar'; sector: 'Arafat' | 'Mina';
  rfocus: number; rhover: boolean; rhold: number; chartI: number;
  sp: number; spTick: number; isx: number; isTick: number; cpx: number; cpTick: number; rgx: number; rgTick: number;
}
export interface Ctl {
  rm: boolean; nReg: number; nSp: number; nIs: number; nCp: number; nRg: number;
  cpHover: boolean; rgHover: boolean; isHover: boolean; spHover: boolean;
  state: () => DashState; patch: (p: Partial<DashState>) => void;
}
export interface Facts {
  base: Base; issues: readonly Issue[]; firms: readonly Firm[]; now: number; hajj: number;
  /** Hours in which an issue has to be solved, from the settings. */
  limits: Record<string, number>;
}
const NOTHING: Rated = { season: null, camps: [], days: [] };
type Program = Progress['places'][number]['program'];

const EM = '#34D399', CY = '#38BDF8', AM = '#F59E0B', RS = '#FB7185', IN = '#818CF8', WH = '#E2E8F0', NO = '#64748B';
const DAY = 86_400_000, HOUR = 3_600_000, /** The projects aim for this share. */ TARGET = 90;
/** The countries of the map, in its order. */
const LANDS = ['IQ', 'MY', 'SY', 'RU', 'EG', 'KG', 'KZ', 'XK'];
const LIMIT: Record<Priority, string> = { critical: 'Critical', high: 'High', medium: 'Medium' };
const RANK: Record<Priority, number> = { critical: 0, high: 1, medium: 2 };
const share = (done: number, total: number) => (total ? 100 * done / total : undefined);
/** Rounded, but 100 only when really everything is done. */
const whole = (p: number) => (p < 100 ? Math.min(99, Math.round(p)) : 100);
const arabic = new Intl.DisplayNames('ar', { type: 'region', fallback: 'none' });

export function buildView(st: DashState, ctl: Ctl, { base, issues: all, firms, now, hajj, limits }: Facts) {
  const ar = st.lang === 'ar', mina = st.sector === 'Mina';
  const T = (e: string, a: string) => (ar ? a : e), X = (t: readonly [string, string]) => t[ar ? 1 : 0];
  const D = (s: string | number) => (ar ? String(s).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[+x]).replace(/%/g, '٪').replace(/\./g, '٫') : String(s));
  const N = (n: number) => { const s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); return ar ? D(s).replace(/,/g, '٬') : s; };
  const failed = base.state === 'failed', zero = (unit = '') => (failed ? '–' : D(`0${unit}`)), P = (p: number | undefined) => (p === undefined ? zero('%') : D(`${whole(p)}%`));
  const t = {
    kpiAria: T('Key performance indicators', 'مؤشرات الأداء الرئيسية'), regTitle: mina ? T('Mina Sector', 'قطاع منى') : T('Arafat Sector', 'قطاع عرفات'),
    mapTitle: T('Camp Boundaries', 'حدود المخيمات'), myMaps: T('Open in My Maps', 'افتح في خرائطي'), overdue: T('Overdue', 'متأخرة'), elapsed: T('Elapsed', 'المنقضي'),
    waiting: T('Waiting for you', 'بانتظارك'), announce: T('Announcements', 'الإعلانات'), issues: T('Issues', 'المشكلات'), conTitle: T('Contractors', 'المقاولون'), spTitle: T('Escalations', 'التصعيدات'),
    catTitle: T('By category', 'حسب الفئة'), catCap: T('Active issues', 'المشكلات النشطة'), cpUnf: T('Unfinished QMS issues', 'مشكلات الجودة غير المنتهية'),
    colRegion: T('Country', 'الدولة'), colCamp: T('Camp', 'المخيم'), colTent: T('Tent', 'الخيمة'), colScope: T('Affected scope', 'النطاق المتأثر'), colContractor: T('Responsible contractor', 'المقاول المسؤول'),
    tickAria: T('What waits for you, and announcements', 'ما ينتظرك والإعلانات'),
    noWork: T('No tasks yet', 'لا مهام بعد'), noRegions: T('No regions in this sector yet.', 'لا مناطق في هذا القطاع بعد.'), noIssues: T('No active issues.', 'لا مشكلات نشطة.'), noFirms: T('No contractor works in this sector yet.', 'لا مقاول يعمل في هذا القطاع بعد.'),
    noEsc: T('Nothing is blocked or overdue.', 'لا شيء متعثر أو متأخر.'), firmFree: T('No open issues', 'لا مشكلات مفتوحة'), failed: T('This could not be loaded. We will try again in a minute.', 'تعذّر التحميل. سنحاول مجددًا بعد دقيقة.'),
  };

  /* ---------- the work of this sector ---------- */
  const { places, progress } = base, sector = places.sectors.find((s) => s.code === SECTOR_CODE[st.sector])?.id ?? '';
  // Work for the whole company belongs to both sectors.
  const here = (x: { sector_id: string | null }) => !x.sector_id || x.sector_id === sector;
  const history = progress.history.filter(here), rows = progress.places.filter(here);
  const line = (program: Program) => { const own = history.filter((h) => h.program === program), sum = (k: 'total' | 'done', i: number) => own.reduce((a, h) => a + h[k][i], 0); return Array.from({ length: 15 }, (_, i) => share(sum('done', i), sum('total', i))); };
  const series: { name: string; col: string; past: (number | undefined)[] }[] = [
    { name: T('Cahiziye', 'الجاهزية'), col: CY, past: line('cahiziye') }, { name: T('Q&Q', 'الجودة'), col: WH, past: line('quality_quantity') }, { name: T('Imtithal', 'امتثال'), col: EM, past: line('imtithal') },
  ];
  const [cahiziye, quality, imtithal] = series.map((s) => s.past[14]);

  /* ---------- issues ---------- */
  const issues = all.filter((x) => x.zone === st.sector), active = issues.filter(isOpen), count = (f: (x: Issue) => boolean) => issues.filter(f).length;
  const over = (x: Issue) => now - x.reported > limits[LIMIT[x.priority]] * HOUR, spent = (x: Issue) => (now - x.reported) / (limits[LIMIT[x.priority]] * HOUR);
  const closed = (x: Issue) => (isOpen(x) ? Infinity : x.log.at(-1)?.at ?? x.reported), ordered = [...active].sort((a, b) => RANK[a.priority] - RANK[b.priority] || spent(b) - spent(a));
  const openOn = Array.from({ length: 15 }, (_, i) => { const at = now - (14 - i) * DAY; return count((x) => x.reported <= at && closed(x) > at); });
  const crit = active.filter((x) => x.priority === 'critical').length;
  // In time: what was finished within its limit, out of what is finished or late.
  const done = issues.filter((x) => x.status === 'approved'), late = active.filter(over).length, kept = done.filter((x) => closed(x) - x.reported <= limits[LIMIT[x.priority]] * HOUR).length;
  const limitsHere = progress.limits.filter(here), due = done.length + late + limitsHere.reduce((a, x) => a + x.due, 0), inTime = share(kept + limitsHere.reduce((a, x) => a + x.in_time, 0), due);

  /* ---------- what the pilgrims say: satisfied are those who gave 4 or 5 of 5 ---------- */
  const { season, camps: ratedCamps, days: ratedDays } = base.rated ?? NOTHING, said = ratedCamps.filter((c) => c.sector_id === sector);
  const scores = FACES.map((_, i) => said.reduce((a, c) => a + c.scores[i], 0)), sum = (s: readonly number[]) => s.reduce((a, n) => a + n, 0), happy = (s: readonly number[]) => sum(s.slice(SATISFIED - 1));
  const voices = sum(scores), pleased = share(happy(scores), voices) ?? 0, count_ = (n: number) => `${N(n)} ${ar ? 'تقييم' : n === 1 ? 'rating' : 'ratings'}`;
  const lastDays = ratedDays.filter((d) => d.sector_id === sector).slice(-14);

  /* ---------- key figures ---------- */
  const spark = (values: (number | undefined)[]) => {
    const v = values.filter((x): x is number => x !== undefined); if (v.length < 2) return undefined;
    const w = 130, h = 40, lo = Math.min(...v), hi = Math.max(...v), span = Math.max(hi - lo, hi * .03, 1), min = (lo + hi) / 2 - span / 2, line = v.map((x, k) => `${(k * w / (v.length - 1)).toFixed(1)},${(4 + (1 - (x - min) / span) * (h - 8)).toFixed(1)}`).join(' ');
    return { line, area: `M${line.replace(/ /g, ' L')} L${w},${h} L0,${h} Z` };
  };
  const pct = (p: number | undefined) => (p === undefined ? { v: zero(), u: failed ? '' : D('%') } : { v: D(whole(p)), u: D('%') });
  const kpis: { title: string; icon: IconName; col: string; v: string; u: string; spark?: { line: string; area: string }; bar?: number; ring?: string; /** It opens a window. */ more?: boolean }[] = [
    { title: series[0].name, icon: 'camp', col: CY, ...pct(cahiziye), bar: cahiziye ?? 0 },
    { title: T('Quality & Quantity', 'الجودة والكمية'), icon: 'quality', col: CY, ...pct(quality), spark: spark(series[1].past) },
    { title: T('Imtithal', 'امتثال'), icon: 'imtithal', col: EM, ...pct(imtithal), spark: spark(series[2].past) },
    { title: T('Active QMS Issues', 'مشكلات الجودة النشطة'), icon: 'issue', col: RS, v: D(active.length), u: crit ? `${D(crit)} ${T('critical', 'حرجة')}` : '', spark: issues.length ? spark(openOn) : undefined },
    { title: T('Pilgrim Satisfaction', 'رضا الحجاج'), icon: 'satisfaction', col: IN, ...(base.state === 'ready' && !base.rated ? { v: '–', u: '' } : pct(voices ? pleased : undefined)), spark: spark(lastDays.map((d) => share(d.satisfied, d.ratings))), more: true },
    { title: T('SLA Compliance', 'الالتزام باتفاقية الخدمة'), icon: 'sla', col: EM, ...pct(inTime), ring: `${((inTime ?? 0) / 100 * 2 * Math.PI * 22).toFixed(1)} 138.2` },
  ];

  /* ---------- trajectory: the last 14 days, and what the pace of these days leads to ---------- */
  // The chart always runs left to right: its Arabic labels carry their own direction.
  const Z = (x: string) => (ar ? `\u2067${x}\u2069` : x), left = Math.max(1, Math.ceil((hajj - now) / DAY));
  const tj = (() => {
    const last = 29, XA = 38, XB = 408, xf = (i: number) => XA + i * (XB - XA) / last, yf = (v: number) => 8 + (100 - v) / 100 * 168;
    const drawn = series.flatMap((s, k) => {
      const cur = s.past[14]; if (cur === undefined) return [];
      const first = s.past.findIndex((x) => x !== undefined), pace = first < 14 ? (cur - s.past[first]!) / (14 - first) : 0, end = Math.max(0, Math.min(100, cur + pace * left));
      const values = [...s.past, ...Array.from({ length: 15 }, (_, i) => Math.max(0, Math.min(100, cur + pace * left * (i + 1) / 15)))];
      const path = (a: number, b: number) => values.slice(a, b + 1).map((v, i) => `${i ? 'L' : 'M'}${xf(a + i).toFixed(1)},${yf(v!).toFixed(1)}`).join('');
      return [{ ...s, k, cur, pace, end, values, hist: path(first, 14), proj: path(14, last), y0: yf(cur), y1: yf(end), ty: yf(end) }];
    });
    [...drawn].sort((a, b) => a.ty - b.ty).forEach((l, i, o) => { if (i && l.ty - o[i - 1].ty < 14) l.ty = o[i - 1].ty + 14; });
    const i = st.chartI, x = xf(i), day = i > 14 ? Math.round((i - 14) * left / 15) : 0;
    return {
      title: T('Trajectory & gap to target', 'المسار والفجوة عن المستهدف'), lg: series, todayX: xf(14), futW: XB - xf(14), projX: xf(14) + 8, projL: T('At this pace', 'بهذه الوتيرة'), tgtY: yf(TARGET), tgtL: Z(T(`Target ${TARGET}%`, D(`الهدف ${TARGET}%`))),
      grid: [0, 25, 50, 75, 100].map((v) => ({ y: yf(v), l: D(`${v}%`) })), lines: drawn.map((l) => ({ ...l, x: XB, lab: Z(`${l.name} ${P(l.end)}`) })),
      xl: ([[0, T('−14d', '−١٤ ي')], [7, T('−7d', '−٧ ي')], [14, T('Today', 'اليوم')], [21.5, `+${D(Math.round(left / 2))}${T('d', ' ي')}`], [29, T('Hajj day', 'يوم الحج')]] as [number, string][]).map(([at, l]) => ({ x: xf(at), l: Z(l) })),
      h: { now: T('Now', 'الآن'), gap: T('Gap', 'الفجوة'), req: T('Req./day', 'المطلوب/يوم'), vel: T('Now/day', 'الحالي/يوم'), hajj: T('Hajj day', 'يوم الحج') },
      table: series.map((s, k) => {
        const l = drawn.find((x) => x.k === k); if (!l) return { name: s.name, col: s.col, now: zero('%'), gap: zero(), req: zero(), vel: zero(), hajj: zero('%'), gapC: NO, velC: NO, hajjC: NO };
        const gap = Math.max(0, TARGET - whole(l.cur)), req = Math.max(0, TARGET - l.cur) / left, ok = l.pace >= req;
        return { name: s.name, col: s.col, now: P(l.cur), gap: gap ? `${D(gap)} ${T(gap === 1 ? 'pt' : 'pts', 'نقطة')}` : D(0), req: D(req.toFixed(1)), vel: D(l.pace.toFixed(1)), hajj: P(l.end), gapC: gap ? AM : EM, velC: ok ? EM : AM, hajjC: l.end >= TARGET ? EM : AM };
      }),
      hv: i < 0 || !drawn.length ? undefined : { x, bx: x > 280 ? x - 130 : x + 10, sub: Z(i === 14 ? T('Today', 'اليوم') : i === last ? T('Hajj day', 'يوم الحج') : i < 14 ? `−${D(14 - i)}${T('d', ' ي')}` : `+${D(day)}${T('d', ' ي')}`), rows: drawn.flatMap((l) => (l.values[i] === undefined ? [] : [{ col: l.col, l: Z(`${l.name} ${P(l.values[i])}`) }])) },
      move: (e: MouseEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(), n = Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) * 495 / r.width - XA) / ((XB - XA) / last)))); if (n !== ctl.state().chartI) ctl.patch({ chartI: n }); },
      leave: () => ctl.patch({ chartI: -1 }),
    };
  })();

  /* ---------- regions ---------- */
  const rank = (code: string) => { const i = LANDS.indexOf(code); return i < 0 ? LANDS.length : i; };
  const mine = places.regions.filter((r) => r.sector_id === sector).sort((a, b) => rank(a.country_code) - rank(b.country_code) || a.name.localeCompare(b.name));
  // Red is kept for QMS issues.
  const colour = (p: number | undefined) => (p === undefined ? NO : p >= 80 ? EM : p >= 70 ? CY : AM), arc = (p: number | undefined) => (376.99 * (1 - (p ?? 0) / 100)).toFixed(2);
  const regionName = (r: { name: string; country_code: string }) => { let name: string | undefined; try { name = ar ? arabic.of(r.country_code) : undefined; } catch { /* not a country */ } return name ?? r.name; };
  const regions = mine.map((r, i) => {
    const own = rows.filter((x) => x.region_id === r.id), of = (list: typeof own) => share(list.reduce((a, x) => a + x.done, 0), list.reduce((a, x) => a + x.total, 0)), p = of(own);
    const camps = places.camps.filter((c) => c.region_id === r.id), ids = new Set(camps.map((c) => c.id)), ready = camps.filter((c) => { const w = own.filter((x) => x.camp_id === c.id); return w.length > 0 && w.every((x) => x.done === x.total); }).length;
    const red = active.filter((x) => x.at.region === r.id && x.priority === 'critical').length, name = regionName(r);
    return {
      id: r.id, name, land: LANDS.indexOf(r.country_code), pct: P(p), col: colour(p), off: arc(p), flag: FLAG_URL[r.country_code.toLowerCase()], aria: `${name} ${P(p)}`,
      figures: [[T('Tents', 'الخيام'), N(places.tents.filter((x) => ids.has(x.camp_id)).length), 'lg'], [T('Ready camps', 'مخيمات جاهزة'), `${D(ready)} / ${D(camps.length)}`, ''], [T('Open critical', 'حرجة مفتوحة'), D(red), red ? 'hot' : '']] as const,
      tracks: ([['cahiziye', series[0].name, CY], ['quality_quantity', T('Quality & Quantity', 'الجودة والكمية'), WH], ['imtithal', series[2].name, EM]] as const).map(([program, title, col]) => { const x = of(own.filter((w) => w.program === program)); return { name: title, pct: P(x), w: x ?? 0, col }; }),
      enter: () => ctl.patch({ rfocus: i, rhover: true }), leave: () => ctl.patch({ rhover: false, rhold: Date.now() + 1800 }),
    };
  });
  const rgi = regions.length ? Math.floor(st.rgx / 2) % regions.length : 0, rgOne = regions.length > 0 && st.rgx % 2 === 1;
  const rgPager = regions.map((r, k) => ({ label: r.name, cur: rgOne && k === rgi, on: () => { ctl.nRg = Date.now() + 8000; ctl.patch({ rgx: 2 * k + 1, rgTick: ctl.state().rgTick + 1 }); } }));

  /* ---------- the window behind the satisfaction of the pilgrims ---------- */
  const day = (iso: string, long = false) => new Intl.DateTimeFormat(ar ? 'ar-u-nu-arab-ca-gregory' : 'en-GB', { day: 'numeric', month: long ? 'long' : 'short', ...(long && { year: 'numeric' }) }).format(new Date(`${iso}T12:00:00`));
  const named = (Object.keys(REASONS) as Reason[]).map((r) => ({ r, n: said.reduce((a, c) => a + (c.reasons[r] ?? 0), 0) })).sort((a, b) => b.n - a.n), low = voices - happy(scores);
  const sat = {
    title: T('Pilgrim Satisfaction', 'رضا الحجاج'), sector: mina ? T('Mina', 'منى') : T('Arafat', 'عرفات'), close: T('Close', 'إغلاق'), v: D(whole(pleased)), u: D('%'),
    count: count_(voices), mean: `${T('Average', 'المتوسط')} ${D((voices ? scores.reduce((a, n, i) => a + n * (i + 1), 0) / voices : 0).toFixed(1))} ${T('of 5', 'من ٥')}`,
    how: T('Pilgrims scan the QR code of their tent or camp and tap one of five faces. Good and very good count as satisfied. No names are kept.', 'يمسح الحاج رمز خيمته أو مخيمه ويختار وجهًا من خمسة. يُحتسب «جيدة» و«ممتازة» رضا. لا تُحفظ أي أسماء.'),
    when: !season ? T('Ratings open when a season has been planned.', 'يُفتح التقييم بعد التخطيط لموسم.') : season.open ? T(`Open until ${day(season.ends_on, true)}`, `مفتوح حتى ${day(season.ends_on, true)}`) : T(`Pilgrims can rate from ${day(season.starts_on, true)} to ${day(season.ends_on, true)}`, `يمكن للحجاج التقييم من ${day(season.starts_on, true)} إلى ${day(season.ends_on, true)}`),
    faces: FACES.map((f, i) => ({ icon: f.icon, name: X(f.name), n: N(scores[i]), w: share(scores[i], voices) ?? 0, good: i + 1 >= SATISFIED })).reverse(),
    whyT: T('What should be better', 'ما الذي ينبغي تحسينه'), why: named.map(({ r, n }) => ({ id: r, icon: REASONS[r].icon, name: X(REASONS[r].name), n: N(n), w: share(n, low) ?? 0 })),
    daysT: T('Satisfied by day', 'الرضا حسب اليوم'), days: lastDays.map((d) => { const p = P(share(d.satisfied, d.ratings)); return { id: d.on, l: day(d.on), p, h: share(d.satisfied, d.ratings) ?? 0, tip: `${day(d.on)} · ${p} · ${count_(d.ratings)}` }; }),
    campsT: T('Camps, the least satisfied first', 'المخيمات، الأقل رضا أولًا'), none: T('No ratings yet', 'لا تقييمات بعد'),
    camps: said.map((c) => { const n = sum(c.scores), region = places.regions.find((r) => r.id === c.region_id), top = (Object.keys(c.reasons) as Reason[]).sort((a, b) => c.reasons[b] - c.reasons[a])[0]; return { id: c.camp_id, p: share(happy(c.scores), n) ?? 0, n, name: `${T('Camp', 'مخيم')} ${D(places.camps.find((x) => x.id === c.camp_id)?.name ?? '')}`, flag: region && FLAG_URL[region.country_code.toLowerCase()], region: region ? regionName(region) : '', why: top && X(REASONS[top].name) }; })
      .sort((a, b) => a.p - b.p || b.n - a.n).map((c) => ({ ...c, pct: P(c.p), count: count_(c.n) })),
  };

  /* ---------- issues, one by one and as a list ---------- */
  const LV: Record<Priority, [string, string]> = { critical: [RS, T('Critical', 'حرجة')], high: [AM, T('High', 'عالية')], medium: [CY, T('Medium', 'متوسطة')] };
  const ST: Record<Issue['status'], string> = { open: T('Open', 'مفتوحة'), awaiting: T('In review', 'قيد المراجعة'), blocked: T('Blocked', 'متعثرة'), returned: T('Sent back', 'مُعادة'), approved: T('Completed', 'مكتملة'), rejected: T('Rejected', 'مرفوضة') };
  const hm = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60_000)), h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0'); return ar ? `${D(h)} س ${D(mm)} د` : `${h}h ${mm}m`; };
  const campOf = (x: Issue) => (x.camp ? `${T('Camp', 'مخيم')} ${D(x.camp)}` : T('All camps', 'كل المخيمات')), tentOf = (x: Issue) => (x.tent ? `${T('Tent', 'خيمة')} ${D(x.tent)}` : T('All tents', 'كل الخيام'));
  const placeOf = (x: Issue) => [X(x.country), x.camp && campOf(x), x.tent && tentOf(x)].filter(Boolean).join(' · ');
  const fault = (x: Issue) => {
    const [col, sev] = LV[x.priority], limit = limits[LIMIT[x.priority]] * HOUR, rest = limit - (now - x.reported);
    return {
      id: x.id, no: x.no, title: X(x.title), col, sev, status: ST[x.status], region: X(x.country), camp: campOf(x), tent: tentOf(x), place: x.tent ? tentOf(x) : x.camp ? campOf(x) : x.no, icon: x.icon, scope: X(x.category), firm: x.contractor?.name ?? '', firmText: x.contractor?.name ?? T('No contractor', 'بلا مقاول'),
      over: rest < 0, elapsed: hm(now - x.reported), w: Math.min(100, Math.round(100 * spent(x))), loc: placeOf(x), age: `${D(Math.max(0, Math.floor((now - x.reported) / HOUR)))}${T('h', ' س')}`,
      sla: `${T('SLA', 'المهلة')} ${hm(limit)}${T(' · ', '، ')}${rest < 0 ? `${T('over by', 'تجاوز')} ${hm(-rest)}` : `${hm(rest)} ${T('left', 'متبقية')}`}`,
    };
  };
  const top = ordered.slice(0, 3).map(fault), isStep = top.length ? st.isx % (top.length + 1) : 0, isOne = isStep < top.length;
  const isPager = top.map((x, k) => ({ label: x.no, cur: isOne && k === isStep, on: () => { ctl.nIs = Date.now() + 9000; ctl.patch({ isx: k, isTick: ctl.state().isTick + 1 }); } }));
  const tiles: { label: string; col: string; icon: IconName; n: string }[] = [
    { label: ST.open, col: CY, icon: 'open', n: D(count((x) => x.status === 'open' || x.status === 'returned')) }, { label: ST.awaiting, col: AM, icon: 'progress', n: D(count((x) => x.status === 'awaiting')) },
    { label: ST.blocked, col: RS, icon: 'blocked', n: D(count((x) => x.status === 'blocked')) }, { label: ST.approved, col: EM, icon: 'done', n: D(done.length) },
  ];
  const kinds = new Map<string, number>(); active.forEach((x) => kinds.set(X(x.category), (kinds.get(X(x.category)) ?? 0) + 1));
  const cats = [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name, n], i, l) => ({ name, n: D(n), col: i ? CY : AM, w: Math.round(100 * n / l[0][1]) }));

  /* ---------- contractors, the ones with the most open issues first ---------- */
  const crew = firms.filter((f) => f.status === 'active' && f.sector_ids.includes(sector)).map((f) => ({ f, open: ordered.filter((x) => x.contractor?.id === f.id) })).sort((a, b) => b.open.length - a.open.length || b.f.tents - a.f.tents).slice(0, 8);
  const cpi = crew.length ? st.cpx % crew.length : 0, now_ = crew[cpi];
  const cpc = now_ && {
    id: now_.f.id, name: now_.f.name, spec: now_.f.profile.work ?? '', col: now_.open.some((x) => x.priority === 'critical') ? RS : now_.open.length ? AM : EM, unf: D(now_.open.length),
    stats: [[T('Tents', 'الخيام'), N(now_.f.tents)], [T('Handed over', 'تم تسليمه'), P(share(now_.f.parts_approved, now_.f.parts))], [T('Solved issues', 'مشكلات محلولة'), N(done.filter((x) => x.contractor?.id === now_.f.id).length)]] as const,
    open: now_.open.slice(0, 3).map(fault),
  };
  const cpPager = crew.map((x, k) => ({ label: x.f.name, cur: k === cpi, on: () => { ctl.nCp = Date.now() + 9000; ctl.patch({ cpx: k, cpTick: ctl.state().cpTick + 1 }); } }));

  /* ---------- escalations: blocked, or past its time ---------- */
  const raised = active.filter((x) => x.status === 'blocked' || over(x)).sort((a, b) => spent(b) - spent(a)).slice(0, 6).map(fault), spi = raised.length ? st.sp % raised.length : 0;
  const spPager = raised.map((x, k) => ({ label: x.no, cur: k === spi, on: () => { ctl.nSp = Date.now() + 9000; ctl.patch({ sp: k, spTick: ctl.state().spTick + 1 }); } }));

  /* ---------- ticker: what only the GPM can decide, in both sectors, and the announcements ---------- */
  const mineToDo = all.filter((x) => x.status === 'awaiting' || (x.status === 'blocked' && x.heldBy === 'gpm')).sort((a, b) => a.reported - b.reported).slice(0, 12).map((x) => `${ST[x.status]} · ${x.no} ${X(x.title)} · ${placeOf(x)}`);
  const of = (i: number, n: number) => `${D(i + 1)} / ${D(n)}`;
  return {
    dir: ar ? 'rtl' : 'ltr', font: ar ? "'Noto Sans Arabic','Inter','Segoe UI',Tahoma,system-ui,sans-serif" : "'Inter','SF Pro Text',system-ui,sans-serif", t, tabCls: mina ? 'swapB' : 'swapA',
    kpis, sat, tj, worked: rows.length > 0, regions, rgOne, rgc: rgOne ? regions[rgi] : undefined, rgPager, rgCount: of(rgi, regions.length),
    tiles, list: top, cats, isc: isOne ? top[isStep] : undefined, isPager, isCount: of(isStep, top.length), cpc, cpPager, cpCount: of(cpi, crew.length), spc: raised.length ? raised[spi] : undefined, spPager, spCount: of(spi, raised.length),
    waiting: mineToDo.length ? mineToDo : [T('Nothing waits for your decision.', 'لا شيء ينتظر قرارك.')], news: base.news.length ? base.news : [T('No announcements.', 'لا إعلانات.')], waits: mineToDo.length > 0, newsy: base.news.length > 0,
  };
}
export type View = ReturnType<typeof buildView>;
