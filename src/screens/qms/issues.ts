/**
 * QMS issues as the GPM sees them, read from the backend. The camp manager solves an issue and sends it in for review; what
 * they cannot solve is blocked and goes one level up, to the supervisor, the general manager and at last the GPM.
 */
import { useSyncExternalStore } from 'react';
import { act, readAll } from '../../api/client';
import type { components } from '../../api/schema';
import { KINDS } from '../../scan/ready';
import type { IconName } from '../../shell/icons';

/** English, Arabic */
export type Text = readonly [string, string];
/** Open: nobody has sent work in yet. Awaiting: in review with the GPM. Returned: back with the camp manager. */
export type Status = 'open' | 'awaiting' | 'blocked' | 'approved' | 'returned' | 'rejected';
export type Priority = 'critical' | 'high' | 'medium';
type Api = components['schemas']['QMSIssue'];
export type Action = 'reported' | Api['log'][number]['action'];
/** Who works on an issue, from the camp up to the GPM. */
export type Role = Api['log'][number]['by_role'];
export interface Shot { id: string; url: string; video: boolean }

export interface LogEntry {
  id: string; action: Action; at: number; by: Text;
  /** Missing for the report, which anybody can send. */
  role?: Role;
  /** Number of the submission that this entry sends or decides on. */
  round?: number;
  note?: Text;
}

export type Contractor = NonNullable<Api['contractor']>;
export interface Issue {
  id: string;
  /** As people say it: QMS-0012. */
  no: string;
  title: Text;
  category: Text;
  priority: Priority;
  /** "Arafat" or "Mina", as the maps know the sector; empty for another one. */
  zone: string;
  country: Text;
  /** The ids of its place, as far down as it goes. */
  at: { sector: string; region: string; camp: string };
  /** As people write it, such as 21/56; empty when the issue is about a region. */
  camp: string;
  /** 0 when the issue is not in a tent. */
  tent: number;
  /** The reported thing, a key of KINDS, or empty. */
  item: string;
  icon: IconName;
  /** Who holds the part of the tent that the thing belongs to. */
  contractor?: Contractor;
  /** What the report says in words, if anything. */
  report?: Text;
  before: readonly Shot[];
  /** Taken after the work, from the newest submission. */
  after: readonly Shot[];
  status: Status;
  /** Who a blocked issue waits for. */
  heldBy: Role | '';
  reported: number;
  /** How many times the same problem was reported. */
  reports: number;
  /** Oldest first. */
  log: readonly LogEntry[];
  /** Only on the maps: the other open issues of the same tent. */
  others?: readonly Issue[];
}

/** The thing to the line of the equipment list of a tent. */
export const LINE: Record<string, string> = {
  ac_unit: 'ac', water_point: 'water_dispenser', power_socket: 'sockets_220v_usb', ceiling_light: 'led_panels_600', fire_extinguisher: 'fire_extinguishers', smoke_detector: 'smoke_detectors',
  bunk_bed: 'bunk_beds', sofa_bed: 'sofa_beds', bedding: 'pillow_blanket_sets', carpet: 'carpet_m2', shoe_shelf: 'shoe_shelf_pairs', fan: 'electric_fans', screen: 'screen_65in', speaker: 'speakers',
  mosquito_trap: 'mosquito_traps', small_bin: 'bins_10l', large_bin: 'bins_50l', door: 'door', tent_cover: 'shell', cooker: 'cook', toilet: 'wc_cabins', shower: 'showers', basin: 'basins', fridge: 'fridge',
};
const CATEGORY: Record<string, Text> = {
  hvac: ['HVAC', 'التكييف'], plumbing: ['Plumbing', 'السباكة'], electrical: ['Electrical', 'الكهرباء'], lighting: ['Lighting', 'الإضاءة'], safety: ['Fire safety', 'السلامة من الحريق'],
  furnishing: ['Furnishing', 'الأثاث'], cleanliness: ['Cleaning', 'النظافة'], structure: ['Structure', 'الهياكل'], other: ['Other', 'أخرى'],
};
/** The category of a thing, until a person has classified the issue. */
const USUAL: Record<string, string> = {
  ac_unit: 'hvac', fan: 'hvac', water_point: 'plumbing', toilet: 'plumbing', shower: 'plumbing', basin: 'plumbing', power_socket: 'electrical', screen: 'electrical', speaker: 'electrical', cooker: 'electrical', fridge: 'electrical', mosquito_trap: 'electrical',
  ceiling_light: 'lighting', fire_extinguisher: 'safety', smoke_detector: 'safety', bunk_bed: 'furnishing', sofa_bed: 'furnishing', bedding: 'furnishing', carpet: 'furnishing', shoe_shelf: 'furnishing', small_bin: 'cleanliness', large_bin: 'cleanliness', door: 'structure', tent_cover: 'structure',
};
const STATUS: Record<Exclude<Api['status'], 'pending_verification'>, Status> = { suspicious: 'open', open: 'open', acknowledged: 'open', in_progress: 'open', blocked: 'blocked', resolved: 'awaiting', closed: 'approved', rejected: 'rejected' };
const ZONE: Record<string, string> = { ARF: 'Arafat', MNA: 'Mina' };
const arabic = new Intl.DisplayNames('ar', { type: 'region', fallback: 'none' });
const countryOf = (code: string, name: string): Text => { let ar: string | undefined; try { ar = arabic.of(code); } catch { /* not a country */ } return [name, ar ?? name]; };
const same = (s: string): Text => [s, s];

/** Links to pictures are signed anew with every answer. The first one is kept while it works, so that no picture loads twice. */
const links = new Map<string, { url: string; till: number }>();
const KEEP = 10 * 60_000;
function linkOf(id: string, url: string) {
  const old = links.get(id);
  if (old && old.till > Date.now()) return old.url;
  links.set(id, { url, till: Date.now() + KEEP });
  return url;
}

/** `undefined` for a report whose pictures are still being checked. */
export function toIssue(x: Api): Issue | undefined {
  if (x.status === 'pending_verification') return undefined;
  const kind = KINDS[x.item], shots = (round: number) => x.attachments.filter((a) => a.round === round && a.url).map((a) => ({ id: a.id, url: linkOf(a.id, a.url), video: a.content_type.startsWith('video/') }));
  const rounds = x.log.filter((e) => e.action === 'submitted').length, last = x.log.at(-1)?.action;
  // A report with a picture has no name of its own, only its code.
  const title: Text = x.title_ar ? [x.title, x.title_ar] : !x.title.startsWith('Report · ') ? same(x.title) : kind ? [`${kind.name[0]}: other issue`, `${kind.name[1]}: مشكلة أخرى`] : ['Issue with a photo', 'مشكلة بصورة'];
  return {
    id: x.id, no: `QMS-${String(x.number).padStart(4, '0')}`, title, item: x.item, icon: kind?.icon ?? 'issue',
    category: CATEGORY[x.category || USUAL[x.item]] ?? CATEGORY.other, priority: x.effective_severity === 'critical' || x.effective_severity === 'high' ? x.effective_severity : 'medium',
    zone: ZONE[x.place_code.split('-')[0]] ?? '', country: countryOf(x.country_code, x.region_name), at: { sector: x.sector_id ?? '', region: x.region_id ?? '', camp: x.camp_id ?? '' }, camp: x.camp_name, tent: x.tent_number ?? 0,
    contractor: x.contractor ?? undefined, report: x.description ? same(x.description) : undefined,
    before: shots(0), after: rounds ? shots(rounds) : [],
    status: last === 'returned' ? 'returned' : STATUS[x.status], heldBy: x.held_by, reported: Date.parse(x.created_at), reports: x.reports,
    log: [
      { id: 'reported', action: 'reported', at: Date.parse(x.created_at), by: x.source === 'qr_public' ? ['QR code', 'رمز QR'] : ['Field team', 'الفريق الميداني'], note: x.description ? same(x.description) : undefined },
      ...x.log.map((e): LogEntry => ({ id: e.id, action: e.action, at: Date.parse(e.created_at), by: same(e.by_name), role: e.by_role, round: e.round || undefined, note: e.note ? same(e.note) : undefined })),
    ],
  };
}

/* ---------- read once, then only what has changed ---------- */
export interface Board { state: 'loading' | 'ready' | 'failed'; issues: readonly Issue[] }
const EVERY = 30_000, /** Longer away than this: everything is read again, which also drops what was taken back. */ FRESH = 5 * 60_000, OVERLAP = 10_000;
let board: Board = { state: 'loading', issues: [] }, whole = 0, newest = '', asking: Promise<void> | undefined;
const known = new Map<string, Issue>(), listeners = new Set<() => void>();
const tell = (next: Board) => { board = next; listeners.forEach((f) => f()); };
function take(rows: readonly Api[]) {
  for (const x of rows) {
    const issue = toIssue(x);
    if (issue) known.set(x.id, issue);
    if (x.updated_at > newest) newest = x.updated_at;
  }
  tell({ state: 'ready', issues: [...known.values()] });
}

async function ask() {
  const all = Date.now() - whole > FRESH, from = Date.now();
  try {
    const rows = await readAll('/api/v1/qms/issues', all || !newest ? {} : { changed_since: new Date(Date.parse(newest) - OVERLAP).toISOString() });
    if (all) { known.clear(); newest = ''; whole = from; }
    if (all || rows.some((x) => JSON.stringify(toIssue(x)) !== JSON.stringify(known.get(x.id)))) take(rows);
  } catch { if (!whole) tell({ ...board, state: 'failed' }); }
}
/** Reads what is new. Whoever asks meanwhile gets the same answer. */
export const refresh = (): Promise<void> => (asking ??= ask().finally(() => { asking = undefined; }));
/** Another account sees other issues. */
export function forget() { known.clear(); links.clear(); whole = 0; newest = ''; board = { state: 'loading', issues: [] }; }

let timer = 0;
const turn = () => { if (!document.hidden) void refresh(); };
function subscribe(f: () => void) {
  if (!listeners.size) { timer = window.setInterval(turn, EVERY); document.addEventListener('visibilitychange', turn); void refresh(); }
  listeners.add(f);
  return () => { listeners.delete(f); if (!listeners.size) { window.clearInterval(timer); document.removeEventListener('visibilitychange', turn); } };
}
export const useBoard = (): Board => useSyncExternalStore(subscribe, () => board);
export const useIssues = (): readonly Issue[] => useBoard().issues;

export const isOpen = (issue: Issue) => issue.status !== 'approved' && issue.status !== 'rejected';
export const lastOf = (issue: Issue, action: Action) => issue.log.filter((e) => e.action === action).at(-1);
/** How many times the issue has been submitted for approval. */
export const roundOf = (issue: Issue) => lastOf(issue, 'submitted')?.round ?? 0;

/** Records the GPM's decision. An issue in review can be completed or sent back; a blocked one goes back to the camp manager with the solution. */
export async function decide(id: string, action: 'approved' | 'returned', note: string): Promise<void> {
  try { take([await act(action === 'approved' ? '/api/v1/qms/issues/{id}/approve' : '/api/v1/qms/issues/{id}/return', { id }, { note: note.trim() })]); } catch (e) {
    // Somebody else was faster, or a first try has arrived: show how it stands now.
    void refresh();
    throw e;
  }
}
