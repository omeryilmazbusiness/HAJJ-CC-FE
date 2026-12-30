/** QR codes in the backend: of places, and of the things in tents, which are made known together with their code. */
import { AuthApiError } from '../auth/types';
import { ASSET_KIND } from './assets';
import { act, create, read } from './client';
import { Refusal } from './problems';

/** `level`: 0 sector, 1 region, 2 camp, 3 tent, 4 a thing in a tent. `code`: as printed, such as ARF-IRQ-C2156-T012/AC-01. */
export interface Wanted { level: number; code: string; name: string }
/** The backend takes this many things in one call. */
const MOST = 500;
const AT_ONCE = 4;

const missing = (code: string) => new Refusal([`${code} is not set up in the system yet.`, `لم يتم إعداد ${code} في النظام بعد.`]);

/** Finds the ids of places by their codes. The tents are asked for camp by camp, and only where they are needed. */
async function places() {
  const [sectors, regions, camps] = await Promise.all([read('/api/v1/sectors'), read('/api/v1/regions', { limit: 200 }), read('/api/v1/camps', { limit: 200 })]);
  const codes = new Map(sectors.items.map((s) => [s.id, s.code])), ids = new Map(sectors.items.map((s) => [s.code, s.id])), asked = new Map<string, Promise<void>>();
  const add = (id: string, code: string) => { codes.set(id, code); ids.set(code, id); };
  for (const r of regions.items) add(r.id, `${codes.get(r.sector_id)}-${r.code}`);
  for (const c of camps.items) add(c.id, `${codes.get(c.region_id)}-C${String(c.number).padStart(2, '0')}`);
  const load = async (camp_id: string) => {
    for (let after: string | undefined; ;) {
      const page = await read('/api/v1/tents', { camp_id, limit: 200, ...(after ? { after } : {}) });
      for (const t of page.items) add(t.id, t.code);
      if (!page.next_cursor) return;
      after = page.next_cursor;
    }
  };
  return async (code: string): Promise<string> => {
    const camp = /^(.+)-T\d+$/.exec(code)?.[1];
    if (camp && !ids.has(code)) {
      const id = ids.get(camp);
      if (!id) throw missing(camp);
      if (!asked.has(camp)) asked.set(camp, load(id));
      await asked.get(camp);
    }
    const id = ids.get(code);
    if (!id) throw missing(code);
    return id;
  };
}

/** All things of one tent in one call. When some are there already, only the others are sent. */
async function things(id: string, list: readonly Wanted[]) {
  const local = (x: Wanted) => x.code.split('/')[1], at = { id };
  const send = (rows: readonly Wanted[]) => create('/api/v1/tents/{id}/assets/import', { assets: rows.map((x) => ({ kind: ASSET_KIND[local(x).split('-')[0] as keyof typeof ASSET_KIND], local_code: local(x), name: x.name })) }, at);
  try { await send(list); } catch (e) {
    if (!(e instanceof AuthApiError) || e.serverCode !== 'site_asset_exists') throw e;
    const there = new Map((await read('/api/v1/tents/{id}/assets', undefined, at)).items.map((a) => [a.local_code, a.id])), rest = list.filter((x) => !there.has(local(x)));
    if (rest.length) await send(rest);
    // A thing whose code was cancelled is still there and gets a new one.
    const known = list.filter((x) => there.has(local(x))), has = await linksOf(known.map((x) => x.code));
    for (const x of known) if (!has.has(x.code)) await create('/api/v1/qr/labels', { purpose: 'asset', subject_id: there.get(local(x))! });
  }
}

/**
 * Creates the codes and reports them step by step, the things of one tent at a time. It stops at the first refusal; what was
 * reported until then exists. A code that is there already counts as created, so it can simply be started again.
 */
export async function createCodes<W extends Wanted>(list: readonly W[], onMade: (made: readonly W[]) => void): Promise<void> {
  const idOf = await places(), steps: W[][] = [], open = new Map<string, W[]>();
  for (const x of list) {
    if (x.level < 4) { steps.push([x]); continue; }
    const tent = x.code.split('/')[0], step = open.get(tent);
    if (step && step.length < MOST) step.push(x); else { const next = [x]; open.set(tent, next); steps.push(next); }
  }
  const make = async (step: W[]) => {
    const [{ level, code }] = step, id = await idOf(code.split('/')[0]);
    if (level === 0) await create('/api/v1/qr/labels', { purpose: 'sector_ops', subject_id: id });
    else if (level === 1) await create('/api/v1/qr/labels', { purpose: 'region_ops', subject_id: id });
    else if (level === 2) await create('/api/v1/qr/labels', { purpose: 'camp_ops', subject_id: id });
    else if (level === 3) await act('/api/v1/tents/{id}/qr/ensure', { id });
    else await things(id, step);
    onMade(step);
  };
  let next = 0, failed = false;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (next < steps.length && !failed) try { await make(steps[next++]); } catch (e) { failed = true; throw e; }
  }));
}

/** Which codes exist, and since which day. */
export const readCodes = async () => new Map((await read('/api/v1/qr/codes')).items.map((x) => [x.code, x.on]));
/** The backend finds this many labels in one call. */
const FOUND = 100;
/** The links that the QRs of these codes hold. */
export async function linksOf(codes: readonly string[]): Promise<Map<string, string>> {
  const parts = Array.from({ length: Math.ceil(codes.length / FOUND) }, (_, i) => codes.slice(i * FOUND, (i + 1) * FOUND));
  const found = await Promise.all(parts.map((code) => read('/api/v1/qr/labels', { code })));
  return new Map(found.flatMap((x) => x.items.map((l) => [l.place_code, l.payload_url] as const)));
}

/** The printed sticker stops working. The place or thing can get a new code afterwards. */
export async function cancelCode(code: string): Promise<void> {
  for (const { id } of (await read('/api/v1/qr/labels', { code: [code] })).items) await act('/api/v1/qr/labels/{id}/revoke', { id });
}

/** The things of a tent that have a code of their own, such as AC-01. */
export const thingsIn = async (id: string) => (await read('/api/v1/tents/{id}/assets', undefined, { id })).items.map((a) => a.local_code);
/** The backend takes this many in one call. */
const GONE = 1000;
/** Takes things out of a tent. Their stickers stop working. */
export async function removeThings(id: string, local_codes: string[]): Promise<void> {
  for (let i = 0; i < local_codes.length; i += GONE) await act('/api/v1/tents/{id}/assets/remove', { id }, { local_codes: local_codes.slice(i, i + GONE) });
}
