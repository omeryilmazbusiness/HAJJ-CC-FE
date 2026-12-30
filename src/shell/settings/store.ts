/** The settings of the person signed in, kept in this browser. What belongs to the company stands in company.ts. */
import { useSyncExternalStore } from 'react';
import type { Sector } from '../../dc/types';
import type { Ai } from '../../welcome/AiSetup';
import type { HeaderScreen } from '../GpmHeader';

export interface Settings {
  /** Calm shows windows and screens without movement. */
  motion: 'full' | 'calm'; days: boolean; heat: boolean;
  screen: HeaderScreen; sector: Sector; film: boolean; sound: boolean;
  /** Minutes without activity until the sign-out. */
  idle: number;
  /** Channels by event. */
  notify: Record<string, string[]>; quiet: boolean;
  /** The AI that was chosen, without its key. */
  ai?: Omit<Ai, 'key'>;
}
export const DEFAULTS: Settings = {
  motion: 'full', days: true, heat: true, screen: 'main', sector: 'Arafat', film: true, sound: true, idle: 30,
  notify: { critical: ['app', 'sms'], blocked: ['app', 'mail'], review: ['app'], warning: ['app'], daily: ['mail'] }, quiet: true,
};
const KEY = 'hajj360_settings:';
let who = '', now = DEFAULTS;
const heard = new Set<() => void>();

const read = (): Settings => {
  try {
    // Until the end of 2026 the profile photo was kept here; now it belongs to the account.
    const { photo: _, ...kept } = JSON.parse(window.localStorage.getItem(KEY + who) ?? '{}') as Partial<Settings> & { photo?: string };
    return { ...DEFAULTS, ...kept };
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
export const reset = () => change({ ...DEFAULTS, ai: undefined });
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
export const aiKept = (): Ai | undefined => now.ai && { ...now.ai, key: aiKey };
export function keepAi({ key, ...ai }: Ai) { aiKey = key; change({ ai }); }
