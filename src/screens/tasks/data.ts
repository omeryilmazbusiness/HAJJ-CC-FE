/** Tasks and people of Task Management, read from the backend and kept up to date while the screen is open. */
import { useSyncExternalStore } from 'react';
import { readAll } from '../../api/client';
import { SECTOR_CODE } from '../../api/places';
import type { components } from '../../api/schema';
import { PRIORITY, PROGRAM, type Priority, type Program } from '../../api/tasks';
import { roleOf, type RoleKey } from '../../api/users';
import { readPlaces, type Places } from '../../api/world';
import { onChanged } from '../../shell/control/ask';
import type { Issue } from '../qms/issues';

type Api = components['schemas']['Task'];
type Account = Awaited<ReturnType<typeof accounts>>[number];
const accounts = () => readAll('/api/v1/users');
const keyOf = <K extends string>(o: Readonly<Record<K, string>>, v: string) => (Object.keys(o) as K[]).find((k) => o[k] === v);

/** From the top down. */
export const RANKS = ['gpm', 'gm', 'sup', 'cm', 'am'] as const;
export type Rank = 'gpm' | RoleKey;
export interface Place { sector: string; region: string; camp: string; tent: string }

export interface Person {
  id: string; name: string; g: Rank; phone: string; email: string; photo: string;
  /** Whether the person may sign in. */
  on: boolean;
  at: Place;
  /** Works in more places than one, such as an Amir who leads several tents. */
  several: boolean;
  /** Arafat, Mina or both. */
  zone: string; region: string; scope: string;
  /** Id of the person one step up who covers this place; empty at the top. */
  boss: string;
  depth: number; kids: number;
}

export type Status = 'Blocked' | 'In Progress' | 'Opened' | 'Done';
export interface Task {
  id: string;
  /** As people say it: T-0012. */
  no: string;
  title: string; desc: string; trk: Program; prio: Priority; st: Status;
  sector: string; place: string; at: Place;
  /** Id of the person, or empty. */
  who: string;
  units: number;
  /** Places that were sent in and wait to be checked. */
  ready: number;
  /** Percent of the places that are done and checked. */
  pr: number;
  made: number; due: number; finished: number;
  /** Changes with every step. */
  version: string;
}

export interface Work { state: 'loading' | 'ready' | 'failed'; tasks: readonly Task[]; /** As a tree: everybody stands after their manager. */ people: readonly Person[]; places: Places }
const NOWHERE: Places = { sectors: [], regions: [], camps: [], tents: [] };
const pad = (n: number) => String(n).padStart(3, '0');

/** Names of places by their ids. */
export function namesOf(p: Places) {
  const sector = new Map(p.sectors.map((s) => [s.id, Object.keys(SECTOR_CODE).find((k) => SECTOR_CODE[k] === s.code) ?? s.name]));
  const region = new Map(p.regions.map((r) => [r.id, r.name])), camp = new Map(p.camps.map((c) => [c.id, c.name])), tent = new Map(p.tents.map((t) => [t.id, pad(t.number)]));
  return {
    sector: (id: string) => sector.get(id) ?? '', region: (id: string) => region.get(id) ?? '',
    camp: (id: string) => (camp.has(id) ? `Camp ${camp.get(id)}` : ''), tent: (id: string) => tent.get(id) ?? '',
    /** The place without its sector. */
    of(at: Place) { return at.tent ? `${this.camp(at.camp)} · Tent ${this.tent(at.tent)}` : at.camp ? this.camp(at.camp) : at.region ? this.region(at.region) : at.sector ? `All of ${this.sector(at.sector)}` : 'All places'; },
  };
}
export const placeOf = (x: { sector_id?: string | null; region_id?: string | null; camp_id?: string | null; tent_id?: string | null }): Place => ({ sector: x.sector_id ?? '', region: x.region_id ?? '', camp: x.camp_id ?? '', tent: x.tent_id ?? '' });

function toTask(x: Api, names: ReturnType<typeof namesOf>): Task | undefined {
  const trk = keyOf(PROGRAM, x.program);
  // Announcements have a screen of their own, and a cancelled task is gone.
  if (!trk || x.status === 'cancelled') return undefined;
  const at = placeOf(x), rest = x.units_total - x.units_done;
  return {
    id: x.id, no: `T-${String(x.number).padStart(4, '0')}`, title: x.title, desc: x.description, trk, prio: keyOf(PRIORITY, x.priority) ?? 'Medium',
    st: x.status === 'done' ? 'Done' : rest > 0 && x.units_blocked >= rest ? 'Blocked' : x.status === 'open' ? 'Opened' : 'In Progress',
    sector: names.sector(at.sector), place: names.of(at), at, who: x.assignee_id ?? '', units: x.units_total, ready: x.units_ready, pr: x.progress_percent,
    made: Date.parse(x.created_at), due: x.breach_at ? Date.parse(x.breach_at) : 0, finished: x.completed_at ? Date.parse(x.completed_at) : 0, version: x.updated_at,
  };
}

const rankOf = (role: string): Rank | undefined => (role === 'GPM' ? 'gpm' : roleOf(role));
/** Whether somebody of this rank at `a` is responsible for the place `b`. */
const covers = (g: Rank, a: Place, b: Place) => g === 'gpm' || (g === 'gm' ? a.sector === b.sector : g === 'sup' ? a.region === b.region : g === 'cm' ? a.camp === b.camp : a.tent === b.tent);

/** The people of the operation. The accounts of the head office and those who were deleted work nowhere. */
export function toPeople(users: readonly Account[], names: ReturnType<typeof namesOf>): Person[] {
  const all = users.flatMap((u): Person[] => {
    const work = u.assignments.filter((a) => rankOf(a.role_name)).sort((a, b) => RANKS.indexOf(rankOf(a.role_name)!) - RANKS.indexOf(rankOf(b.role_name)!)), first = work[0];
    if (!first) return [];
    const g = rankOf(first.role_name)!, at = placeOf(first), same = work.filter((a) => a.role_name === first.role_name && a.camp_id === first.camp_id);
    const scope = g === 'gpm' ? 'All camps' : g === 'gm' ? 'All regions' : g === 'sup' ? names.region(at.region)
      : g === 'cm' ? names.camp(at.camp) : `${names.camp(at.camp)} · ${same.length > 1 ? 'Tents' : 'Tent'} ${same.map((a) => names.tent(a.tent_id ?? '')).sort().join(', ')}`;
    return [{ id: u.id, name: u.full_name, g, phone: u.phone ?? '', email: u.email ?? '', photo: u.photo_url ?? '', on: u.status !== 'disabled', at, several: work.length > 1, zone: g === 'gpm' ? 'Arafat & Mina' : names.sector(at.sector), region: at.region ? names.region(at.region) : 'All regions', scope, boss: '', depth: 0, kids: 0 }];
  }).sort((a, b) => a.zone.localeCompare(b.zone) || a.region.localeCompare(b.region) || a.scope.localeCompare(b.scope, 'en', { numeric: true }) || a.name.localeCompare(b.name));
  for (const p of all) for (let i = RANKS.indexOf(p.g) - 1; i >= 0 && !p.boss; i--) {
    const up = all.filter((x) => x.g === RANKS[i] && covers(x.g, x.at, p.at));
    p.boss = (up.find((x) => x.on) ?? up[0])?.id ?? '';
  }
  const out: Person[] = [];
  const walk = (boss: string, depth: number) => { for (const p of all.filter((x) => x.boss === boss).sort((a, b) => RANKS.indexOf(a.g) - RANKS.indexOf(b.g))) { p.depth = depth; p.kids = all.filter((x) => x.boss === p.id).length; out.push(p); walk(p.id, depth + 1); } };
  walk('', 0);
  return out;
}

const HOLDER: Record<string, Rank> = { manager: 'cm', region_supervisor: 'sup', sector_gm: 'gm', gpm: 'gpm' };
/** The open issues that wait for this person: a new or returned one for the camp manager, a blocked one for the level it has reached, finished work for the GPM. */
export const waitingFor = (p: Person, issues: readonly Issue[]) => issues.filter((x) => {
  const g = x.status === 'awaiting' ? 'gpm' : x.status === 'blocked' ? HOLDER[x.heldBy] : x.status === 'open' || x.status === 'returned' ? 'cm' : undefined;
  return g === p.g && covers(g, p.at, { ...x.at, tent: '' });
});

/* ---------- read once, then only what has changed ---------- */
const EVERY = 30_000, /** After this, everything is read again: people, places and what has disappeared. */ FRESH = 5 * 60_000, OVERLAP = 10_000;
let work: Work = { state: 'loading', tasks: [], people: [], places: NOWHERE }, whole = 0, newest = '', asking: Promise<void> | undefined, again = false;
const known = new Map<string, Api>(), listeners = new Set<() => void>();
const tell = (next: Work) => { work = next; listeners.forEach((f) => f()); };

async function ask(all: boolean) {
  try {
    const [rows, base] = await Promise.all([
      readAll('/api/v1/tasks', all ? {} : { changed_since: new Date(Date.parse(newest) - OVERLAP).toISOString() }), all ? Promise.all([readPlaces(), accounts()]) : undefined,
    ]);
    if (all) { known.clear(); whole = Date.now(); newest = ''; }
    const news = rows.filter((x) => known.get(x.id)?.updated_at !== x.updated_at);
    for (const x of rows) { known.set(x.id, x); if (x.updated_at > newest) newest = x.updated_at; }
    if (!base && !news.length) return;
    const places = base?.[0] ?? work.places, names = namesOf(places);
    tell({ state: 'ready', places, people: base ? toPeople(base[1], names) : work.people, tasks: [...known.values()].flatMap((x) => toTask(x, names) ?? []) });
  } catch { if (!whole) tell({ ...work, state: 'failed' }); }
}
/** Reads what is new, or with `all` everything. When something was changed while an answer was on its way, it is asked for once more. */
export function refresh(all = false): Promise<void> {
  if (asking) { again ||= all; return asking; }
  return (asking = (async () => { for (let full = all; ; full = true) { again = false; await ask(full || !newest || Date.now() - whole > FRESH); if (!again) return; } })().finally(() => { asking = undefined; }));
}
/** Another account sees other tasks. */
export function forget() { known.clear(); whole = 0; newest = ''; work = { state: 'loading', tasks: [], people: [], places: NOWHERE }; }

let timer = 0, off = () => {};
const turn = () => { if (!document.hidden) void refresh(); };
function subscribe(f: () => void) {
  if (!listeners.size) { timer = window.setInterval(turn, EVERY); document.addEventListener('visibilitychange', turn); off = onChanged(() => void refresh(true)); void refresh(); }
  listeners.add(f);
  return () => { listeners.delete(f); if (!listeners.size) { window.clearInterval(timer); document.removeEventListener('visibilitychange', turn); off(); } };
}
export const useWork = (): Work => useSyncExternalStore(subscribe, () => work);
