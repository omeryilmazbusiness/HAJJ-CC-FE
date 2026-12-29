/** A phone number with the code of its country in front, +966 unless another one is chosen. */
import { useMemo, useState } from 'react';
import { GpmIcon } from '../shell/icons';
import type { Words } from '../screens/site/data';
import { useAway } from './away';

/** The Gulf and the countries of the pilgrims come first, the rest follows by name. */
const FIRST = 'SA966 AE971 KW965 QA974 BH973 OM968 IQ964 MY60 SY963 RU7 EG20 KG996 KZ7 XK383 TR90 JO962 YE967';
const REST = 'AF93 AL355 DZ213 AD376 AO244 AG1268 AR54 AM374 AU61 AT43 AZ994 BS1242 BD880 BB1246 BY375 BE32 BZ501 BJ229 BT975 BO591 BA387 BW267 BR55 BN673 BG359 BF226 BI257 KH855 CM237 CA1 CV238 CF236 TD235 CL56 CN86 CO57 KM269 CG242 CD243 CR506 CI225 HR385 CU53 CY357 CZ420 DK45 DJ253 DM1767 DO1809 EC593 SV503 GQ240 ER291 EE372 SZ268 ET251 FJ679 FI358 FR33 GA241 GM220 GE995 DE49 GH233 GR30 GD1473 GT502 GN224 GW245 GY592 HT509 HN504 HK852 HU36 IS354 IN91 ID62 IR98 IE353 IT39 JM1876 JP81 KE254 KI686 KR82 LA856 LV371 LB961 LS266 LR231 LY218 LI423 LT370 LU352 MO853 MG261 MW265 MV960 ML223 MT356 MH692 MR222 MU230 MX52 FM691 MD373 MC377 MN976 ME382 MA212 MZ258 MM95 NA264 NR674 NP977 NL31 NZ64 NI505 NE227 NG234 MK389 NO47 PK92 PW680 PS970 PA507 PG675 PY595 PE51 PH63 PL48 PT351 RO40 RW250 KN1869 LC1758 VC1784 WS685 SM378 ST239 SN221 RS381 SC248 SL232 SG65 SK421 SI386 SB677 SO252 ZA27 SS211 ES34 LK94 SD249 SR597 SE46 CH41 TW886 TJ992 TZ255 TH66 TL670 TG228 TO676 TT1868 TN216 TM993 TV688 UG256 UA380 GB44 US1 UY598 UZ998 VU678 VE58 VN84 ZM260 ZW263';
const read = (s: string) => s.split(' ').map((c) => ({ iso: c.slice(0, 2), code: `+${c.slice(2)}` }));

/** All countries with their phone codes. */
export function dialCodes(ar: boolean) {
  const names = new Intl.DisplayNames([ar ? 'ar' : 'en'], { type: 'region' }), named = (s: string) => read(s).map((c) => ({ ...c, name: names.of(c.iso) ?? c.iso }));
  return [...named(FIRST), ...named(REST).sort((a, b) => a.name.localeCompare(b.name, ar ? 'ar' : 'en'))];
}

export function Dial({ id, w, iso, number, onIso, onNumber }: { id: string; w: Words; iso: string; number: string; onIso: (iso: string, code: string) => void; onNumber: (n: string) => void }) {
  const { T, N, ar } = w, [open, setOpen] = useState(false), [find, setFind] = useState(''), box = useAway(open, () => setOpen(false));
  const all = useMemo(() => dialCodes(ar), [ar]);
  const key = find.trim().toLowerCase(), hits = all.filter((c) => !key || c.name.toLowerCase().includes(key) || c.code.includes(key.replace(/^00/, '+')) || c.iso.toLowerCase() === key), now = all.find((c) => c.iso === iso) ?? all[0];
  const pick = (c: typeof now) => { onIso(c.iso, c.code); setOpen(false); setFind(''); document.getElementById(id)?.focus(); };
  return (
    <div className="qs-dialer" ref={box} dir="ltr">
      <button type="button" className="qs-code" aria-expanded={open} aria-label={`${T('Country code', 'رمز الدولة')}: ${now.name} ${now.code}`} title={now.name} onClick={() => setOpen(!open)}>{N(now.code)}<GpmIcon name="down" size={18} /></button>
      <input id={id} type="tel" inputMode="tel" autoComplete="off" value={number} placeholder={N('5X XXX XXXX')} onChange={(e) => onNumber(e.target.value.replace(/[^\d٠-٩ ]/g, ''))} />
      {open && <div className="qs-drop find" dir={ar ? 'rtl' : 'ltr'}>
        <input className="qs-find" autoFocus value={find} placeholder={T('Search country or code', 'ابحث عن دولة أو رمز')} aria-label={T('Search country or code', 'ابحث عن دولة أو رمز')} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (hits[0]) pick(hits[0]); } }} />
        <div className="qs-list">{hits.map((c) => <button type="button" key={c.iso} aria-pressed={c.iso === iso} onClick={() => pick(c)}><span>{c.name}</span><b dir="ltr">{N(c.code)}</b></button>)}{!hits.length && <p>{T('No country found.', 'لا توجد دولة مطابقة.')}</p>}</div>
      </div>}
    </div>
  );
}
