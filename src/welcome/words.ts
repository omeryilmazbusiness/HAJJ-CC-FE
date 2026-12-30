export type Text = readonly [string, string];
/** Days of the Hajj by the Umm al-Qura calendar. */
const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
export function hijriDay(year: number, month: number, day: number): Date {
  for (let t = Date.UTC(Math.floor(year * .970224 + 621.5) - 1, 0, 1), i = 0; i < 900; i++, t += 864e5) { const p = Object.fromEntries(hijri.formatToParts(t).map((x) => [x.type, x.value])); if (parseInt(p.year) === year && +p.month === month && +p.day === day) return new Date(t); }
  return new Date(NaN);
}
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const daysTo = (d: Date) => Math.max(0, Math.ceil((d.getTime() - Date.now()) / 864e5));

/** Digits typed on an Arabic keyboard, as the backend wants them. */
export const latin = (s: string) => s.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x)));
