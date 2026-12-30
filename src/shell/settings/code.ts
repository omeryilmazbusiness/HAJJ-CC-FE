/**
 * The code under a QR sticker, as the backend writes it (internal/media/domain/qr.go): places from large to small, joined by
 * "-", then "/" and the equipment, such as ARF-IRQ-C2156-T012/AC-01. The camps and tents are those of the maps.
 */
import { alpha3 } from '../../api/countries';
import type { IconName } from '../icons';
import { CAMPS, COUNTRIES, KIND_ONE, SECTOR_NAMES, TENTS, type Text } from '../../screens/site/data';

export type Level = 'sector' | 'region' | 'camp' | 'tent' | 'item';
export interface Part { level: Level; text: string; /** What it stands for; without a name it is wrong. */ name?: Text; note: Text }
export interface Reading { parts: Part[]; /** The first thing that is wrong. */ wrong?: Text }

export const LEVELS: Record<Level, { name: Text; c: string }> = {
  sector: { name: ['Sector', 'القطاع'], c: '#FBBF24' }, region: { name: ['Region', 'المنطقة'], c: '#A5B4FC' }, camp: { name: ['Camp', 'المخيم'], c: '#38BDF8' },
  tent: { name: ['Tent', 'الخيمة'], c: '#34D399' }, item: { name: ['Equipment', 'المعدة'], c: '#F9A8D4' },
};
const ORDER: Level[] = ['sector', 'region', 'camp', 'tent'];
export const SECTOR_CODES = ['ARF', 'MNA'];
/** In the order of COUNTRIES. */
export const REGION_CODES = ['IRQ', 'MYS', 'SYR', 'RUS', 'EGY', 'KGZ', 'KAZ', 'XKX'];
export const ITEM_CODES: { k: string; name: Text; icon: IconName }[] = [
  { k: 'AC', name: ['Air conditioner', 'مكيف هواء'], icon: 'cooling' }, { k: 'EP', name: ['Electrical panel', 'لوحة كهرباء'], icon: 'electric' },
  { k: 'SK', name: ['Power socket', 'مقبس كهرباء'], icon: 'electric' }, { k: 'LED', name: ['Ceiling light', 'إضاءة السقف'], icon: 'spark' },
  { k: 'FE', name: ['Fire extinguisher', 'طفاية حريق'], icon: 'imtithal' }, { k: 'WP', name: ['Water dispenser', 'برادة مياه'], icon: 'water' },
  { k: 'WC', name: ['Toilet cabin', 'مرحاض'], icon: 'water' }, { k: 'BED', name: ['Bunk bed', 'سرير بطابقين'], icon: 'bedding' },
  { k: 'SD', name: ['Smoke detector', 'كاشف دخان'], icon: 'bell' }, { k: 'SCR', name: ['Screen', 'شاشة'], icon: 'screen' },
  { k: 'SPK', name: ['Speaker', 'مكبر صوت'], icon: 'sound' }, { k: 'FAN', name: ['Fan', 'مروحة'], icon: 'cooling' },
  { k: 'MT', name: ['Mosquito trap', 'مصيدة بعوض'], icon: 'open' }, { k: 'FR', name: ['Fridge', 'ثلاجة'], icon: 'company' },
  { k: 'CK', name: ['Cooker', 'موقد'], icon: 'fire' }, { k: 'SHW', name: ['Shower', 'دش'], icon: 'water' }, { k: 'BS', name: ['Basin', 'مغسلة'], icon: 'tap' },
];
/** Words that the sticker shows after the code. */
export const SPOTS: { k: string; name: Text }[] = [
  { k: 'Entry', name: ['At the entrance of the tent', 'عند مدخل الخيمة'] }, { k: 'Sofa', name: ['On the sofa beds of a pilgrim tent', 'على أسرّة خيمة الحجاج'] },
  { k: 'Camp', name: ['At the camp gate or office', 'عند بوابة المخيم أو مكتبه'] }, { k: 'Region', name: ['Sign for a whole region', 'لوحة لمنطقة كاملة'] }, { k: 'Sector', name: ['Sign for a whole sector', 'لوحة لقطاع كامل'] },
];
const digits = (s: string) => s.replace(/\D/g, '');
export const campCode = (camp: number) => `C${digits(CAMPS[camp].code).padStart(2, '0')}`;

/** Codes for the examples: the same place, one level deeper each time. */
export const EXAMPLES: { level: Level; code: string }[] = [
  { level: 'sector', code: 'ARF' }, { level: 'region', code: 'ARF-IRQ' }, { level: 'camp', code: 'ARF-IRQ-C2156' }, { level: 'tent', code: 'ARF-IRQ-C2156-T012' }, { level: 'item', code: 'ARF-IRQ-C2156-T012/AC-01' },
];

/** What was typed or copied from a sticker, without the words after the code. */
export const tidy = (s: string) => s.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).split('·')[0].replace(/[–—]/g, '-').replace(/\s/g, '').toUpperCase().slice(0, 60);

export function readCode(typed: string): Reading {
  if (/^https?:|\/Q\//i.test(typed.trim())) return { parts: [], wrong: ['This is the link inside the QR. Type the code printed under it.', 'هذا هو الرابط داخل رمز QR. اكتب الرمز المطبوع أسفله.'] };
  const code = tidy(typed), parts: Part[] = [];
  if (!code) return { parts };
  const cut = code.indexOf('/'), places = (cut < 0 ? code : code.slice(0, cut)).split('-'), item = cut < 0 ? undefined : code.slice(cut + 1);
  let sector = -1, land = -1, camp = -1, wrong: Text | undefined;
  const add = (level: Level, text: string, name: Text | undefined, note: Text, why: Text) => { parts.push({ level, text, name, note }); if (!name) wrong ??= why; return !!name; };
  for (const [i, text] of places.entries()) {
    const level = ORDER[i];
    if (!level) { wrong ??= ['Put "/" before the equipment.', 'ضع «/» قبل المعدة.']; break; }
    // A "-" at the end: the next part is still to come.
    if (!text) { wrong ??= [`The ${LEVELS[level].name[0].toLowerCase()} is missing.`, `ينقص الرمز: ${LEVELS[level].name[1]}.`]; break; }
    let good = false;
    if (level === 'sector') {
      sector = SECTOR_CODES.indexOf(text);
      good = add(level, text, SECTOR_NAMES[sector], ['Three letters', 'ثلاثة أحرف'], [`There is no sector ${text}.`, `لا يوجد قطاع بالرمز ${text}.`]);
    } else if (level === 'region') {
      // After those of the catalogue come the countries that were added by hand.
      land = REGION_CODES.indexOf(text); if (land < 0) land = COUNTRIES.findIndex((c) => alpha3(c.code) === text);
      good = add(level, text, COUNTRIES[land]?.name, ['Three letters of the country', 'ثلاثة أحرف للدولة'], [`There is no region ${text}.`, `لا توجد منطقة بالرمز ${text}.`]);
    } else if (level === 'camp') {
      camp = /^C\d+$/.test(text) ? (COUNTRIES[land].camps.find((c) => +campCode(c).slice(1) === +text.slice(1)) ?? -1) : -1;
      const no = CAMPS[camp]?.code;
      good = add(level, text, no ? [`Camp ${no}`, `مخيم ${no}`] : undefined, ['C and the camp number without its slash', 'الحرف C ثم رقم المخيم بلا شرطة مائلة'], /^C\d+$/.test(text) ? [`${COUNTRIES[land].name[0]} has no camp ${text}.`, `لا يوجد مخيم ${text} في ${COUNTRIES[land].name[1]}.`] : ['A camp is C and a number, such as C2156.', 'رمز المخيم هو C ثم رقم، مثل C2156.']);
    } else {
      const form = /^T\d{3,4}$/.test(text), tent = form ? TENTS.find((t) => t.sector === sector && t.camp === camp && t.number === +text.slice(1)) : undefined;
      good = add(level, text, tent ? [`Tent ${text.slice(1)}`, `خيمة ${text.slice(1)}`] : undefined, tent ? [`${KIND_ONE[tent.kind][0]}, T and three digits`, `${KIND_ONE[tent.kind][1]}، الحرف T ثم ثلاثة أرقام`] : ['T and three digits', 'الحرف T ثم ثلاثة أرقام'], form ? [`This camp has no tent ${text}.`, `لا توجد خيمة ${text} في هذا المخيم.`] : ['A tent is T and three digits, such as T012.', 'رمز الخيمة هو T ثم ثلاثة أرقام، مثل T012.']);
    }
    // What stands in a wrong place cannot be looked up.
    if (!good) break;
  }
  if (item !== undefined && !wrong) {
    const m = /^([A-Z][A-Z0-9]{0,7})-(\d{1,3})$/.exec(item), kind = m && ITEM_CODES.find((x) => x.k === m[1]);
    if (parts.length < 4) wrong = ['Equipment needs a tent before the "/".', 'المعدة تحتاج إلى رمز خيمة قبل «/».'];
    else if (!item) wrong = ['The equipment is missing.', 'ينقص رمز المعدة.'];
    else add('item', item, kind ? [`${kind.name[0]} ${+m[2]}`, `${kind.name[1]} ${+m[2]}`] : undefined, ['Kind of equipment and its number in the tent', 'نوع المعدة ورقمها في الخيمة'], m ? [`${m[1]} is not in the list of equipment.`, `${m[1]} غير موجود في قائمة المعدات.`] : ['Equipment is letters and a number, such as AC-01.', 'رمز المعدة حروف ثم رقم، مثل AC-01.']);
  }
  return { parts, wrong };
}
