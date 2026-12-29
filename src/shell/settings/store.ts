/** The settings of the person signed in. MOCK storage: they are kept in this browser until the backend can keep them. */
import { useSyncExternalStore } from 'react';
import type { Sector } from '../../dc/types';
import type { Draft } from '../../welcome/draft';
import type { HeaderScreen } from '../GpmHeader';

export interface Settings {
  /** Calm shows windows and screens without movement. */
  motion: 'full' | 'calm'; days: boolean; heat: boolean;
  screen: HeaderScreen; sector: Sector; film: boolean; sound: boolean;
  /** Minutes without activity until the sign-out. */
  idle: number;
  /** A small picture as a data URL. */
  photo: string;
  /** Hours in which an issue has to be solved, and the share of them in % after which a warning comes. */
  limits: Record<string, number>; warn: number;
  /** Channels by event. */
  notify: Record<string, string[]>; quiet: boolean;
  /** Answers of the quick start, without the key of the AI. */
  setup: Partial<Draft>;
}
export const DEFAULTS: Settings = {
  motion: 'full', days: true, heat: true, screen: 'main', sector: 'Arafat', film: true, sound: true, idle: 30, photo: '',
  limits: { Critical: 24, High: 48, Medium: 72, Low: 72 }, warn: 75,
  notify: { critical: ['app', 'sms'], blocked: ['app', 'mail'], review: ['app'], warning: ['app'], daily: ['mail'] }, quiet: true, setup: {},
};
const KEY = 'hajj360_settings:';
let who = '', now = DEFAULTS;
const heard = new Set<() => void>();

const read = (): Settings => {
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEY + who) ?? '{}') as Partial<Settings>;
    return { ...DEFAULTS, ...kept, limits: { ...DEFAULTS.limits, ...kept.limits } };
  } catch { return DEFAULTS; }
};
const show = (next: Settings) => { now = next; document.documentElement.toggleAttribute('data-calm', next.motion === 'calm'); };

export const settings = () => now;
/** Loads the settings of this person. */
export function openSettings(id: string) { who = id; show(read()); }
export function change(part: Partial<Settings>) {
  show({ ...now, ...part });
  try { window.localStorage.setItem(KEY + who, JSON.stringify(now)); } catch { /* they last until the page closes */ }
  heard.forEach((f) => f());
}
export const reset = () => change(DEFAULTS);
export const onSettings = (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; };
export const useSettings = () => useSyncExternalStore(onSettings, settings);
// Another tab of the same person has changed something.
window.addEventListener('storage', (e) => { if (e.key === KEY + who) { show(read()); heard.forEach((f) => f()); } });

/** The person wants no movement, by these settings or by those of the computer. */
export const still = () => now.motion === 'calm' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The key of the AI stays in the memory of the page. */
let aiKey = '';
export const keyOfAi = () => aiKey;
export const setKeyOfAi = (key: string) => { aiKey = key; };
export function setupKept(): Partial<Draft> {
  const { setup, limits, warn } = now;
  return { ...setup, limits, warn, ...(setup.ai && { ai: { ...setup.ai, key: aiKey } }) };
}
export function keepSetup({ logo: _logo, limits, warn, ai, ...rest }: Draft) {
  aiKey = ai.key;
  change({ limits, warn, setup: { ...rest, ai: { ...ai, key: '' } } });
}
