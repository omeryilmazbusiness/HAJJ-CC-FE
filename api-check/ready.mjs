/** npm run ready:load: a first list of ready issues for each thing in a tent, added to a backend where they are missing. Nothing is changed or removed. */
import { call, signIn } from './people.mjs';

const OFF = { id: 'off', name: ['Not working', 'لا يعمل'], icon: 'power', priority: 'medium' };
const BROKEN = { id: 'broken', name: ['Broken', 'مكسور'], icon: 'broken', priority: 'medium' };
const LOOSE = { id: 'loose', name: ['Loose', 'غير مثبت'], icon: 'loose', priority: 'high' };
const NOT_THERE = { id: 'missing', name: ['Missing', 'مفقود'], icon: 'missing', priority: 'medium' };
const DIRTY = { id: 'dirty', name: ['Dirty', 'متسخ'], icon: 'dirty', priority: 'medium' };
const WET = { id: 'wet', name: ['Wet', 'مبلل'], icon: 'water', priority: 'medium' };
const TORN = { id: 'torn', name: ['Torn', 'ممزق'], icon: 'broken', priority: 'medium' };
const NOISE = { id: 'noise', name: ['Loud noise', 'صوت مرتفع'], icon: 'sound', priority: 'medium' };
const SMELL = { id: 'smell', name: ['Bad smell', 'رائحة كريهة'], icon: 'smell', priority: 'medium' };
const LEAK = { id: 'leak', name: ['Water leak', 'تسرب مياه'], icon: 'water', priority: 'high' };
const NO_WATER = { id: 'no-water', name: ['No water', 'لا توجد مياه'], icon: 'tap', priority: 'high' };
const CLOGGED = { id: 'clogged', name: ['Clogged', 'مسدود'], icon: 'blocked', priority: 'high' };
/** Lists to start with, by the names of the things in the backend. */
const FIRST = {
  ac_unit: [
    { id: 'not-cooling', name: ['Not cooling', 'لا يبرد'], icon: 'warm', priority: 'high' },
    { id: 'no-power', name: ['Does not turn on', 'لا يعمل'], icon: 'power', priority: 'high' },
    { id: 'dripping', name: ['Dripping water', 'تسرب ماء'], icon: 'water', priority: 'medium' },
    { id: 'noise', name: ['Loud noise', 'صوت مرتفع'], icon: 'sound', priority: 'medium' },
    { id: 'smell', name: ['Bad smell', 'رائحة كريهة'], icon: 'smell', priority: 'medium' },
    { id: 'smoke', name: ['Smoke or sparks', 'دخان أو شرر'], icon: 'fire', priority: 'critical' },
  ],
  water_point: [
    { id: 'no-water', name: ['No water', 'لا توجد مياه'], icon: 'tap', priority: 'critical' },
    { id: 'warm', name: ['Water is warm', 'الماء دافئ'], icon: 'warm', priority: 'high' },
    { id: 'no-power', name: ['Does not turn on', 'لا تعمل'], icon: 'power', priority: 'high' },
    { id: 'leak', name: ['Water leak', 'تسرب مياه'], icon: 'water', priority: 'high' },
    { id: 'smell', name: ['Bad smell or taste', 'رائحة أو طعم كريه'], icon: 'smell', priority: 'high' },
    { id: 'dirty', name: ['Dirty', 'متسخة'], icon: 'dirty', priority: 'medium' },
  ],
  power_socket: [
    { id: 'no-power', name: ['No power', 'لا توجد كهرباء'], icon: 'power', priority: 'medium' },
    { id: 'usb', name: ['USB not charging', 'منفذ USB لا يشحن'], icon: 'usb', priority: 'medium' },
    { id: 'loose', name: ['Loose cover', 'غطاء غير مثبت'], icon: 'loose', priority: 'high' },
    { id: 'broken', name: ['Broken', 'مكسور'], icon: 'broken', priority: 'high' },
    { id: 'wires', name: ['Exposed wires', 'أسلاك مكشوفة'], icon: 'cable', priority: 'critical' },
    { id: 'burnt', name: ['Burnt or sparking', 'احتراق أو شرر'], icon: 'fire', priority: 'critical' },
  ],
  ceiling_light: [
    { id: 'off', name: ['Not working', 'لا تعمل'], icon: 'power', priority: 'medium' },
    { id: 'flicker', name: ['Flickering', 'تومض'], icon: 'flicker', priority: 'medium' },
    { id: 'noise', name: ['Buzzing', 'صوت طنين'], icon: 'sound', priority: 'medium' },
    { id: 'broken', name: ['Broken cover', 'غطاء مكسور'], icon: 'broken', priority: 'medium' },
    { id: 'loose', name: ['About to fall', 'على وشك السقوط'], icon: 'loose', priority: 'critical' },
    { id: 'wires', name: ['Exposed wires', 'أسلاك مكشوفة'], icon: 'cable', priority: 'critical' },
  ],
  fire_extinguisher: [
    { id: 'missing', name: ['Missing', 'مفقودة'], icon: 'missing', priority: 'critical' },
    { id: 'pressure', name: ['Low pressure', 'ضغط منخفض'], icon: 'gauge', priority: 'high' },
    { id: 'seal', name: ['Broken seal', 'ختم مكسور'], icon: 'lock', priority: 'high' },
    { id: 'blocked', name: ['Access blocked', 'الوصول مسدود'], icon: 'blocked', priority: 'high' },
    { id: 'expired', name: ['Out of date', 'منتهية الصلاحية'], icon: 'calendar', priority: 'high' },
  ],
  bunk_bed: [
    { id: 'frame', name: ['Broken frame', 'هيكل مكسور'], icon: 'broken', priority: 'high' },
    { id: 'ladder', name: ['Loose ladder', 'سلم غير ثابت'], icon: 'ladder', priority: 'high' },
    { id: 'shaky', name: ['Bed is shaky', 'السرير يهتز'], icon: 'loose', priority: 'high' },
    { id: 'dirty', name: ['Dirty mattress', 'مرتبة متسخة'], icon: 'dirty', priority: 'medium' },
    { id: 'missing', name: ['Missing bedding', 'فرش ناقص'], icon: 'missing', priority: 'medium' },
    { id: 'wet', name: ['Wet mattress', 'مرتبة مبللة'], icon: 'water', priority: 'medium' },
  ],
  toilet: [
    { id: 'clogged', name: ['Clogged', 'مسدود'], icon: 'blocked', priority: 'high' },
    { id: 'leak', name: ['Water leak', 'تسرب مياه'], icon: 'water', priority: 'high' },
    { id: 'no-water', name: ['No water', 'لا توجد مياه'], icon: 'tap', priority: 'high' },
    { id: 'dirty', name: ['Needs cleaning', 'يحتاج إلى تنظيف'], icon: 'dirty', priority: 'medium' },
    { id: 'lock', name: ['Door does not lock', 'الباب لا يُقفل'], icon: 'lock', priority: 'medium' },
    { id: 'light', name: ['No light', 'لا توجد إضاءة'], icon: 'bulb', priority: 'medium' },
  ],
  sofa_bed: [BROKEN, WET, DIRTY, NOT_THERE], bedding: [NOT_THERE, DIRTY, WET, TORN], carpet: [DIRTY, WET, TORN, LOOSE], shoe_shelf: [BROKEN, LOOSE, NOT_THERE],
  smoke_detector: [{ id: 'beeping', name: ['Beeping', 'يصدر صفيرًا'], icon: 'sound', priority: 'high' }, { ...OFF, priority: 'critical' }, { ...NOT_THERE, priority: 'critical' }, LOOSE],
  fan: [OFF, NOISE, BROKEN, DIRTY], screen: [OFF, BROKEN, NOISE, LOOSE], speaker: [OFF, NOISE, LOOSE], mosquito_trap: [OFF, DIRTY, NOT_THERE],
  small_bin: [{ id: 'full', name: ['Full', 'ممتلئة'], icon: 'gauge', priority: 'medium' }, SMELL, BROKEN, NOT_THERE], large_bin: [{ id: 'full', name: ['Full', 'ممتلئة'], icon: 'gauge', priority: 'medium' }, SMELL, BROKEN, NOT_THERE],
  door: [{ id: 'lock', name: ['Does not close', 'لا يُغلق'], icon: 'lock', priority: 'high' }, { id: 'blocked', name: ['Exit blocked', 'المخرج مسدود'], icon: 'blocked', priority: 'critical' }, BROKEN, LOOSE],
  tent_cover: [TORN, { id: 'leak', name: ['Water comes in', 'يتسرب الماء'], icon: 'water', priority: 'high' }, { ...LOOSE, priority: 'critical' }, DIRTY],
  shower: [LEAK, NO_WATER, CLOGGED, DIRTY], basin: [LEAK, NO_WATER, CLOGGED, DIRTY], fridge: [OFF, NOISE, LEAK, DIRTY],
  cooker: [{ id: 'gas', name: ['Smell of gas', 'رائحة غاز'], icon: 'smell', priority: 'critical' }, { id: 'flame', name: ['Fire or smoke', 'نار أو دخان'], icon: 'fire', priority: 'critical' }, OFF, BROKEN, DIRTY],
};

const SEVERITY = { critical: 'critical', high: 'high', medium: 'normal' };
/** Adds what is missing, for each thing only while its own list is still empty: what the GPM has made of a list stays. */
export async function loadReady(api, who, write, items = Object.keys(FIRST)) {
  const ask = async (method, path, body) => {
    const r = await call(api, method, `/api/v1/qms/ready-issues${path}`, { token: who.token, tenant: who.tenant, body });
    if (r.status >= 300) throw new Error(`${method} ${JSON.stringify(body ?? path)}: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const done = { added: 0, kept: 0 };
  for (const item of items) {
    if ((await ask('GET', `?item=${item}&limit=1`)).items.length) { done.kept++; continue; }
    // One after the other: they are shown in the order in which they were entered.
    for (const x of FIRST[item]) { done.added++; if (write) await ask('POST', '', { item, name: x.name[0], name_ar: x.name[1], icon: x.icon, severity: SEVERITY[x.priority] }); }
  }
  return done;
}

if (process.argv[1] === import.meta.filename) {
  const { HAJJ_API: api, HAJJ_USER: user, HAJJ_PASSWORD: password, HAJJ_TENANT: tenant = 'emaar' } = process.env, write = process.argv.includes('--write');
  if (!api || !user || !password) { console.error('Set HAJJ_API, HAJJ_USER and HAJJ_PASSWORD.'); process.exit(1); }
  const d = await loadReady(api, { tenant, token: await signIn(api, tenant, user, password) }, write);
  console.log(`${d.added} ready issues ${write ? 'added' : 'missing. Nothing was written; add -- --write'}; ${d.kept} lists were there already.`);
}
