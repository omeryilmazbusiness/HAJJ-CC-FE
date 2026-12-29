import { hijriDay } from '../welcome/words';

/** The day at Arafat of the next Hajj, by the Umm al-Qura calendar. */
export const HAJJ: Date = (() => {
  const now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()), year = Math.floor((now.getFullYear() - 621.5) / .970224);
  return [year - 1, year, year + 1, year + 2].map((y) => hijriDay(y, 12, 9)).find((d) => d.getTime() >= today)!;
})();
