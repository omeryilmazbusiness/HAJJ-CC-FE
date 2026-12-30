/** The company, its season and its time limits: one record in the backend for the quick start, the settings and the dashboards. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { act, create, read, update } from '../../api/client';
import { Refusal, explain } from '../../api/problems';
import { hijriDay, iso } from '../../welcome/words';

export interface Company {
  en: string; ar: string; cr: string; vat: string; city: string; /** Country of the phone code. */ iso: string; phone: string; /** A picture as a data URL. */ logo: string;
  /** Hours in which an issue has to be solved, and the share of them in % after which a warning is due. */
  limits: Record<string, number>; warn: number;
  /** Year of the Hajj by the Hijri calendar, with the first and the last day of the season. */
  year: number; from: string; to: string;
}
export interface Known { state: 'loading' | 'ready' | 'failed'; company: Company; /** Somebody has saved the company before. */ saved: boolean; /** The season exists, so its year stands. */ planned: boolean; /** It has been started. */ active: boolean; /** Every season so far is closed. */ over: boolean; /** The first year that can still be prepared. */ first: number }

export const season = (y: number) => ({ from: iso(hijriDay(y, 11, 1)), to: iso(hijriDay(y, 12, 20)) });
/** The Hajj of 1448 is in 2027. It holds until the 2060s, when two of them fall into one year. */
const TURN = 579;
export const UNKNOWN: Company = { en: '', ar: '', cr: '', vat: '', city: '', iso: 'SA', phone: '', logo: '', limits: { Critical: 24, High: 48, Medium: 72, Low: 72 }, warn: 75, year: 1448, ...season(1448) };

/** What cannot be saved. */
export const wrongs = (c: Company) => ({ en: c.en.trim().length < 2, cr: !/^(\d{10})?$/.test(c.cr), vat: !/^(3\d{13}3)?$/.test(c.vat), to: c.to < c.from });
export const valid = (c: Company) => !Object.values(wrongs(c)).some(Boolean);

type Season = Awaited<ReturnType<typeof seasons>>[number];
const seasons = async () => (await read('/api/v1/seasons')).items;
/** The one that is worked on, as everywhere: the active one, before that the first one planned. */
const current = (all: readonly Season[]) => all.find((s) => s.status === 'active') ?? all.filter((s) => s.status === 'planned').sort((a, b) => a.year - b.year)[0];

const START: Known = { state: 'loading', company: UNKNOWN, saved: false, planned: false, active: false, over: false, first: UNKNOWN.year };
let known = START, now: Season | undefined, asking: Promise<void> | undefined;
const listeners = new Set<() => void>();
const tell = (next: Known) => { known = next; listeners.forEach((f) => f()); };
type Api = Awaited<ReturnType<typeof ours>>;
const ours = () => read('/api/v1/company');
const toCompany = (c: Api, s: Season | undefined, first: number): Company => ({
  en: c.name, ar: c.name_ar, cr: c.registration_no, vat: c.vat_no, city: c.city, iso: c.phone_country, phone: c.phone, logo: c.logo,
  limits: { Critical: c.issue_hours.critical, High: c.issue_hours.high, Medium: c.issue_hours.medium, Low: c.issue_hours.low }, warn: c.warn_percent,
  ...(s ? { year: s.year - TURN, from: s.starts_on, to: s.ends_on } : { year: first, ...season(first) }),
});
/** Where the company stands between two seasons. */
const stage = (all: readonly Season[]) => {
  const closed = all.filter((s) => s.status === 'closed').map((s) => s.year - TURN);
  return { planned: !!now, active: now?.status === 'active', over: !now && !!closed.length, first: Math.max(UNKNOWN.year, ...closed.map((y) => y + 1)) };
};

export const refresh = (): Promise<void> => (asking ??= Promise.all([ours(), seasons()]).then(([c, all]) => { now = current(all); const at = stage(all); tell({ state: 'ready', company: toCompany(c, now, at.first), saved: !!c.updated_at, ...at }); },
  () => { if (known.state !== 'ready') tell({ ...known, state: 'failed' }); }).finally(() => { asking = undefined; }));
/** Another account may belong to another company. */
export const forget = () => { known = START; now = undefined; };
function subscribe(f: () => void) {
  listeners.add(f); if (known.state !== 'ready') void refresh();
  return () => { listeners.delete(f); };
}
/** For drawing code that is not a hook; whoever calls it stands inside a screen that uses the hook. */
export const companyNow = () => known.company;
export const useCompany = (): Known => useSyncExternalStore(subscribe, () => known);

/** Saves what differs from the backend, and prepares the season when there is none. After a closed one, a form that saves by itself must not do that (`prepare`). */
export async function saveCompany(next: Company, prepare = true): Promise<void> {
  if (known.state !== 'ready') await refresh();
  // Without knowing what stands there, saving could write over it.
  if (known.state !== 'ready') throw new Refusal(['The company could not be loaded. Try again.', 'تعذّر تحميل بيانات الشركة. حاول مرة أخرى.']);
  const was = known.company, differs = (keys: (keyof Company)[]) => keys.some((k) => JSON.stringify(was[k]) !== JSON.stringify(next[k]));
  if (now ? differs(['from', 'to']) : prepare || !known.over) {
    const dates = { starts_on: next.from, ends_on: next.to };
    now = now ? await update('/api/v1/seasons/{id}', { name: now.name, phase: now.phase, ...dates }, { id: now.id }) : await create('/api/v1/seasons', { year: next.year + TURN, name: `Hajj ${next.year + TURN}`, phase: 'pre', ...dates });
    tell({ ...known, planned: true, over: false, company: { ...known.company, year: now.year - TURN, from: now.starts_on, to: now.ends_on } });
  }
  if (!known.saved || differs(['en', 'ar', 'cr', 'vat', 'city', 'iso', 'phone', 'logo', 'limits', 'warn'])) {
    const c = await update('/api/v1/company', {
      name: next.en, name_ar: next.ar, registration_no: next.cr, vat_no: next.vat, city: next.city, phone_country: next.iso, phone: next.phone, logo: next.logo,
      issue_hours: { critical: next.limits.Critical, high: next.limits.High, medium: next.limits.Medium, low: next.limits.Low }, warn_percent: next.warn,
    }, {});
    tell({ ...known, saved: true, company: toCompany(c, now, known.first) });
  }
}

/** Starts the season that is planned, or closes the one that runs. Neither can be taken back. */
export async function moveSeason(to: 'activate' | 'close'): Promise<void> {
  if (!now) return;
  await act(to === 'close' ? '/api/v1/seasons/{id}/close' : '/api/v1/seasons/{id}/activate', { id: now.id });
  await asking; await refresh();
}

const PAUSE = 700;
/** For a form that saves by itself, shortly after the last key and only what is complete. */
export function useCompanyForm() {
  const { state, company, planned, active, over } = useCompany(), [mine, setMine] = useState<Partial<Company>>({}), [said, setSaid] = useState<'' | 'saving' | 'saved' | readonly [string, string]>('');
  const form = { ...company, ...mine }, due = useRef<(() => void) | undefined>(undefined);
  const set = (part: Partial<Company>) => { setSaid(''); setMine((was) => ({ ...was, ...part })); };
  useEffect(() => {
    if (state !== 'ready' || !Object.keys(mine).length || !valid(form)) { due.current = undefined; return; }
    const go = () => {
      due.current = undefined; setSaid('saving');
      saveCompany(form, false).then(() => { setSaid('saved'); setMine((was) => (was === mine ? {} : was)); }, (e: unknown) => setSaid(explain(e)));
    };
    due.current = go;
    const t = window.setTimeout(go, PAUSE);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, state]);
  // Whoever leaves the form at once still gets it saved.
  useEffect(() => () => due.current?.(), []);
  return { state, form, set, said, planned, active, over };
}
