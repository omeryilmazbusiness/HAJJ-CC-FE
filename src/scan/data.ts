/** What a scanned QR sticker stands for and what can be reported about it. No sign-in: the token in the link is the permission. */
import { API_BASE_URL } from '../api/base';
import type { components } from '../api/schema';
import { solve } from './proof';
import { KINDS, toReady, type ReadyIssue, type Text } from './ready';

type Api = components['schemas'];
export interface Place { /** As people write it, such as 21/56; empty on the sticker of a region. */ camp: string; tent: string; code: string }
export interface Scan {
  token: string; place: Place;
  /** The thing that carries the sticker; empty on the sticker of a place. */ kind: string;
  /** What stands in the tent, on the sticker of a tent. */ things: readonly string[];
  issues: Readonly<Record<string, readonly ReadyIssue[]>>;
  /** Pilgrims can rate their stay here today. */ rating: boolean;
}
export interface Media { id: number; kind: 'photo' | 'video'; blob: Blob; url: string }
export interface Report {
  /** Made once: sending again after a lost answer never makes a second report. */ id: string;
  kind: string; /** Missing when the issue is a different one. */ issue?: ReadyIssue; media: readonly Media[]; note: string;
}

/** Limits of one report. */
export const MAX_PHOTOS = 3, VIDEO_SECONDS = 10, MAX_NOTE = 500, VIDEO_BYTES = 60 * 2 ** 20;
/** What the backend can check. */
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

/** Why something did not work. */
export class Refused extends Error { constructor(readonly status: number, readonly code: string) { super(code); } }
export function reason(e: unknown): Text {
  const r = e instanceof Refused ? e : undefined;
  if (r?.status === 0) return ['No connection', 'لا يوجد اتصال'];
  if (r?.status === 429) return ['Wait a minute, then try again', 'انتظر دقيقة ثم حاول مرة أخرى'];
  return ['It did not work', 'لم تنجح العملية'];
}

/** What scan.html has already asked for: each answer counts for the first try only. */
declare global { interface Window { scanAhead?: Record<string, Promise<Response> | undefined> } }
function early(url: string): Promise<Response> | undefined { const r = window.scanAhead?.[url]; if (r) delete window.scanAhead![url]; return r; }

async function ask(url: string, init: RequestInit, wait = 15_000): Promise<Response> {
  const r = await (early(url) ?? fetch(url, { ...init, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(wait) })).catch(() => { throw new Refused(0, 'network_error'); });
  if (!r.ok) throw new Refused(r.status, ((await r.json().catch(() => null)) as { code?: string } | null)?.code ?? '');
  return r;
}
async function call<T>(token: string, path = '', method = 'GET', body?: unknown, session?: string): Promise<T> {
  // A POST without headers of its own goes out at once: for any other the browser first asks whether it may, which doubles the time on a slow network.
  const r = await ask(`${API_BASE_URL}/q/${encodeURIComponent(token)}${path}`, { method, headers: { Accept: 'application/json', ...(body !== undefined && (method !== 'POST' || session) && { 'Content-Type': 'application/json' }), ...(session && { 'X-QR-Session': session }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  return (r.status === 204 ? undefined : await r.json()) as T;
}

const BY_CODE = new Map(Object.entries(KINDS).map(([k, x]) => [x.code, k]));
/** What the sticker stands for, or nothing when it is not in use or nothing can be reported with it. */
export async function readScan(token: string): Promise<Scan | undefined> {
  // Both at once: whoever scans waits for the slower one only.
  const [label, ready, rate] = await Promise.all([call<Api['QRResolveResponse']>(token), call<Api['PublicReadyIssueList']>(token, '/ready-issues'), call<Api['PublicRatingState']>(token, '/rating')].map((x) => x.catch((e: unknown) => e))) as [Api['QRResolveResponse'] | Refused, Api['PublicReadyIssueList'] | Refused, Api['PublicRatingState'] | Refused];
  if (label instanceof Refused) { if (label.status === 404 || label.status === 400) return undefined; throw label; }
  if (!label.report.available) return undefined;
  if (ready instanceof Refused) throw ready;
  const issues: Record<string, ReadyIssue[]> = {};
  for (const x of ready.items) (issues[x.item] ??= []).push(toReady(x));
  const kindOf = (code: string) => BY_CODE.get(code) ?? '';
  return {
    // Problems can still be reported when only the rating does not answer.
    token, issues, rating: !(rate instanceof Refused) && rate.open, kind: label.asset ? kindOf(label.asset.local_code.split('-')[0]) : '', things: (label.things ?? []).map((x) => kindOf(x.code)).filter(Boolean),
    place: { camp: label.camp_name ?? '', tent: /-T(\d+)/.exec(label.place_code)?.[1] ?? '', code: label.place_code.split('/')[0] },
  };
}

async function upload(token: string, session: string, blob: Blob): Promise<{ object_key: string }> {
  const at = await call<Api['PublicQRPhotoPresign']>(token, '/upload-intent', 'POST', { content_type: blob.type.split(';')[0], size: blob.size }, session);
  // A video may take a while on a full mobile network.
  await ask(at.upload_url, { method: 'PUT', headers: at.headers, body: blob }, 180_000);
  return { object_key: at.object_key };
}
let ahead: { token: string; until: number; proof: Promise<string> } | undefined;
/** Gets the proof of work for the next report or rating ahead of time, so that one tap still sends at once. */
export function prepareProof(token: string): Promise<string> {
  if (ahead?.token !== token || ahead.until < Date.now()) {
    const mine = ahead = {
      // The backend takes it for ten minutes.
      token, until: Date.now() + 8 * 60_000,
      proof: solve(call<Api['PublicQRChallenge']>(token, '/challenge').then((x) => x.challenge)),
    };
    // Whoever needs it is told; the next one starts anew.
    mine.proof.catch(() => { if (ahead === mine) ahead = undefined; });
  }
  return ahead.proof;
}
/** Opens the way for one report or rating. The backend wants a proof of work for each. */
export async function openSession(token: string): Promise<string> {
  const open = async () => {
    // A backend from before the proof has no challenge, and asks for none.
    const proof = await prepareProof(token).catch((e: unknown) => { if (e instanceof Refused && e.status === 404) return undefined; throw e; });
    ahead = undefined;
    return (await call<Api['PublicQRSession']>(token, '/session', 'POST', proof ? { proof } : {})).session_token;
  };
  let session: string;
  // A proof can run out on the way: a new one decides.
  try { session = await open(); } catch (e) { if (!(e instanceof Refused && e.code === 'qms_proof_failed')) throw e; session = await open(); }
  void prepareProof(token).catch(() => undefined);
  return session;
}
/** Sends the report to those who look after the place. */
export async function sendReport(token: string, x: Report): Promise<void> {
  const session = await openSession(token);
  try {
    const photos = await Promise.all(x.media.map((m) => upload(token, session, m.blob)));
    await call(token, '/issues', 'POST', { session_token: session, id: x.id, description: x.note, photos, ...(x.issue ? { ready_issue_id: x.issue.id } : x.kind && { item: x.kind }) });
  } catch (e) {
    // The first try has arrived, only its answer got lost.
    if (!(e instanceof Refused && e.code === 'qms_issue_exists')) throw e;
  }
}
/** Takes a report back. It answers false when somebody has already started on it. */
export async function withdrawReport(token: string, id: string): Promise<boolean> {
  try { await call(token, `/issues/${id}`, 'DELETE'); } catch (e) {
    if (e instanceof Refused && e.code === 'qms_issue_not_found') return true;
    if (e instanceof Refused && e.code === 'qms_issue_transition_invalid') return false;
    throw e;
  }
  return true;
}

export type Rating = Api['PublicRating'];
const RATED = 'hajj360_rated:', today = () => new Date().toDateString();
/** This phone has rated the place today. The backend keeps nothing about who rates, so only the phone knows. */
export const ratedToday = ({ code }: Place): boolean => { try { return localStorage.getItem(RATED + code) === today(); } catch { return false; } };
/** One pilgrim's rating: `send` can be called again to change it or to say why, as long as the session lasts. */
export function ratingOf(token: string, { code }: Place): { send: (x: Rating) => Promise<void> } {
  let session = '', kept = false;
  return { send: async (x) => {
    session ||= await openSession(token);
    try { await call(token, '/rating', 'PUT', x, session); } catch (e) {
      // A new session would make a second rating, so it is only opened when nothing has arrived yet.
      if (!kept && e instanceof Refused && e.code === 'qms_session_invalid') session = '';
      throw e;
    }
    kept = true;
    try { localStorage.setItem(RATED + code, today()); } catch { /* Private mode: it can be rated again. */ }
  } };
}
