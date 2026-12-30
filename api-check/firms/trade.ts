/**
 * Who builds or supplies each thing in a tent. The camp catalogue names no firms, so this is MOCK data: every thing goes
 * to the sample contractor whose trade it is. With real contracts, replace TRADE.
 */
import { CTR } from '../../src/screens/contractor/roster';

/** Contractor key to the lines of the equipment list. */
const TRADE: Record<string, readonly string[]> = {
  as: ['shell', 'wall'],
  bl: ['ramp'],
  ab: ['ac_split_24000btu', 'ac_package_60000btu', 'ac', 'hvac', 'electric_fans'],
  he: ['sockets_220v_usb', 'screen_65in', 'speakers'],
  lg: ['led_panels_600'],
  rf: ['sofa_beds', 'bunk_beds', 'carpet_m2', 'shoe_shelf_pairs', 'desks', 'chair', 'cabinet', 'shelf', 'prayer_rows', 'mihrab'],
  tl: ['pillow_blanket_sets', 'med_beds', 'stretchers', 'wheelchairs', 'fridge_first_aid'],
  ns: ['door', 'fire_extinguishers', 'smoke_detectors'],
  mw: ['water_dispenser', 'wc_cabins', 'wc_accessible', 'showers', 'basins', 'urinals_if_male_block', 'sink'],
  zd: ['cook', 'prep', 'fridge', 'seats', 'table', 'bench'],
  wf: ['bins_50l', 'bins_10l', 'mosquito_traps'],
};
export const OWNER = new Map(Object.entries(TRADE).flatMap(([k, things]) => things.map((t) => [t, k] as const)));
/** The firm that brings the things of this line. */
export const firmOf = (line: string) => CTR.find((c) => c.k === OWNER.get(line));

/** The firms of one tent, by the things that are in it. */
export const firmsOf = (things: readonly string[]) => { const own = new Set(['shell', ...things].map((t) => OWNER.get(t))); return CTR.filter((c) => own.has(c.k)); };
