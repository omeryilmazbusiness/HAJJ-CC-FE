// @ts-nocheck
/* eslint-disable */
/** Company profile, agreements, supply history and documents per contractor. All data in this module is MOCK data. */

// founded, address, about, services, items: [name, unit price in SAR, quantity per tent]
const FIRM = {
as: { y: 2004, ad: ['Industrial City 2, Jeddah 22424', 'المدينة الصناعية الثانية، جدة 22424'], ab: ['Builds and wires camp structures, from tent frames to the last socket.', 'تنفيذ هياكل المخيمات وتمديداتها الكهربائية من إطار الخيمة حتى آخر مقبس.'], sv: [['Tent frame supply and assembly', 'توريد وتركيب إطارات الخيام'], ['Low-voltage distribution', 'توزيع الجهد المنخفض'], ['Structural inspection', 'الفحص الإنشائي']], it: [[['Tent frames', 'إطارات خيام'], 4200, 1], [['Distribution boards', 'لوحات توزيع'], 3100, .25], [['Socket sets', 'أطقم مقابس'], 85, 4]] },
ab: { y: 1998, ad: ['King Abdulaziz Road, Makkah 24231', 'طريق الملك عبدالعزيز، مكة المكرمة 24231'], ab: ['Designs, installs and maintains cooling for high-density pilgrim camps.', 'تصميم وتركيب وصيانة أنظمة التبريد لمخيمات الحجاج عالية الكثافة.'], sv: [['AC supply and installation', 'توريد وتركيب المكيفات'], ['Duct and airflow design', 'تصميم المجاري وتدفق الهواء'], ['24/7 cooling maintenance', 'صيانة التبريد على مدار الساعة']], it: [[['Split AC units', 'مكيفات سبليت'], 2350, 2], [['Evaporative coolers', 'مبردات تبخيرية'], 1600, .5], [['Duct kits', 'أطقم مجاري هواء'], 780, 1]] },
mw: { y: 2009, ad: ['Al Shoqiyah District, Makkah 24351', 'حي الشوقية، مكة المكرمة 24351'], ab: ['Runs water storage, pumping and wash facilities across camps.', 'تشغيل خزانات المياه والضخ ومرافق الاغتسال في المخيمات.'], sv: [['Water storage and pumping', 'تخزين المياه وضخها'], ['Wash station plumbing', 'سباكة محطات الاغتسال'], ['Water quality testing', 'اختبار جودة المياه']], it: [[['Water tanks', 'خزانات مياه'], 2900, .2], [['Wash stations', 'محطات اغتسال'], 3600, .3], [['Pump sets', 'أطقم مضخات'], 5200, .1]] },
ns: { y: 2011, ad: ['Prince Sultan Street, Jeddah 23435', 'شارع الأمير سلطان، جدة 23435'], ab: ['Fire safety and evacuation specialist for temporary cities.', 'متخصصون في السلامة من الحريق والإخلاء للمدن المؤقتة.'], sv: [['Fire detection and suppression', 'كشف الحريق وإخماده'], ['Egress planning and signage', 'تخطيط المخارج واللوحات'], ['Safety drills', 'تدريبات السلامة']], it: [[['Fire extinguishers', 'طفايات حريق'], 190, 2], [['Exit signs', 'لوحات مخارج'], 145, 2], [['Smoke detectors', 'كاشفات دخان'], 110, 3]] },
lg: { y: 2013, ad: ['Al Rawdah District, Jeddah 23434', 'حي الروضة، جدة 23434'], ab: ['Energy-efficient lighting for tents, walkways and open areas.', 'إضاءة موفرة للطاقة للخيام والممرات والساحات.'], sv: [['LED lighting supply', 'توريد إضاءة LED'], ['Emergency lighting', 'إضاءة الطوارئ'], ['Lux level surveys', 'قياس مستويات الإضاءة']], it: [[['LED luminaires', 'وحدات إضاءة LED'], 130, 6], [['Emergency lights', 'إضاءة طوارئ'], 175, 2], [['Mast lights', 'أعمدة إضاءة'], 7800, .1]] },
rf: { y: 2002, ad: ['Al Awali District, Makkah 24372', 'حي العوالي، مكة المكرمة 24372'], ab: ['Furnishes pilgrim bays with flooring, bedding and partitions.', 'تأثيث مواضع الحجاج بالأرضيات والفرش والقواطع.'], sv: [['Carpet and flooring', 'السجاد والأرضيات'], ['Bedding supply', 'توريد الفرش'], ['Laundry and replacement', 'الغسيل والاستبدال']], it: [[['Carpet, m²', 'سجاد، م²'], 42, 36], [['Mattress sets', 'أطقم مراتب'], 160, 24], [['Partition screens', 'قواطع'], 210, 4]] },
he: { y: 2007, ad: ['Ibrahim Al Khalil Road, Makkah 24241', 'طريق إبراهيم الخليل، مكة المكرمة 24241'], ab: ['Field electrical crews and backup power for camp operations.', 'فرق كهرباء ميدانية وطاقة احتياطية لتشغيل المخيمات.'], sv: [['Electrical maintenance', 'الصيانة الكهربائية'], ['Backup power', 'الطاقة الاحتياطية'], ['Load testing', 'اختبار الأحمال']], it: [[['Cable sets', 'أطقم كابلات'], 960, 1], [['Socket sets', 'أطقم مقابس'], 85, 4], [['Backup generators', 'مولدات احتياطية'], 68000, .04]] },
tl: { y: 2015, ad: ['Logistics Zone, Jeddah 22312', 'المنطقة اللوجستية، جدة 22312'], ab: ['Moves, stores and sets up camp equipment before each season.', 'نقل وتخزين وتجهيز معدات المخيمات قبل كل موسم.'], sv: [['Warehousing and transport', 'التخزين والنقل'], ['Bay set-up', 'تجهيز المواضع'], ['Post-season recovery', 'استرجاع المعدات بعد الموسم']], it: [[['Storage racks', 'أرفف تخزين'], 320, 1], [['Bedding kits', 'أطقم فرش'], 95, 24], [['Handling trolleys', 'عربات مناولة'], 640, .2]] },
bl: { y: 1989, ad: ['Al Hamra District, Jeddah 23323', 'حي الحمراء، جدة 23323'], ab: ['Civil works and permanent camp structures at large scale.', 'الأعمال المدنية وهياكل المخيمات الدائمة على نطاق واسع.'], sv: [['Civil and foundation works', 'الأعمال المدنية والأساسات'], ['Aluminium structures', 'هياكل الألمنيوم'], ['Egress gates', 'بوابات الإخلاء']], it: [[['Aluminium frames', 'إطارات ألمنيوم'], 5100, 1], [['Foundation kits', 'أطقم أساسات'], 890, 1], [['Egress gates', 'بوابات إخلاء'], 2400, .3]] },
se: { y: 2000, ad: ['Field Grid Office, Mina 24246', 'مكتب الشبكة الميدانية، منى 24246'], ab: ['Grid connection, metering and power continuity for both sectors.', 'الربط بالشبكة والقياس واستمرارية الطاقة في القطاعين.'], sv: [['Grid connection', 'الربط بالشبكة'], ['Metering', 'القياس'], ['Outage response', 'الاستجابة للانقطاع']], it: [[['Transformers', 'محولات'], 145000, .02], [['Meter panels', 'لوحات عدادات'], 2800, .25], [['Floodlights', 'كشافات'], 1900, .5]] },
zd: { y: 2010, ad: ['Al Naseem District, Makkah 24245', 'حي النسيم، مكة المكرمة 24245'], ab: ['Cooks, packs and serves hot meals for pilgrim camps, three times a day.', 'طهي وتغليف وتقديم الوجبات الساخنة لمخيمات الحجاج ثلاث مرات يوميًا.'], sv: [['Hot meal service', 'خدمة الوجبات الساخنة'], ['Cold chain and storage', 'سلسلة التبريد والتخزين'], ['Food safety checks', 'فحوص سلامة الغذاء']], it: [[['Packed meals', 'وجبات مغلفة'], 18, 90], [['Food warmers', 'حافظات طعام'], 1450, .2], [['Water cartons', 'كراتين مياه'], 14, 40]] },
wf: { y: 2016, ad: ['Al Khumrah District, Jeddah 22531', 'حي الخمرة، جدة 22531'], ab: ['Supplies single-use tableware and consumables and restocks camps daily.', 'توريد أدوات المائدة والمستهلكات أحادية الاستخدام وإعادة تزويد المخيمات يوميًا.'], sv: [['Tableware supply', 'توريد أدوات المائدة'], ['Consumables restocking', 'إعادة تزويد المستهلكات'], ['Stock tracking', 'متابعة المخزون']], it: [[['Cutlery packs', 'أطقم أدوات مائدة'], 22, 30], [['Food containers', 'عبوات طعام'], 35, 24], [['Waste bag rolls', 'لفات أكياس نفايات'], 28, 12]] },
};
const SEASONS = [[2027, 1], [2026, .8], [2025, .55]];
const PAY = [[['Advance', 'دفعة مقدمة'], .3], [['On delivery', 'عند التسليم'], .4], [['On handover', 'عند الاستلام'], .2], [['Retention', 'محتجزات ضمان'], .1]];
const GRN = '#34D399', CY = '#38BDF8', AMB = '#F59E0B', RED = '#FB7185', GRY = '#94A3B8';

export function buildCompany(c, sel, { grp, ar, T, N, D, open, openDoc }) {
const food = c.g === 2; // catering goods are delivered, not installed
const F = FIRM[c.k];
const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const on = (y, m, d) => new Date(y, m - 1, d, 12);
const fmt = (d, l = ar ? 'ar-EG' : 'en-GB') => new Intl.DateTimeFormat(l, { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
const en = (d) => fmt(d, 'en-GB');
const num = (n, l = ar ? 'ar-EG' : 'en-US') => new Intl.NumberFormat(l).format(n);
const sarEn = (n) => 'SAR ' + num(n, 'en-US');
const sar = (n) => (ar ? num(n) + ' ر.س' : sarEn(n));
const short = (n) => (n >= 1e6 ? [D((n / 1e6).toFixed(1)), T('M SAR', 'مليون ر.س')] : [D(Math.round(n / 1e3)), T('K SAR', 'ألف ر.س')]);
const no = c.code.slice(4);
const party = c.co[0] + ' · ' + c.code;
const docs = {};
const doc = (id, name, model) => { docs[id] = { id: id, name: name, model: { party: party, title: name[0], ...model, ref: id } }; return id; };

// supply history: what was bought and how much of it is installed
const late = c.st === 2 ? .62 : c.st === 1 ? .84 : 1;
const seasons = SEASONS.map(([y, f], si) => { const items = F.it.map(([n, price, per], k) => { const qty = Math.max(1, Math.round(c.tents * per * f)); const inst = si === 0 && k === 1 ? Math.floor(qty * late) : qty; return { n: n, price: price, qty: qty, inst: inst, total: qty * price }; }); return { y: y, items: items, total: items.reduce((a, x) => a + x.total, 0) }; });
const cur = seasons[0];

// agreements
const care = Math.round(c.tents * 450);
const agr = seasons.map((s, i) => ({ id: 'AGR-' + s.y + '-' + no, n: ['Season ' + s.y + ' supply', 'توريد موسم ' + D(s.y)], val: s.total, from: on(s.y - 1, 9, 1), to: on(s.y, 8, 31), live: i === 0, paid: i === 0 ? .7 : 1, sc: F.sv.slice(0, 2), s: s }));
agr.splice(1, 0, { id: 'SLA-' + cur.y + '-' + no, n: ['Season ' + cur.y + (food ? ' service' : ' maintenance'), (food ? 'خدمة موسم ' : 'صيانة موسم ') + D(cur.y)], val: care, from: on(cur.y - 1, 10, 1), to: on(cur.y, 9, 30), live: true, paid: .5, sc: [F.sv[2]] });
agr.forEach((a) => doc(a.id, a.n, { title: a.n[0] + ' agreement', date: en(a.from), fields: [['Agreement value', sarEn(a.val)], ['Valid until', en(a.to)], ['Tent scope', String(c.tents)], ['Status', a.live ? 'Active' : 'Completed'], ['Contractor lead', c.lead[0]]],
table: a.s ? { head: ['Item', 'Quantity', 'Unit price', 'Total'], widths: [190, 80, 100, 113], rows: a.s.items.map((x) => [x.n[0], num(x.qty, 'en-US'), sarEn(x.price), sarEn(x.total)]) } : { head: ['Service level', 'Target'], widths: [270, 213], rows: food ? [['Late delivery response', '30 minutes'], ['Replacement delivery', '4 hours'], ['Quality checks', 'Daily']] : [['Critical fault response', '30 minutes'], ['Critical fault repair', '4 hours'], ['Planned maintenance', 'Weekly']] },
notes: ['Scope: ' + a.sc.map((x) => x[0]).join(', ') + '.', a.s ? 'Payment: ' + PAY.map((p) => p[1] * 100 + '% ' + p[0][0].toLowerCase()).join(', ') + '.' : 'Payment: two equal instalments, at the start and at the end of the season.'] }));

// company papers and their validity
const ins = c.st === 2 ? -6 : c.st === 1 ? 18 : 210;
const papers = [['INS', ['Liability insurance', 'تأمين المسؤولية'], ins, [['Cover', 'SAR 5,000,000'], ['Class', 'Third-party liability']]], ['LIC', ['Contractor license', 'ترخيص المقاول'], 320 + sel * 9, [['License number', c.lic]]], ['CR', ['Commercial registration', 'السجل التجاري'], 410 + sel * 11, [['Registration number', '4030' + no + '27'], ['Address', F.ad[0]]]], ['VAT', ['VAT certificate', 'شهادة ضريبة القيمة المضافة'], null, [['VAT number', '3000' + no + '1700003']]], ['HSE', ['Safety certificate', 'شهادة السلامة'], 150 + sel * 7, [['Standard', 'ISO 45001'], ['Scope', c.spec[0]]]]].map(([k, n, exp, f]) => { const id = doc(k + '-' + no, n, { date: en(day(exp === null ? -900 : exp - 365)), fields: [...f, ['Valid until', exp === null ? 'No expiry' : en(day(exp))]], notes: ['Issued to ' + c.co[0] + ' for Hajj camp operations.'] }); return { id: id, n: n, exp: exp }; });
const warn = papers.filter((p) => p.exp !== null && p.exp <= 30).length;

// delivery and handover papers
const recs = []; seasons.forEach((s, i) => { recs.push({ id: doc('DN-' + s.y + '-' + no, ['Delivery note ' + s.y, 'إذن تسليم ' + D(s.y)], { date: en(on(s.y - 1, 11, 20)), fields: [['Agreement', agr.find((a) => a.s === s).id], ['Delivered to', c.sec.map((x) => (x ? 'Mina' : 'Arafat')).join(', ')]], table: { head: ['Item', 'Ordered', food ? 'Delivered' : 'Installed'], widths: [250, 116, 117], rows: s.items.map((x) => [x.n[0], num(x.qty, 'en-US'), num(x.inst, 'en-US')]) } }), y: s.y, d: on(s.y - 1, 11, 20) });
if (i > 0) recs.push({ id: doc('HC-' + s.y + '-' + no, ['Handover certificate ' + s.y, 'شهادة استلام ' + D(s.y)], { date: en(on(s.y, 4, 25)), fields: [['Agreement', agr.find((a) => a.s === s).id], ['Tents accepted', String(Math.round(c.tents * SEASONS[i][1]))], ['Result', 'Accepted']], notes: ['All items were inspected on site and accepted without open defects.'] }), y: s.y, d: on(s.y, 4, 25) }); });

const link = (id) => ({ id: id, t: N(docs[id].name), on: () => openDoc(id) });
const row = (tab, col, i, o) => ({ ...o, on: () => open(tab, col, i) });
const papRow = (p) => { const bad = p.exp !== null && p.exp < 0, soon = p.exp !== null && p.exp <= 30; return { t: N(p.n), st: p.exp === null ? T('No expiry', 'دون انتهاء') : (bad ? T('Expired ', 'انتهت ') : T('Valid to ', 'سارية حتى ')) + fmt(day(p.exp)), col: bad ? RED : soon ? AMB : GRN, end: '', on: () => openDoc(p.id) }; };

// company tab
const crew = Math.round(c.tents / 3);
const tel = (s) => 'tel:' + s.replace(/\s/g, '');
const mail = (u) => u + '@' + c.k + '-contracting.example';
const site = c.ph.slice(0, -2) + '70', duty = c.ph.slice(0, -2) + '99';
const company = { about: N(F.ab), services: F.sv.map(N),
facts: [[T('Group', 'المجموعة'), grp], [T('Address', 'العنوان'), D(N(F.ad))], [T('Founded', 'سنة التأسيس'), D(F.y)], [T('Commercial registration', 'السجل التجاري'), '4030' + no + '27'], [T('VAT number', 'الرقم الضريبي'), '3000' + no + '1700003'], [T('License', 'الترخيص'), c.lic]],
contacts: [[T('Duty desk · 24/7', 'مكتب المناوبة · ٢٤/٧'), duty, tel(duty)], [T('Head office', 'المكتب الرئيسي'), c.ph, tel(c.ph)], [T('Site office', 'مكتب الموقع'), site, tel(site)], [T('Email', 'البريد الإلكتروني'), mail('info'), 'mailto:' + mail('info')]] };

const val = agr.filter((a) => a.live).reduce((x, a) => x + a.val, 0), paid = agr.filter((a) => a.live).reduce((x, a) => x + a.val * a.paid, 0);
const bought = seasons.reduce((a, s) => a + s.total, 0), qty = cur.items.reduce((a, x) => a + x.qty, 0), inst = cur.items.reduce((a, x) => a + x.inst, 0);
const m = (l, [v, u], w, col) => ({ l: l, v: v, u: u, w: w, col: col });
const pct = (n) => [D(Math.floor(n)), D('%')];

const agRow = (a, i, col) => row('agreements', col, i, { t: N(a.n), st: a.live ? T('Until ', 'حتى ') + fmt(a.to) : T('Completed', 'مكتملة'), col: a.live ? CY : GRY, end: short(a.val).join(' '), id: a.id, kind: T('Agreement', 'اتفاقية'),
dl: [[T('Value', 'القيمة'), sar(a.val)], [T('Paid', 'المدفوع'), sar(Math.round(a.val * a.paid))], [T('Start', 'البداية'), fmt(a.from)], [T('End', 'النهاية'), fmt(a.to)], [T('Scope', 'النطاق'), a.sc.map(N).join(' · '), true]], docs: [link(a.id)] });
const a0 = agr[0];
const payRow = (p, i) => { const s = i < 2 ? 0 : i === 2 ? 1 : 2, amt = Math.round(a0.val * p[1]); return row('agreements', 2, i, { t: N(p[0]), st: [T('Paid', 'مدفوعة'), T('Next', 'التالية'), T('Upcoming', 'لاحقة')][s], col: [GRN, AMB, GRY][s], end: short(amt).join(' '), id: a0.id, kind: T('Payment', 'دفعة'), dl: [[T('Amount', 'المبلغ'), sar(amt)], [T('Share', 'النسبة'), D(Math.round(p[1] * 100) + '%')], [T('Agreement', 'الاتفاقية'), N(a0.n), true]], docs: [link(a0.id)] }); };
const itemRow = (s, si) => (x, i) => { const full = x.inst === x.qty; return row('supplies', si, i, { t: N(x.n), st: full ? (food ? T('Delivered', 'تم التسليم') : T('Installed', 'تم التركيب')) : (food ? T('Delivering ', 'قيد التسليم ') : T('Installing ', 'قيد التركيب ')) + pct(x.inst / x.qty * 100).join(''), col: full ? GRN : AMB, end: num(x.qty), id: '', kind: T('Supply ', 'توريد ') + D(s.y),
dl: [[T('Ordered', 'المطلوب'), num(x.qty)], [food ? T('Delivered', 'المسلّم') : T('Installed', 'المركّب'), num(x.inst)], [T('Unit price', 'سعر الوحدة'), sar(x.price)], [T('Total', 'الإجمالي'), sar(x.total)], [T('Warranty until', 'الضمان حتى'), fmt(on(s.y + 1, 8, 31))]], docs: [link('DN-' + s.y + '-' + no), link(agr.find((a) => a.s === s).id)] }); };

const tabs = {
company: { mets: [m(T('Years in business', 'سنوات الخبرة'), [D(new Date().getFullYear() - F.y), ''], null), m(T('Crew on site', 'الطاقم في الموقع'), [D(crew), ''], null), m(T('Hajj seasons', 'مواسم الحج'), [D(seasons.length), ''], null), m(T('Tent scope', 'نطاق الخيام'), [D(c.tents), ''], null)] },
agreements: { mets: [m(T('Active value', 'قيمة الاتفاقيات النشطة'), short(val), 100, CY), m(T('Paid', 'المدفوع'), short(paid), paid / val * 100, GRN), m(T('Remaining', 'المتبقي'), short(val - paid), (1 - paid / val) * 100, AMB)],
lists: [{ t: T('Active', 'النشطة'), col: CY, rows: agr.filter((a) => a.live).map((a, i) => agRow(a, i, 0)) }, { t: T('Previous', 'السابقة'), col: GRY, rows: agr.filter((a) => !a.live).map((a, i) => agRow(a, i, 1)) }, { t: T('Payments ', 'دفعات ') + D(cur.y), col: GRN, rows: PAY.map(payRow) }] },
supplies: { mets: [m(T('Total purchased', 'إجمالي المشتريات'), short(bought), 100, CY), m(T('Season ', 'موسم ') + D(cur.y), short(cur.total), cur.total / bought * 100, CY), m(food ? T('Delivered this season', 'المسلّم هذا الموسم') : T('Installed this season', 'المركّب هذا الموسم'), pct(inst / qty * 100), inst / qty * 100, inst === qty ? GRN : AMB)],
lists: seasons.map((s, si) => ({ t: T('Season ', 'موسم ') + D(s.y), col: [CY, AMB, GRN][si], rows: s.items.map(itemRow(s, si)) })) },
documents: { lists: [{ t: T('Agreements', 'الاتفاقيات'), col: CY, rows: agr.map((a) => ({ t: N(a.n), st: fmt(a.from), col: a.live ? CY : GRY, end: '', on: () => openDoc(a.id) })) }, { t: T('Company papers', 'وثائق الشركة'), col: warn ? AMB : GRN, rows: papers.map(papRow) }, { t: T('Delivery and handover', 'التسليم والاستلام'), col: GRN, rows: recs.map((r) => ({ t: N(docs[r.id].name), st: fmt(r.d), col: GRY, end: '', on: () => openDoc(r.id) })) }] },
};
return { company: company, tabs: tabs, docs: docs, warn: warn };
}
