/** The answers of the quick start. Company, season and time limits are the record that the settings show and change too. */
import type { Company } from '../shell/settings/company';
import type { RoleKey } from '../api/users';
import type { Ai } from './AiSetup';
import { PROVIDERS } from './models';

/** Somebody added here. The account exists from that moment on. */
export interface Person {
  id: string; name: string; role: RoleKey; /** The place in words. */ place: string; /** Shown once. */ password: string;
  /** Where the map shows the person: sector 0 or 1, and the camp of the catalogue or -1. */
  spot: { sector: number; camp: number };
}
export interface Draft extends Company { people: Person[]; ai: Ai }
/** The seasons that can be prepared: the first one that is not closed, and the next. */
export const yearsFrom = (first: number) => [first, first + 1];
export const NO_AI: Ai = { provider: PROVIDERS[0].id, model: PROVIDERS[0].models[0].id, key: '' };
