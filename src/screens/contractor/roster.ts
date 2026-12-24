/** The contractors: who they are and what they look after. All data in this module is MOCK data. */

/** English, Arabic */
type Text = [string, string];
export interface Contractor {
  /** Key, also of the logo. */
  k: string;
  /** Index into GROUPS. */
  g: number;
  n: Text;
  co: Text;
  lead: Text;
  title: Text;
  spec: Text;
  code: string;
  lic: string;
  ph: string;
  dp: string;
  st: number;
  sla: number;
  qms: number;
  ovd: number;
  tents: number;
  /** Sectors: 0 Arafat, 1 Mina. */
  sec: number[];
  /** Indexes into CMPN. */
  comps: number[];
  cs: number[];
  qi?: number[];
}

export const CMPN: Text[] = [['Tent shell & ribs', 'هيكل الخيمة والأضلاع'], ['HVAC / Cooling', 'التكييف / التبريد'], ['Electrical panel & sockets', 'لوحة الكهرباء والمقابس'], ['Lighting fixtures', 'تجهيزات الإضاءة'], ['Carpet & flooring', 'السجاد والأرضيات'], ['Pilgrim bays & bedding', 'مواضع الحجاج والفرش'], ['Egress & safety signage', 'مخارج الطوارئ ولافتات السلامة'], ['Water point & plumbing', 'نقطة المياه والسباكة'], ['Meal service', 'خدمة الوجبات'], ['Disposables stock', 'مخزون المستهلكات']];
// Every contractor belongs to exactly one group (g is the index).
export const GROUPS: [string, string, string][] = [['Structures & HVAC', 'الهياكل والتكييف', '#7DD3FC'], ['Textiles & Interiors', 'المنسوجات والتجهيز الداخلي', '#C4B5FD'], ['Catering & Disposables', 'التموين والمستهلكات', '#FCD34D'], ['Safety & Hygiene', 'السلامة والنظافة', '#6EE7B7']];
export const CTR: Contractor[] = [
{ k: 'as', g: 0, n: ['Abu Sarhad', 'أبو سرحد'], co: ['Abu Sarhad Structures & Electrical', 'أبو سرحد للهياكل والكهرباء'], lead: ['Omar Al-Sarhad', 'عمر السرحد'], title: ['Contractor Director', 'مدير المقاول'], spec: ['Structure & Electrical', 'الهياكل والكهرباء'], code: 'CTR-0301', lic: 'LIC-SA-60418', ph: '+966 12 555 0101', dp: 'AS-DISPATCH-01', st: 2, sla: 78, qms: 5, ovd: 2, tents: 184, sec: [0, 1], comps: [0, 2], cs: [3, 0] },
{ k: 'ab', g: 0, n: ['Al Baddad', 'البداد'], co: ['Al Baddad HVAC & Systems', 'البداد للتكييف والأنظمة'], lead: ['Tariq Al-Mansoor', 'طارق المنصور'], title: ['Lead Contractor Director', 'مدير المقاولين الرئيسي'], spec: ['HVAC / Cooling', 'التكييف / التبريد'], code: 'CTR-0412', lic: 'LIC-SA-77120', ph: '+966 12 555 0142', dp: 'AB-DISPATCH-07', st: 0, sla: 91, qms: 2, ovd: 0, tents: 212, sec: [0, 1], comps: [1], cs: [0] },
{ k: 'mw', g: 3, n: ['Al Mawrid Water', 'المورد للمياه'], co: ['Al Mawrid Water Services', 'المورد لخدمات المياه'], lead: ['Hassan Al-Mawrid', 'حسن المورد'], title: ['Operations Director', 'مدير العمليات'], spec: ['Plumbing & Water', 'السباكة والمياه'], code: 'CTR-0518', lic: 'LIC-SA-88201', ph: '+966 12 555 0163', dp: 'MW-DISPATCH-03', st: 1, sla: 84, qms: 3, ovd: 1, tents: 96, sec: [1], comps: [7], cs: [1] },
{ k: 'ns', g: 3, n: ['Najm Safety Systems', 'نجم لأنظمة السلامة'], co: ['Najm Safety Systems', 'نجم لأنظمة السلامة'], lead: ['Faisal Najm', 'فيصل نجم'], title: ['Head of Field Safety', 'رئيس السلامة الميدانية'], spec: ['Safety & Egress', 'السلامة والمخارج'], code: 'CTR-0627', lic: 'LIC-SA-59934', ph: '+966 12 555 0188', dp: 'NS-DISPATCH-11', st: 0, sla: 93, qms: 1, ovd: 0, tents: 240, sec: [0, 1], comps: [6], cs: [0] },
{ k: 'lg', g: 0, n: ['Lumen Gulf Lighting', 'لومن الخليج للإضاءة'], co: ['Lumen Gulf Lighting', 'لومن الخليج للإضاءة'], lead: ['Yousef Lumen', 'يوسف لومن'], title: ['Technical Director', 'المدير الفني'], spec: ['Lighting', 'الإضاءة'], code: 'CTR-0733', lic: 'LIC-SA-71350', ph: '+966 12 555 0120', dp: 'LG-DISPATCH-05', st: 0, sla: 89, qms: 2, ovd: 0, tents: 176, sec: [0], comps: [3], cs: [0] },
{ k: 'rf', g: 1, n: ['Rawabi Furnishing', 'الروابي للتأثيث'], co: ['Rawabi Furnishing Co.', 'شركة الروابي للتأثيث'], lead: ['Khalid Rawabi', 'خالد الروابي'], title: ['Project Director', 'مدير المشروع'], spec: ['Carpet & Bedding', 'السجاد والفرش'], code: 'CTR-0845', lic: 'LIC-SA-66207', ph: '+966 12 555 0174', dp: 'RF-DISPATCH-09', st: 1, sla: 82, qms: 4, ovd: 1, tents: 150, sec: [0], comps: [4, 5], cs: [2, 1] },
{ k: 'he', g: 0, n: ['Haramain Electrical', 'الحرمين للكهرباء'], co: ['Haramain Electrical Works', 'أعمال الحرمين الكهربائية'], lead: ['Nasser Haramain', 'ناصر الحرمين'], title: ['Electrical Lead', 'رئيس الكهرباء'], spec: ['Electrical support', 'دعم الكهرباء'], code: 'CTR-0952', lic: 'LIC-SA-90112', ph: '+966 12 555 0195', dp: 'HE-DISPATCH-02', st: 0, sla: 90, qms: 1, ovd: 0, tents: 120, sec: [1], comps: [2], cs: [0] },
{ k: 'tl', g: 1, n: ['Tihama Logistics', 'تهامة للخدمات اللوجستية'], co: ['Tihama Logistics & Camp Services', 'تهامة للخدمات اللوجستية والمخيمات'], lead: ['Ibrahim Tihama', 'إبراهيم تهامة'], title: ['Field Operations Manager', 'مدير العمليات الميدانية'], spec: ['Bays & logistics', 'المواضع واللوجستيات'], code: 'CTR-1060', lic: 'LIC-SA-54776', ph: '+966 12 555 0156', dp: 'TL-DISPATCH-04', st: 1, sla: 80, qms: 3, ovd: 1, tents: 88, sec: [1], comps: [5], cs: [1] },
{ k: 'bl', g: 0, n: ['Bin Laden Group', 'مجموعة بن لادن'], co: ['Bin Laden Group Construction & Camps', 'مجموعة بن لادن للإنشاء والمخيمات'], lead: ['Abdulaziz Al-Rashid', 'عبدالعزيز الراشد'], title: ['Group Contractor Director', 'مدير مجموعة المقاولين'], spec: ['Structure & Civil', 'الهياكل والأعمال المدنية'], code: 'CTR-1174', lic: 'LIC-SA-40051', ph: '+966 12 555 0211', dp: 'BL-DISPATCH-12', st: 1, sla: 83, qms: 4, ovd: 2, tents: 268, sec: [0, 1], comps: [0, 6], cs: [1, 0] },
{ k: 'se', g: 0, n: ['Saudi Electricity Co.', 'الشركة السعودية للكهرباء'], co: ['Saudi Electricity Company · Field Grid Services', 'الشركة السعودية للكهرباء · خدمات الشبكة الميدانية'], lead: ['Mansour Al-Zahrani', 'منصور الزهراني'], title: ['Field Grid Director', 'مدير الشبكة الميدانية'], spec: ['Power & Grid', 'الطاقة والشبكة'], code: 'CTR-1288', lic: 'LIC-SA-10002', ph: '+966 12 555 0230', dp: 'SE-DISPATCH-14', st: 2, sla: 76, qms: 6, ovd: 3, tents: 310, sec: [0, 1], comps: [2, 3], cs: [3, 2] },
{ k: 'zd', g: 2, n: ['Zad Field Catering', 'زاد للتموين الميداني'], co: ['Zad Field Catering', 'زاد للتموين الميداني'], lead: ['Salman Al-Zadi', 'سلمان الزادي'], title: ['Catering Director', 'مدير التموين'], spec: ['Meals & hot service', 'الوجبات والخدمة الساخنة'], code: 'CTR-1392', lic: 'LIC-SA-73318', ph: '+966 12 555 0247', dp: 'ZD-DISPATCH-15', st: 0, sla: 92, qms: 2, ovd: 0, tents: 140, sec: [0, 1], comps: [8], cs: [0], qi: [2, 0] },
{ k: 'wf', g: 2, n: ['Wafra Disposables', 'وفرة للمستهلكات'], co: ['Wafra Disposables Supply', 'وفرة لتوريد المستهلكات'], lead: ['Bandar Wafra', 'بندر وفرة'], title: ['Supply Manager', 'مدير التوريد'], spec: ['Single-use supplies', 'مستلزمات أحادية الاستخدام'], code: 'CTR-1405', lic: 'LIC-SA-68842', ph: '+966 12 555 0259', dp: 'WF-DISPATCH-16', st: 1, sla: 85, qms: 2, ovd: 1, tents: 160, sec: [1], comps: [9], cs: [1], qi: [1, 2] },
];
