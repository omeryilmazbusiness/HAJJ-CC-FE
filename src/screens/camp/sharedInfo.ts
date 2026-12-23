/** What the screen says about the nine kinds of shared tents, in the order of SHARED_TYPES. */
import type { Text } from './camps';

export interface SharedInfo {
  name: Text;
  color: string;
  icon: string;
  about: Text;
}
/** The first five stand on the main road and are open to everyone; the others belong to a camp. */
export const ROAD_TYPES = 5;

export const SHARED_INFO: readonly SharedInfo[] = [
  {
    name: ['Prayer tent', 'خيمة الصلاة'], color: '#34D399', icon: 'M4 21V11a8 8 0 0116 0v10M4 21h16M9 21v-5a3 3 0 016 0v5M12 3V1',
    about: ['Open to everyone passing by. Rows face the qibla, with a sermon seat and a screened area for women.', 'مفتوحة لكل المارّين. الصفوف باتجاه القبلة، مع منبر وقسم مستور للنساء.'],
  },
  {
    name: ['Medical and first aid', 'الصحة والإسعاف'], color: '#FB7185', icon: 'M12 5v14M5 12h14M4 3h16a1 1 0 011 1v16a1 1 0 01-1 1H4a1 1 0 01-1-1V4a1 1 0 011-1z',
    about: ['Ministry of Health and Red Crescent point for heat stroke, blood pressure and first aid. Air-conditioned, with misting at the door.', 'نقطة وزارة الصحة والهلال الأحمر لضربات الشمس وضغط الدم والإسعافات الأولية. مكيّفة، مع رذاذ ماء عند المدخل.'],
  },
  {
    name: ['Lost pilgrims', 'إرشاد التائهين'], color: '#38BDF8', icon: 'M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21zM12 7v4M12 13.2v.1',
    about: ['Staff scan the Nusuk or Hajj card, find the camp and guide the pilgrim back. Seats and wheelchairs for the elderly.', 'يمسح الموظفون بطاقة نسك أو بطاقة الحج، ويحددون المخيم ويرشدون الحاج إليه. مقاعد وكراسٍ متحركة لكبار السن.'],
  },
  {
    name: ['Religious guidance', 'الإرشاد والفتوى'], color: '#2DD4BF', icon: 'M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zM12 6v14',
    about: ['Scholars and translators answer questions at three desks, with headsets for other languages.', 'علماء ومترجمون يجيبون عن الأسئلة في ثلاثة مكاتب، مع سماعات للغات الأخرى.'],
  },
  {
    name: ['Cold water and food', 'السقيا والوجبات'], color: '#60A5FA', icon: 'M12 3c3.5 4.5 6 7.5 6 11a6 6 0 11-12 0c0-3.5 2.5-6.5 6-11z',
    about: ['Shade canopy with free cold water, juice, ice and food parcels, served along the road side.', 'مظلة توزّع الماء البارد والعصير والثلج والوجبات مجانًا على جانب الطريق.'],
  },
  {
    name: ['Dining and buffet', 'الطعام والضيافة'], color: '#F59E0B', icon: 'M7 3v7a2 2 0 004 0V3M9 12v9M17 3c-2 1-3 3-3 6v4h3m0-10v18',
    about: ['Open buffet, tea and coffee, water dispensers and snacks around the clock, for this camp only.', 'بوفيه مفتوح وشاي وقهوة وبرادات ماء ووجبات خفيفة على مدار الساعة، لهذا المخيم فقط.'],
  },
  {
    name: ['Majlis and prayer hall', 'المجلس والمصلى'], color: '#A78BFA', icon: 'M3 21h18M5 21v-9l7-7 7 7v9M9 21v-5h6v5M12 5V2',
    about: ['The camp gathers here for Dhuhr and Asr on the day of Arafat, for the waqfa dua and for talks.', 'يجتمع فيها المخيم لصلاة الظهر والعصر يوم عرفة، ولدعاء الوقوف والدروس.'],
  },
  {
    name: ['Waiting lounge', 'استراحة الانتظار'], color: '#F0ABFC', icon: 'M5 11V8a3 3 0 013-3h8a3 3 0 013 3v3M3 13a2 2 0 014 0v3h10v-3a2 2 0 014 0v6H3v-6zM6 19v2M18 19v2',
    about: ['Men and women wait on separate sides with their bags, watching the bus and train times.', 'ينتظر الرجال والنساء في قسمين منفصلين مع أمتعتهم، ويتابعون مواعيد الحافلات والقطار.'],
  },
  {
    name: ['Camp office', 'إدارة المخيم'], color: '#94A3B8', icon: 'M4 20h16M6 20V9h12v11M9 9V6a3 3 0 016 0v3M9 13h6M9 16h6',
    about: ['Group leaders, translators and a doctor. Complaints and requests are taken at the front desk.', 'قادة المجموعات والمترجمون وطبيب. تُستقبل الشكاوى والطلبات في مكتب الاستقبال.'],
  },
];

/** Names of the parts listed in SHARED_TYPES. */
export const SHARED_PARTS: Record<string, Text> = {
  mihrab: ['Mihrab and qibla sign', 'المحراب ولوحة القبلة'], minbar: ['Minbar', 'المنبر'], saf: ['Prayer rows', 'صفوف الصلاة'], sound: ['Sound system', 'النظام الصوتي'],
  cooling: ['Cooling units', 'وحدات التبريد'], quran: ['Quran shelves', 'رفوف المصاحف'], women: ['Women’s side', 'قسم النساء'], shoes: ['Shoe racks', 'رفوف الأحذية'],
  triage: ['Triage desk', 'مكتب الفرز'], beds: ['Observation beds', 'أسرّة الملاحظة'], iv: ['IV stands', 'حوامل المحاليل'], monitor: ['Vital sign monitors', 'أجهزة العلامات الحيوية'],
  oxygen: ['Oxygen cylinders', 'أسطوانات الأكسجين'], medicine: ['Medicine store', 'خزانة الأدوية'], wheelchairs: ['Wheelchairs', 'كراسٍ متحركة'],
  desk: ['Help desk', 'مكتب المساعدة'], scan: ['Card scanners', 'قارئات البطاقات'], bigmap: ['Camp map', 'خريطة المخيمات'], screen: ['Information screen', 'شاشة المعلومات'],
  waiting: ['Waiting seats', 'مقاعد الانتظار'], water: ['Water dispensers', 'برادات الماء'],
  scholar: ['Scholars’ desks', 'مكاتب العلماء'], translator: ['Translator', 'المترجم'], books: ['Books', 'الكتب'], headsets: ['Translation headsets', 'سماعات الترجمة'], leaflets: ['Leaflets', 'المطويات'], seating: ['Floor seating', 'جلسات أرضية'],
  cold: ['Cold water counter', 'منصة الماء البارد'], ice: ['Ice chests', 'صناديق الثلج'], juice: ['Juice counter', 'منصة العصير'], parcels: ['Food parcels', 'الوجبات المغلّفة'], pallets: ['Water stock', 'مخزون المياه'], mist: ['Mist line', 'خط الرذاذ'], queue: ['Queue rails', 'حواجز الطابور'], truck: ['Supply truck', 'شاحنة التموين'],
  buffet: ['Open buffet', 'البوفيه المفتوح'], tea: ['Tea and coffee', 'الشاي والقهوة'], snacks: ['24-hour snacks', 'وجبات خفيفة ٢٤ ساعة'], fridge: ['Cold drinks', 'المشروبات الباردة'], tables: ['Tables, 140 seats', 'طاولات، ١٤٠ مقعدًا'], wash: ['Hand wash', 'مغاسل اليدين'],
  stage: ['Stage', 'المنصة'], lectern: ['Lectern', 'منبر الخطابة'], screens: ['Screens', 'الشاشات'], cushions: ['Cushion seating', 'جلسات المجلس'],
  men: ['Men’s side', 'قسم الرجال'], partition: ['Partition', 'الفاصل'], departures: ['Bus and train times', 'مواعيد الحافلات والقطار'], bags: ['Luggage area', 'منطقة الأمتعة'], charging: ['Phone charging', 'شحن الهواتف'],
  reception: ['Reception desk', 'مكتب الاستقبال'], leaders: ['Group leaders', 'قادة المجموعات'], meeting: ['Meeting table', 'طاولة الاجتماعات'], doctor: ['Doctor’s corner', 'ركن الطبيب'], planning: ['Camp plan', 'مخطط المخيم'], files: ['Files', 'الملفات'],
};
