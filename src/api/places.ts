/** Sectors, regions, camps and tents in the backend. */
import { create, read } from './client';
import { alpha3 } from './countries';
import { Refusal } from './problems';

/** Place codes of the two sectors, the first part of every QR code. */
const SECTOR_CODE: Record<string, string> = { Arafat: 'ARF', Mina: 'MNA' };

async function sectorId(name: string): Promise<string> {
  const found = (await read('/api/v1/sectors')).items.find((s) => s.code === SECTOR_CODE[name]);
  if (!found) throw new Refusal([`${name} is not set up in the system yet.`, `لم يتم إعداد قطاع ${name === 'Mina' ? 'منى' : 'عرفات'} في النظام بعد.`]);
  return found.id;
}

/** A sector has far fewer regions than one page holds. */
async function regionId(sector: string, country: string, name: string): Promise<string> {
  const found = (await read('/api/v1/regions', { sector_id: await sectorId(sector), limit: 200 })).items.find((r) => r.country_code === country);
  if (!found) throw new Refusal([`The region ${name} is not set up in the system yet.`, `لم يتم إعداد هذه المنطقة في النظام بعد: ${name}.`]);
  return found.id;
}

/** The season that is worked on: the active one, before that the first one planned. */
async function seasonId(): Promise<string> {
  const all = (await read('/api/v1/seasons')).items, found = all.find((s) => s.status === 'active') ?? all.filter((s) => s.status === 'planned').sort((a, b) => a.year - b.year)[0];
  if (!found) throw new Refusal(['There is no open season in the system yet.', 'لا يوجد موسم مفتوح في النظام بعد.']);
  return found.id;
}

/** `country` is the two-letter code that the person types; the place code has three letters, as on the stickers (ARF-IRQ). */
export async function createRegion(r: { sector: string; name: string; country: string }) {
  const code = alpha3(r.country);
  if (!code) throw new Refusal([`There is no country with the code ${r.country}.`, `لا توجد دولة بالرمز ${r.country}.`]);
  return create('/api/v1/regions', { sector_id: await sectorId(r.sector), code, name: r.name, country_code: r.country });
}

/** A camp is known by a number such as 21/56. Its place code leaves the slash out, as on the stickers (C2156). */
export async function createCamp(c: { sector: string; region: { country: string; name: string }; number: string }) {
  const [region_id, season_id] = await Promise.all([regionId(c.sector, c.region.country, c.region.name), seasonId()]);
  return create('/api/v1/camps', { region_id, season_id, number: Number(c.number.replace('/', '')), name: c.number });
}
