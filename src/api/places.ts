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

/** `country` is the two-letter code that the person types; the place code has three letters, as on the stickers (ARF-IRQ). */
export async function createRegion(r: { sector: string; name: string; country: string }) {
  const code = alpha3(r.country);
  if (!code) throw new Refusal([`There is no country with the code ${r.country}.`, `لا توجد دولة بالرمز ${r.country}.`]);
  return create('/api/v1/regions', { sector_id: await sectorId(r.sector), code, name: r.name, country_code: r.country });
}
