// @ts-nocheck
/* signs and screens, drawn once: left half 16 signs (1024x128), right half four pictures (1024x512) */
const S = [
  ['#0f6b4a', 'مصلى عرفات ومنى', 'PRAYER TENT'],
  ['#b3202a', 'الإسعاف والرعاية الصحية', 'MEDICAL · FIRST AID'],
  ['#1d5fa8', 'إرشاد الحجاج التائهين', 'LOST PILGRIMS · GUIDANCE'],
  ['#12707a', 'التوعية والإفتاء', 'RELIGIOUS GUIDANCE'],
  ['#1b66b5', 'سقيا الحجاج مجاناً', 'FREE COLD WATER'],
  ['#b5651d', 'خيمة الطعام والضيافة', 'DINING TENT'],
  ['#8a6a24', 'المجلس والمصلى', 'MAJLIS · PRAYER HALL'],
  ['#6a3350', 'استراحة وانتظار', 'WAITING LOUNGE'],
  ['#24365e', 'إدارة المخيم والاستقبال', 'CAMP OFFICE'],
  ['#6a3350', 'النساء', 'WOMEN'],
  ['#24365e', 'الرجال', 'MEN'],
  ['#b3202a', 'الفرز', 'TRIAGE'],
  ['#b5651d', 'شاي وقهوة', 'TEA · COFFEE'],
  ['#24365e', 'الاستقبال', 'RECEPTION'],
  ['#0f6b4a', 'اتجاه القبلة', 'QIBLA'],
  ['#1d5fa8', 'امسح بطاقة نسك', 'SCAN NUSUK CARD'],
  ['#1b66b5', 'دورات المياه', 'RESTROOMS'],
  ['#1b66b5', 'مرافق الاستحمام', 'SHOWERS'],
  ['#12707a', 'الوضوء', 'WUDU'],
  ['#12707a', 'غسيل الملابس', 'LAUNDRY'],
  ['#3f6b35', 'تجميع النفايات', 'WASTE POINT'],
  ['#b5651d', 'المطبخ', 'KITCHEN'],
  ['#4a5563', 'مستودع المؤن', 'DRY STORE'],
  ['#1b66b5', 'مستودع مبرد', 'COLD STORE'],
  ['#1b66b5', 'ماء وثلج ومشروبات', 'WATER · ICE · DRINKS'],
  ['#6a3350', 'مصلى واستراحة النساء', 'WOMEN ONLY'],
  ['#4a5563', 'أمانات الأمتعة', 'LUGGAGE'],
  ['#0f6b4a', 'بوابة المخيم', 'CAMP GATE'],
  ['#b3202a', 'عيادة المخيم', 'CAMP CLINIC'],
  ['#1d5fa8', 'الاستعلامات والمفقودات', 'HELP · LOST & FOUND'],
  ['#c08a00', 'خطر جهد عال', 'DANGER · HIGH VOLTAGE'],
  ['#1b66b5', 'مياه نظيفة', 'CLEAN WATER'],
  ['#b3202a', 'ممر طوارئ ممنوع الوقوف', 'FIRE LANE · KEEP CLEAR'],
  ['#24365e', 'موقف الحافلات', 'BUS BAY'],
  ['#1b66b5', 'دورات مياه عامة', 'PUBLIC RESTROOMS'],
  ['#b3202a', 'المستشفى الميداني', 'FIELD HOSPITAL'],
  ['#12707a', 'ممر مظلل', 'SHADED WALKWAY'],
  ['#b5451d', 'الدفاع المدني', 'CIVIL DEFENCE'],
  ['#24365e', 'الشرطة', 'POLICE'],
];
/** The signs, in the order above. */
export const SIGNS = [
  'prayer',
  'medical',
  'lost',
  'guidance',
  'water',
  'dining',
  'majlis',
  'lounge',
  'admin',
  'women',
  'men',
  'triage',
  'tea',
  'reception',
  'qibla',
  'nusuk',
  'wc',
  'shower',
  'wudu',
  'laundry',
  'waste',
  'kitchen',
  'store',
  'coldstore',
  'station',
  'womenonly',
  'luggage',
  'gate',
  'clinic',
  'help',
  'danger',
  'tanks',
  'fire',
  'bus',
  'pubwc',
  'hospital',
  'mistwalk',
  'civil',
  'police',
];
const AR = "'IBM Plex Sans Arabic', Inter, system-ui, sans-serif",
  EN = 'Inter, system-ui, sans-serif';
export function signs(G, again) {
  const gl = G.gl,
    c = document.createElement('canvas'),
    x = c.getContext('2d');
  c.width = 2048;
  c.height = 4096;
  G.atlas = gl.createTexture();
  const round = (a, b, w, h, r) => {
    x.beginPath();
    x.roundRect(a, b, w, h, r);
    x.fill();
  };
  const put = (s, a, b, font, col, al = 'left', w) => {
    x.font = font;
    x.fillStyle = col;
    x.textAlign = al;
    x.fillText(s, a, b, w);
  };
  const draw = () => {
    if (gl.isContextLost()) return;
    x.textBaseline = 'middle';
    x.fillStyle = '#000';
    x.fillRect(0, 0, 2048, 4096);
    S.forEach(([bg, ar, en], i) => {
      const y = (i < 32 ? i : i - 16) * 128,
        o = i < 32 ? 0 : 1024;
      x.fillStyle = bg;
      x.fillRect(o, y, 1024, 128);
      put(en, o + 40, y + 68, '600 46px ' + EN, '#f4f6f7', 'left', 520);
      put(ar, o + 984, y + 62, '600 54px ' + AR, '#fff', 'right', 420);
    });
    const at = (i, fn) => {
      x.save();
      x.translate(1024, i * 512);
      x.beginPath();
      x.rect(0, 0, 1024, 512);
      x.clip();
      fn();
      x.restore();
    };
    at(0, () => {
      /* the district map */
      x.fillStyle = '#e9e4d8';
      x.fillRect(0, 0, 1024, 512);
      x.fillStyle = '#fff';
      x.fillRect(0, 226, 1024, 60);
      x.fillRect(488, 0, 48, 512);
      const col = ['#9cc3b0', '#c9b48a', '#a9bfd8', '#cfa9a4'];
      for (let q = 0; q < 4; q++)
        for (let k = 0; k < 3; k++) {
          const X = (q % 2 ? 552 : 22) + k * 152,
            Y = q > 1 ? 300 : 22;
          x.fillStyle = col[q];
          round(X, Y, 142, 190, 8);
          x.fillStyle = 'rgba(255,255,255,.55)';
          for (let a = 0; a < 8; a++) for (let b = 0; b < 6; b++) x.fillRect(X + 10 + a * 16, Y + 48 + b * 22, 11, 16);
          put(String.fromCharCode(65 + q) + (k + 1), X + 71, Y + 26, '700 26px ' + EN, '#243', 'center');
        }
      x.fillStyle = '#d23a3f';
      x.beginPath();
      x.arc(660, 256, 16, 0, 7);
      x.fill();
      put('أنت هنا · You are here', 690, 257, '700 26px ' + AR, '#a3222b');
      [
        [120, '#0f6b4a'],
        [300, '#b3202a'],
        [410, '#1b66b5'],
        [940, '#0f6b4a'],
      ].forEach(([a, k]) => {
        x.fillStyle = k;
        x.beginPath();
        x.arc(a, 256, 13, 0, 7);
        x.fill();
      });
    });
    at(1, () => {
      /* departures */
      x.fillStyle = '#0b1524';
      x.fillRect(0, 0, 1024, 512);
      put('Departures', 36, 48, '600 38px ' + EN, '#fff');
      put('المغادرة', 988, 46, '600 38px ' + AR, '#fff', 'right');
      [
        ['18:40', 'Bus 12', 'Muzdalifah', 'Boarding', '#4ade80'],
        ['18:55', 'Bus 14', 'Muzdalifah', 'On time', '#cbd5e1'],
        ['19:10', 'Train A', 'Mina 3', 'On time', '#cbd5e1'],
        ['19:20', 'Bus 21', 'Jamarat', 'On time', '#cbd5e1'],
        ['19:35', 'Train B', 'Muzdalifah 1', 'Delayed', '#fbbf24'],
      ].forEach((r, i) => {
        const y = 124 + i * 78;
        x.fillStyle = i % 2 ? '#0f1c30' : '#132440';
        x.fillRect(20, y - 34, 984, 68);
        [40, 200, 410, 780].forEach((a, k) => put(r[k], a, y, (k ? '500' : '700') + ' 34px ' + EN, k === 3 ? r[4] : '#e8eef7'));
      });
    });
    at(2, () => {
      const g = x.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, '#0d3b30');
      g.addColorStop(1, '#0a2a2c');
      x.fillStyle = g;
      x.fillRect(0, 0, 1024, 512);
      x.strokeStyle = 'rgba(214,180,102,.8)';
      x.lineWidth = 4;
      x.strokeRect(24, 24, 976, 464);
      put('لبيك اللهم لبيك', 512, 200, '600 104px ' + AR, '#f3e6c4', 'center', 900);
      put('Dhuhr & Asr · 12:20      Dua · until Maghrib', 512, 350, '500 38px ' + EN, '#cfe3da', 'center', 900);
    });
    at(3, () => {
      x.fillStyle = '#0c1a26';
      x.fillRect(0, 0, 1024, 512);
      put('Heat stroke · first steps', 36, 52, '600 38px ' + EN, '#fff');
      [
        ['1', 'Move to shade, lay down', '#fb7185'],
        ['2', 'Cool with mist and ice', '#38bdf8'],
        ['3', 'Check pressure and pulse', '#4ade80'],
        ['4', 'Fluids, then observe', '#fbbf24'],
      ].forEach((r, i) => {
        const y = 142 + i * 92;
        x.fillStyle = r[2];
        x.beginPath();
        x.arc(74, y, 30, 0, 7);
        x.fill();
        put(r[0], 74, y + 2, '700 34px ' + EN, '#0c1a26', 'center');
        put(r[1], 134, y + 2, '500 36px ' + EN, '#e6eef5');
      });
    });
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, G.atlas);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
    const e = gl.getExtension('EXT_texture_filter_anisotropic');
    if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.activeTexture(gl.TEXTURE0);
  };
  draw();
  Promise.all(["600 54px 'IBM Plex Sans Arabic'", '600 46px Inter'].map((f, i) => document.fonts.load(f, i ? 'A' : '\u0645'))).then(
    () => {
      draw();
      again();
    },
    () => {},
  );
}
