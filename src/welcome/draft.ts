/** The answers of the quick start. The settings show and change the same ones. */
import type { Ai } from './AiSetup';
import { PROVIDERS } from './models';
import { hijriDay, iso } from './words';
import { CTR } from '../screens/contractor/roster';
import { COUNTRIES } from '../screens/site/data';

export interface Person { id: number; name: string; phone: string; role: string; /** Sector, country or camp, as the role asks. */ place: string }
export interface Draft { en: string; ar: string; cr: string; vat: string; city: string; /** Country of the phone code. */ iso: string; phone: string; mail: string; logo: string; people: Person[]; year: number; from: string; to: string; lands: number[]; firms: string[]; limits: Record<string, number>; warn: number; ai: Ai }
export const YEARS = [1448, 1449];
export const season = (y: number) => ({ from: iso(hijriDay(y, 11, 1)), to: iso(hijriDay(y, 12, 20)) });
export const EMPTY: Draft = { en: '', ar: '', cr: '', vat: '', city: '', iso: 'SA', phone: '', mail: '', logo: '', people: [], year: 1448, ...season(1448), lands: COUNTRIES.map((_, i) => i), firms: CTR.map((c) => c.k), limits: { Critical: 24, High: 48, Medium: 72, Low: 72 }, warn: 75, ai: { provider: PROVIDERS[0].id, model: PROVIDERS[0].models[0].id, key: '' } };
/** Stands in for the details that the account does not have yet; marked as a sample on the screen until the user writes over it. */
export const SAMPLE = { cr: '1010000000', vat: '300000000000003', city: 'Makkah', phone: '12 000 0000' };

/** The account only knows the name of the company; the rest is a sample until the backend has it. */
export const filled = (c: { slug: string; name: string }, emblem = ''): Partial<Draft> => ({ ...SAMPLE, en: c.name, ar: c.slug.toLowerCase() === 'emaar' ? 'إعمار' : '', logo: c.slug.toLowerCase() === 'emaar' ? emblem : '' });
