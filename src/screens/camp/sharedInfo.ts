/** What the screen says about the kinds of shared tents and areas, in the order of SHARED_TYPES (areas.ts). */
import type { Text } from './camps';

/** How an area is built, which decides how much it may move on the ground: 1 fixed core, 2 light shade, 3 operations, 4 life safety. */
export type Layer = 1 | 2 | 3 | 4;
/** Red is kept for QMS issues, so no layer uses it. */
export const LAYERS: readonly { name: Text; code: string; color: string; rule: Text }[] = [
  { name: ['Fixed core', 'منشآت ثابتة'], code: 'FIXED_MEP_CORE', color: '#60A5FA', rule: ['Never moves. Any overflow is structural.', 'لا تتحرك. أي تجاوز يُعد إنشائيًا.'] },
  { name: ['Light structures', 'منشآت خفيفة'], code: 'SEMI_PERMANENT_SHADE', color: '#2DD4BF', rule: ['May flex with wind and heat. Wide tolerance.', 'قد تتحرك مع الريح والحرارة. تسامح واسع.'] },
  { name: ['Operations', 'تشغيل'], code: 'OPERATIONAL_BUFFER', color: '#FBBF24', rule: ['Seasonal. Overflow is an operational deviation.', 'موسمية. التجاوز انحراف تشغيلي.'] },
  { name: ['Life safety', 'سلامة الأرواح'], code: 'LIFE_SAFETY_CLEARANCE', color: '#A78BFA', rule: ['Must stay empty. Every object is a critical alarm.', 'يجب أن تبقى خالية. كل عائق إنذار حرج.'] },
];

export interface SharedInfo {
  name: Text;
  icon: string;
  about: Text;
  layer: Layer;
  structure: Text;
  systems: Text;
  /** What usually spills over the line here. */
  risk: Text;
}
/** The headings of the list. Each kind is in exactly one group. */
export const GROUPS: readonly { name: Text; kinds: readonly number[] }[] = [
  { name: ['Hygiene and water', 'النظافة والمياه'], kinds: [9, 10, 11, 12, 13] },
  { name: ['Food and supply', 'الطعام والإمداد'], kinds: [5, 14, 16, 15] },
  { name: ['Prayer and rest', 'الصلاة والراحة'], kinds: [6, 7, 17, 18] },
  { name: ['Management, safety, utilities', 'الإدارة والسلامة والمرافق'], kinds: [8, 19, 20, 21, 22, 23, 24, 25] },
  { name: ['Public, outside the camps', 'عامة خارج المخيمات'], kinds: [26, 27, 1, 2, 3, 0, 28, 4, 29] },
];
export const groupOf = (kind: number) => GROUPS.findIndex((g) => g.kinds.includes(kind));
export const colorOf = (kind: number) => LAYERS[SHARED_INFO[kind].layer - 1].color;

export const SHARED_INFO: readonly SharedInfo[] = [
  {
    name: ['Prayer tent', 'خيمة الصلاة'], layer: 2, icon: 'M4 21V11a8 8 0 0116 0v10M4 21h16M9 21v-5a3 3 0 016 0v5M12 3V1',
    about: ['Open to everyone passing by. Rows face the qibla, with a sermon seat and a screened area for women.', 'مفتوحة لكل المارّين. الصفوف باتجاه القبلة، مع منبر وقسم مستور للنساء.'],
    structure: ['Tensioned membrane on steel poles', 'غشاء مشدود على أعمدة فولاذية'], systems: ['Cooling towers, sound, mist fans', 'أبراج تبريد وصوت ومراوح رذاذ'], risk: ['Rows spill onto the road at prayer time', 'امتداد الصفوف إلى الطريق وقت الصلاة'],
  },
  {
    name: ['Medical and first aid', 'الصحة والإسعاف'], layer: 2, icon: 'M12 5v14M5 12h14M4 3h16a1 1 0 011 1v16a1 1 0 01-1 1H4a1 1 0 01-1-1V4a1 1 0 011-1z',
    about: ['Ministry of Health and Red Crescent point for heat stroke, blood pressure and first aid. Air-conditioned, with misting at the door.', 'نقطة وزارة الصحة والهلال الأحمر لضربات الشمس وضغط الدم والإسعافات الأولية. مكيّفة، مع رذاذ ماء عند المدخل.'],
    structure: ['Vaulted frame tent, solid walls', 'خيمة مقوّسة بجدران مغلقة'], systems: ['Split units, UPS, oxygen', 'وحدات تكييف وطاقة احتياطية وأكسجين'], risk: ['Ambulance pocket blocked', 'انسداد موقف الإسعاف'],
  },
  {
    name: ['Lost pilgrims', 'إرشاد التائهين'], layer: 2, icon: 'M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21zM12 7v4M12 13.2v.1',
    about: ['Staff scan the Nusuk or Hajj card, find the camp and guide the pilgrim back. Seats and wheelchairs for the elderly.', 'يمسح الموظفون بطاقة نسك أو بطاقة الحج، ويحددون المخيم ويرشدون الحاج إليه. مقاعد وكراسٍ متحركة لكبار السن.'],
    structure: ['Two-peak membrane tent', 'خيمة غشائية بقمتين'], systems: ['Data line, screens, split units', 'خط بيانات وشاشات وتكييف'], risk: ['Crowding in front of the desk', 'ازدحام أمام المكتب'],
  },
  {
    name: ['Religious guidance', 'الإرشاد والفتوى'], layer: 2, icon: 'M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zM12 6v14',
    about: ['Scholars and translators answer questions at three desks, with headsets for other languages.', 'علماء ومترجمون يجيبون عن الأسئلة في ثلاثة مكاتب، مع سماعات للغات الأخرى.'],
    structure: ['Single-peak membrane tent', 'خيمة غشائية بقمة واحدة'], systems: ['Split units, translation headsets', 'تكييف وسماعات ترجمة'], risk: ['Low', 'منخفض'],
  },
  {
    name: ['Cold water and food', 'السقيا والوجبات'], layer: 3, icon: 'M12 3c3.5 4.5 6 7.5 6 11a6 6 0 11-12 0c0-3.5 2.5-6.5 6-11z',
    about: ['Shade canopy with free cold water, juice, ice and food parcels, served along the road side.', 'مظلة توزّع الماء البارد والعصير والثلج والوجبات مجانًا على جانب الطريق.'],
    structure: ['Open sail canopy', 'مظلة مفتوحة'], systems: ['Mist line, cold chain', 'خط رذاذ وسلسلة تبريد'], risk: ['Queue and pallets on the road', 'الطابور والطبليات على الطريق'],
  },
  {
    name: ['Dining and buffet', 'الطعام والضيافة'], layer: 2, icon: 'M7 3v7a2 2 0 004 0V3M9 12v9M17 3c-2 1-3 3-3 6v4h3m0-10v18',
    about: ['Open buffet, tea and coffee, water dispensers and snacks around the clock, for this camp only.', 'بوفيه مفتوح وشاي وقهوة وبرادات ماء ووجبات خفيفة على مدار الساعة، لهذا المخيم فقط.'],
    structure: ['Steel frame serving tent', 'خيمة تقديم بهيكل فولاذي'], systems: ['Heavy sockets, hand wash, cooling', 'مقابس قوية ومغاسل وتبريد'], risk: ['Chairs and crates in the lane', 'كراسٍ وصناديق في الممر'],
  },
  {
    name: ['Majlis and prayer hall', 'المجلس والمصلى'], layer: 2, icon: 'M3 21h18M5 21v-9l7-7 7 7v9M9 21v-5h6v5M12 5V2',
    about: ['The camp gathers here for Dhuhr and Asr on the day of Arafat, for the waqfa dua and for talks.', 'يجتمع فيها المخيم لصلاة الظهر والعصر يوم عرفة، ولدعاء الوقوف والدروس.'],
    structure: ['Six-peak membrane hall', 'قاعة غشائية بست قمم'], systems: ['Cooling, sound, screens', 'تبريد وصوت وشاشات'], risk: ['Side curtains and awnings added', 'ستائر ومظلات مضافة'],
  },
  {
    name: ['Waiting lounge', 'استراحة الانتظار'], layer: 2, icon: 'M5 11V8a3 3 0 013-3h8a3 3 0 013 3v3M3 13a2 2 0 014 0v3h10v-3a2 2 0 014 0v6H3v-6zM6 19v2M18 19v2',
    about: ['Men and women wait on separate sides with their bags, watching the bus and train times.', 'ينتظر الرجال والنساء في قسمين منفصلين مع أمتعتهم، ويتابعون مواعيد الحافلات والقطار.'],
    structure: ['Frame tent with side curtains', 'خيمة إطارية بستائر جانبية'], systems: ['Cooling, charging, departures screen', 'تبريد وشحن وشاشة مغادرة'], risk: ['Bags stacked outside', 'تكدس الأمتعة في الخارج'],
  },
  {
    name: ['Camp office', 'إدارة المخيم'], layer: 2, icon: 'M4 20h16M6 20V9h12v11M9 9V6a3 3 0 016 0v3M9 13h6M9 16h6',
    about: ['Group leaders, translators and a doctor. Complaints and requests are taken at the front desk.', 'قادة المجموعات والمترجمون وطبيب. تُستقبل الشكاوى والطلبات في مكتب الاستقبال.'],
    structure: ['Reinforced tent with partitions', 'خيمة معززة بقواطع'], systems: ['UPS, split units, radio', 'طاقة احتياطية وتكييف ولاسلكي'], risk: ['Low', 'منخفض'],
  },
  {
    name: ['Restrooms', 'دورات المياه'], layer: 1, icon: 'M8 3a1.8 1.8 0 110 3.6A1.8 1.8 0 018 3zM16 3a1.8 1.8 0 110 3.6A1.8 1.8 0 0116 3zM5.5 21v-6H4.5l1.5-6h4l1.5 6h-1v6zM14 21V9h4v12zM12 3v18',
    about: ['Men and women have separate halves and entrances, back to back on one service shaft, against the service road.', 'للرجال والنساء قسمان ومدخلان منفصلان، على عمود خدمات واحد بمحاذاة طريق الخدمة.'],
    structure: ['Prefabricated block, steel canopy in front', 'وحدة مسبقة الصنع مع مظلة فولاذية'], systems: ['High-flow water, floor drains, exhaust fans', 'مياه عالية التدفق ومصارف ومراوح شفط'], risk: ['Queue at the doors and on the ramp', 'طابور عند الأبواب وعلى المنحدر'],
  },
  {
    name: ['Showers', 'الاستحمام'], layer: 1, icon: 'M5 21V7a4 4 0 018 0M9 8h8M10 12v1M13 12v1M16 12v1M10 16v1M13 16v1M16 16v1M10 20v1M13 20v1M16 20v1',
    about: ['Next to the restrooms, with changing benches. Men and women are separated by a full wall.', 'بجوار دورات المياه، مع مقاعد لتغيير الملابس. يفصل جدار كامل بين الرجال والنساء.'],
    structure: ['Prefabricated block with moulded cabins', 'وحدة مسبقة الصنع بكبائن مصبوبة'], systems: ['Hot and cold water, drains, exhaust fans', 'مياه ساخنة وباردة ومصارف ومراوح شفط'], risk: ['Water runs onto the ramp', 'تسرب المياه إلى المنحدر'],
  },
  {
    name: ['Wudu area', 'أماكن الوضوء'], layer: 2, icon: 'M4 6h9a3 3 0 013 3v2M4 3v6M9 6V3M16 14c1.5 2 2 2.7 2 3.7a2 2 0 11-4 0c0-1 .5-1.7 2-3.7zM4 21h7',
    about: ['Seats and taps in rows under shade, with a drain in front of every seat and a screen between men and women.', 'مقاعد وصنابير في صفوف مظللة، مع مصرف أمام كل مقعد وحاجز بين الرجال والنساء.'],
    structure: ['Open canopy over tiled benches', 'مظلة مفتوحة فوق مقاعد مبلطة'], systems: ['Tap manifold, stepped pressure, channel drain', 'مجمّع صنابير وضغط متدرج ومصرف طولي'], risk: ['Wet floor and shoe racks spreading out', 'أرضية مبللة وامتداد رفوف الأحذية'],
  },
  {
    name: ['Laundry', 'غسيل الملابس'], layer: 1, icon: 'M5 3h14v18H5zM5 8h14M12 11a3.5 3.5 0 110 7 3.5 3.5 0 010-7zM8 5.5h.1M11 5.5h.1',
    about: ['Machines, hand-wash sinks and drying lines for camps that stay three or four nights.', 'غسالات وأحواض غسيل يدوي وحبال تجفيف للمخيمات التي تقيم ثلاث أو أربع ليال.'],
    structure: ['Small prefabricated block', 'وحدة صغيرة مسبقة الصنع'], systems: ['Water, floor drain, heavy sockets', 'مياه ومصرف ومقابس قوية'], risk: ['Drying lines outside the block', 'حبال تجفيف خارج الوحدة'],
  },
  {
    name: ['Waste point', 'تجميع النفايات'], layer: 3, icon: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
    about: ['Bins, recycling and a compactor beside the service road, screened from the tents.', 'حاويات وإعادة تدوير ومكبس بجانب طريق الخدمة، محجوبة عن الخيام.'],
    structure: ['Fenced concrete yard', 'ساحة خرسانية مسيّجة'], systems: ['Compactor power, wash-down tap', 'طاقة للمكبس وصنبور غسيل'], risk: ['Bins rolled into the evacuation lane', 'حاويات في ممر الإخلاء'],
  },
  {
    name: ['Kitchen', 'المطبخ'], layer: 3, icon: 'M4 11h16v3a6 6 0 01-6 6h-4a6 6 0 01-6-6zM8 8V5M12 8V4M16 8V5M2 11h20',
    about: ['Final heating and packing of catered meals, with a handout counter on the service road.', 'التسخين النهائي وتعبئة الوجبات، مع منصة تسليم على طريق الخدمة.'],
    structure: ['Insulated prefabricated module', 'وحدة معزولة مسبقة الصنع'], systems: ['Heavy power, hood exhaust, grease trap', 'طاقة عالية وشفاط ومصيدة شحوم'], risk: ['Crates and gas cylinders outside', 'صناديق وأسطوانات غاز في الخارج'],
  },
  {
    name: ['Dry and cold stores', 'المستودعات الجافة والمبردة'], layer: 3, icon: 'M3 8l9-5 9 5v12H3zM7 20v-8h10v8M7 16h10',
    about: ['A cold container, a dry container and pallets of water and disposables, reached by truck.', 'حاوية مبردة وحاوية جافة وطبليات مياه ومستهلكات، تصلها الشاحنات.'],
    structure: ['Two containers on concrete', 'حاويتان على أرضية خرسانية'], systems: ['Reefer supply on the generator line', 'تغذية التبريد من خط المولد'], risk: ['Pallets stacked past the yard line', 'طبليات تتجاوز حد الساحة'],
  },
  {
    name: ['Water and ice station', 'محطة الماء والثلج'], layer: 3, icon: 'M6 3h12l-1.5 18h-9zM7 9h10M10 13l2 2 2-2',
    about: ['Cold water, ice, ayran and juice day and night, at the head of the camp’s middle lane.', 'ماء بارد وثلج ولبن وعصير ليلًا ونهارًا، عند بداية الممر الأوسط للمخيم.'],
    structure: ['Light canopy kiosk', 'كشك بمظلة خفيفة'], systems: ['Water line, ice maker, drain', 'خط مياه وصانعة ثلج ومصرف'], risk: ['Bottle crates in the lane', 'صناديق المياه في الممر'],
  },
  {
    name: ['Women’s area', 'قسم النساء'], layer: 2, icon: 'M12 3a4 4 0 014 4c0 3 2 4 2 8H6c0-4 2-5 2-8a4 4 0 014-4zM9 15v6M15 15v6',
    about: ['Prayer, rest and changing for women only, with a screened entrance.', 'صلاة وراحة وتبديل ملابس للنساء فقط، بمدخل محجوب.'],
    structure: ['Two-peak membrane tent, closed walls', 'خيمة غشائية بقمتين وجدران مغلقة'], systems: ['Split units, warm light', 'تكييف وإضاءة دافئة'], risk: ['Shoes at the entrance', 'الأحذية عند المدخل'],
  },
  {
    name: ['Luggage store', 'أمانات الأمتعة'], layer: 3, icon: 'M5 8h14v12H5zM9 8V4h6v4M9 12v4M15 12v4',
    about: ['Bags are tagged and kept here on the days the camp moves between Mina and Arafat.', 'تُرقّم الحقائب وتُحفظ هنا في أيام الانتقال بين منى وعرفات.'],
    structure: ['Frame tent, closed walls', 'خيمة إطارية بجدران مغلقة'], systems: ['Cooling, camera', 'تبريد وكاميرا'], risk: ['Bags piled up at the door', 'تكدس الحقائب عند الباب'],
  },
  {
    name: ['Access gate', 'بوابة الدخول'], layer: 3, icon: 'M4 21V5h16v16M4 9h16M9 21V12M15 21V12M9 15h6',
    about: ['Turnstiles read the Nusuk card or wristband. A wide lane serves wheelchairs, with a guard in the booth.', 'تقرأ البوابات بطاقة نسك أو السوار. ممر واسع للكراسي المتحركة وحارس في الكشك.'],
    structure: ['Gate arch, prefabricated booth', 'قوس بوابة وكشك مسبق الصنع'], systems: ['Turnstile and data line, UPS', 'خط بوابات وبيانات وطاقة احتياطية'], risk: ['People waiting in front of the turnstiles', 'انتظار الناس أمام البوابات'],
  },
  {
    name: ['Camp clinic', 'عيادة المخيم'], layer: 2, icon: 'M4 9l8-6 8 6v12H4zM12 10v7M8.5 13.5h7',
    about: ['The camp doctor, basic medicine and blood pressure and sugar checks, with two beds.', 'طبيب المخيم وأدوية أساسية وقياس الضغط والسكر، مع سريرين.'],
    structure: ['Prefabricated cabin', 'كبينة مسبقة الصنع'], systems: ['UPS, split units, oxygen', 'طاقة احتياطية وتكييف وأكسجين'], risk: ['Waiting line across the front lane', 'طابور يعبر الممر الأمامي'],
  },
  {
    name: ['Help desk, lost and found', 'الاستعلامات والمفقودات'], layer: 2, icon: 'M12 3a9 9 0 110 18 9 9 0 010-18zM9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.3M12 16.8v.1',
    about: ['Directions, emergency calls and lost items for this camp.', 'إرشاد واتصالات طوارئ ومفقودات هذا المخيم.'],
    structure: ['Single-peak membrane tent', 'خيمة غشائية بقمة واحدة'], systems: ['Phone and data line, split units', 'خط هاتف وبيانات وتكييف'], risk: ['Low', 'منخفض'],
  },
  {
    name: ['Power yard', 'ساحة الكهرباء'], layer: 1, icon: 'M13 2L5 13h6l-1 9 8-12h-6z',
    about: ['Two generators, the transformer and the distribution boards of the region, behind a fence.', 'مولدان ومحوّل ولوحات توزيع المنطقة، خلف سياج.'],
    structure: ['Fenced concrete yard', 'ساحة خرسانية مسيّجة'], systems: ['Two generators, transformer, earthing', 'مولدان ومحوّل وتأريض'], risk: ['Anything inside the fence is a violation', 'أي شيء داخل السياج مخالفة'],
  },
  {
    name: ['Water tanks and pumps', 'خزانات المياه والمضخات'], layer: 1, icon: 'M5 6c0-1.7 3-3 7-3s7 1.3 7 3v12c0 1.7-3 3-7 3s-7-1.3-7-3zM5 6c0 1.7 3 3 7 3s7-1.3 7-3M5 13c2 1.3 4 1.3 7 0s5-1.3 7 0',
    about: ['Clean water for supply cuts, with booster pumps and dosing.', 'مياه نظيفة عند الانقطاع، مع مضخات تعزيز وجرعات تعقيم.'],
    structure: ['Two steel tanks on concrete rings', 'خزانان فولاذيان على قواعد خرسانية'], systems: ['Booster set, level gauge, chlorine dosing', 'مضخات تعزيز ومقياس منسوب وتعقيم'], risk: ['Tanker parked across the service road', 'صهريج متوقف على طريق الخدمة'],
  },
  {
    name: ['Fire and evacuation lanes', 'ممرات الحريق والإخلاء'], layer: 4, icon: 'M12 3c1 3 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 .5 1.5 1 2 2 2 0-3-.5-5 1-8z',
    about: ['Six metres kept clear between camps and on both sides of the tents, wide enough for a fire engine or ambulance.', 'ستة أمتار خالية بين المخيمات وعلى جانبي الخيام، تكفي لسيارة إطفاء أو إسعاف.'],
    structure: ['Painted asphalt, no structure allowed', 'أسفلت مخطط، لا يُسمح بأي منشأة'], systems: ['Hydrant, hose cabinet, exit signs', 'صنبور إطفاء وخزانة خراطيم ولوحات مخارج'], risk: ['Zero tolerance: every object is an alarm', 'لا تسامح: كل عائق يطلق إنذارًا'],
  },
  {
    name: ['Bus bay', 'موقف الحافلات'], layer: 3, icon: 'M5 4h14v13H5zM5 11h14M8 17v3M16 17v3M8 14h.1M16 14h.1',
    about: ['Buses pull in outside the gates. Shaded benches, departure times and a wheelchair ramp.', 'تتوقف الحافلات خارج البوابات. مقاعد مظللة ومواعيد المغادرة ومنحدر للكراسي.'],
    structure: ['Paved platform, light shelter', 'رصيف مرصوف ومظلة خفيفة'], systems: ['Screen, lighting, mist line', 'شاشة وإضاءة وخط رذاذ'], risk: ['Buses waiting outside the bay', 'حافلات تنتظر خارج الموقف'],
  },
  {
    name: ['Public restrooms and wudu', 'دورات مياه ووضوء عامة'], layer: 1, icon: 'M4 21V6l8-3 8 3v15M4 21h16M12 7v14M8 11v3M16 11v3',
    about: ['Large blocks on the walking routes, open to every pilgrim, with a wudu line outside.', 'وحدات كبيرة على مسارات المشاة، مفتوحة لكل الحجاج، مع خط وضوء خارجي.'],
    structure: ['Reinforced concrete block', 'وحدة من الخرسانة المسلحة'], systems: ['High-flow water, shaft, exhaust fans', 'مياه عالية التدفق وعمود خدمات وشفط'], risk: ['Queue on the walking route', 'طابور على مسار المشاة'],
  },
  {
    name: ['Field hospital', 'المستشفى الميداني'], layer: 2, icon: 'M3 21V8h18v13zM8 8V3h8v5M12 11v6M9 14h6M12 4v3M10.5 5.5h3',
    about: ['Ministry of Health: emergency, intensive care and a heat stroke ward, with ambulances and its own power.', 'وزارة الصحة: طوارئ وعناية مركزة وقسم ضربات الشمس، مع سيارات إسعاف وطاقة مستقلة.'],
    structure: ['Two-peak clinical tent, window walls', 'خيمة طبية بقمتين وجدران بنوافذ'], systems: ['Own generator, oxygen, cooling', 'مولد مستقل وأكسجين وتبريد'], risk: ['Ambulance route blocked', 'انسداد مسار الإسعاف'],
  },
  {
    name: ['Shaded mist walkway', 'ممر مظلل بالرذاذ'], layer: 2, icon: 'M3 9c3-4 6-4 9 0 3-4 6-4 9 0M4 9v12M20 9v12M12 9v3M9 15v1M15 15v1M12 18v1',
    about: ['Shade and mist along the cross street, with benches and water at both ends.', 'ظل ورذاذ على امتداد الشارع العرضي، مع مقاعد وماء عند الطرفين.'],
    structure: ['Tensioned membrane on light frames', 'غشاء مشدود على إطارات خفيفة'], systems: ['Mist line, floor lights, exit signs', 'خط رذاذ وإضاءة أرضية ولوحات مخارج'], risk: ['Sitting and stalls narrow the walkway', 'الجلوس والبسطات تضيّق الممر'],
  },
  {
    name: ['Civil defence and police', 'الدفاع المدني والشرطة'], layer: 2, icon: 'M12 3l8 3v6c0 4.5-3.3 7.8-8 9-4.7-1.2-8-4.5-8-9V6zM9 12l2 2 4-4',
    about: ['Control room for fire, crowd and security teams, with a fire engine and patrol cars ready to leave.', 'غرفة تحكم لفرق الإطفاء والحشود والأمن، مع سيارة إطفاء ودوريات جاهزة.'],
    structure: ['Prefabricated station', 'محطة مسبقة الصنع'], systems: ['Radio mast, UPS, screens', 'برج لاسلكي وطاقة احتياطية وشاشات'], risk: ['Vehicle exit blocked', 'انسداد مخرج المركبات'],
  },
];

/** Names of the parts listed in SHARED_TYPES (areas.ts). */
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
  mens: ['Men’s entrance', 'مدخل الرجال'],
  womens: ['Women’s entrance', 'مدخل النساء'],
  cubicles: ['Cubicles', 'الكبائن'],
  basins: ['Basins and mirrors', 'مغاسل ومرايا'],
  shaft: ['Service shaft', 'عمود الخدمات'],
  exhaust: ['Exhaust fans', 'مراوح الشفط'],
  drain: ['Drain channel', 'قناة الصرف'],
  ramp: ['Raised step and ramp', 'درجة ومنحدر'],
  showers: ['Shower cabins', 'كبائن الاستحمام'],
  changing: ['Changing area', 'منطقة تبديل الملابس'],
  heater: ['Water heaters', 'سخانات المياه'],
  taps: ['Taps', 'الصنابير'],
  seats: ['Seats', 'المقاعد'],
  channel: ['Channel drain', 'المصرف الطولي'],
  divider: ['Men and women divider', 'حاجز الرجال والنساء'],
  manifold: ['Tap manifold', 'مجمّع الصنابير'],
  washers: ['Washing machines', 'الغسالات'],
  sinks: ['Hand-wash sinks', 'أحواض الغسيل'],
  lines: ['Drying lines', 'حبال التجفيف'],
  folding: ['Folding table', 'طاولة الطي'],
  compactor: ['Compactor', 'المكبس'],
  bins: ['Waste bins', 'حاويات النفايات'],
  recycling: ['Recycling', 'إعادة التدوير'],
  screenfence: ['Screen fence', 'سياج حاجب'],
  cooking: ['Heating line', 'خط التسخين'],
  hood: ['Hood and exhaust', 'الشفاط'],
  prep: ['Prep tables', 'طاولات التحضير'],
  holding: ['Hot holding racks', 'رفوف الحفظ الساخن'],
  handout: ['Handout counter', 'منصة التسليم'],
  coldchain: ['Cold chain', 'سلسلة التبريد'],
  grease: ['Grease trap', 'مصيدة الشحوم'],
  gas: ['Gas cylinders', 'أسطوانات الغاز'],
  reefer: ['Cold container', 'الحاوية المبردة'],
  dry: ['Dry container', 'الحاوية الجافة'],
  stock: ['Reserve water', 'مياه احتياطية'],
  disposables: ['Disposables', 'المستهلكات'],
  forklift: ['Forklift', 'الرافعة الشوكية'],
  dock: ['Unloading bay', 'موقف التفريغ'],
  dispensers: ['Water dispensers', 'برادات الماء'],
  icemaker: ['Ice maker', 'صانعة الثلج'],
  drinks: ['Ayran and juice', 'لبن وعصير'],
  cups: ['Cups and counter', 'أكواب ومنصة'],
  lounge: ['Rest corner', 'ركن الراحة'],
  screenentry: ['Screened entrance', 'مدخل محجوب'],
  racks: ['Numbered racks', 'رفوف مرقّمة'],
  tags: ['Tag desk', 'مكتب الترقيم'],
  trolley: ['Trolley', 'عربة'],
  cctv: ['Camera', 'كاميرا'],
  arch: ['Gate arch', 'قوس البوابة'],
  turnstiles: ['Turnstiles', 'البوابات الدوّارة'],
  nusuk: ['Nusuk card reader', 'قارئ بطاقة نسك'],
  booth: ['Guard booth', 'كشك الحراسة'],
  accessible: ['Wide lane', 'ممر واسع'],
  barriers: ['Queue barriers', 'حواجز الطابور'],
  pressure: ['Pressure and sugar checks', 'قياس الضغط والسكر'],
  ups: ['Backup power', 'طاقة احتياطية'],
  found: ['Lost items', 'المفقودات'],
  hotline: ['Emergency phone', 'هاتف الطوارئ'],
  generators: ['Generators', 'المولدات'],
  transformer: ['Transformer', 'المحوّل'],
  panels: ['Distribution boards', 'لوحات التوزيع'],
  fuel: ['Fuel tank', 'خزان الوقود'],
  cables: ['Cable tray', 'مسار الكابلات'],
  fence: ['Safety fence', 'سياج الأمان'],
  warning: ['High voltage sign', 'لوحة جهد عالٍ'],
  extinguisher: ['Hose and extinguishers', 'خرطوم وطفايات'],
  tanks: ['Clean water tanks', 'خزانات المياه النظيفة'],
  pumps: ['Pumps', 'المضخات'],
  booster: ['Booster set', 'مجموعة تعزيز الضغط'],
  pipes: ['Pipes and valves', 'أنابيب وصمامات'],
  chlorine: ['Chlorine dosing', 'جرعات الكلور'],
  level: ['Level gauge', 'مقياس المنسوب'],
  fill: ['Tanker inlet', 'مدخل الصهريج'],
  clearwidth: ['6 m clear width', 'عرض خالٍ ٦ م'],
  engine: ['Fire engine', 'سيارة الإطفاء'],
  hosecab: ['Hose cabinet', 'خزانة الخراطيم'],
  hydrant: ['Hydrant', 'صنبور الإطفاء'],
  exits: ['Exit signs', 'لوحات المخارج'],
  marking: ['Painted edge', 'الخط المرسوم'],
  shelter: ['Shelter', 'المظلة'],
  platform: ['Platform', 'الرصيف'],
  bus: ['Bus', 'الحافلة'],
  wuduline: ['Wudu line', 'خط الوضوء'],
  emergency: ['Emergency beds', 'أسرّة الطوارئ'],
  icu: ['Intensive care', 'العناية المركزة'],
  heatstroke: ['Heat stroke ward', 'قسم ضربات الشمس'],
  pharmacy: ['Pharmacy', 'الصيدلية'],
  lab: ['Laboratory', 'المختبر'],
  ambulance: ['Ambulances', 'سيارات الإسعاف'],
  membrane: ['Shade membrane', 'غشاء التظليل'],
  benches: ['Benches', 'المقاعد'],
  floorlight: ['Floor lights', 'إضاءة أرضية'],
  control: ['Control desks', 'مكاتب التحكم'],
  radio: ['Radio cabinet', 'خزانة اللاسلكي'],
  policedesk: ['Police desk', 'مكتب الشرطة'],
  gear: ['Turnout gear', 'معدات الإطفاء'],
  patrol: ['Patrol cars', 'سيارات الدورية'],
  mast: ['Radio mast', 'برج اللاسلكي'],
};
