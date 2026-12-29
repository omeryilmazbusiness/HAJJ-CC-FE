/**
 * How far the work on each thing in a tent is. There is no real progress feed yet, so this is MOCK data: every tent stands
 * at one point of the usual building order. With real tasks, replace stateOf.
 */
import type { Issue } from '../qms/issues';
import { allOf, issueLine, lineOf, rowsOf, type Row, type Tent, type Text } from './data';

export type State = 'done' | 'doing' | 'todo';
export const STATES: { id: State; name: Text; /** The colour in the list. */ css: string; /** The same colour for the model, in linear light. */ rgb: readonly [number, number, number] }[] = [
  { id: 'done', name: ['Completed', 'مكتمل'], css: '#3DDC84', rgb: [.047, .716, .231] },
  { id: 'doing', name: ['In progress', 'قيد التنفيذ'], css: '#FF9A3D', rgb: [1, .323, .047] },
  { id: 'todo', name: ['Not started', 'لم يبدأ'], css: '#98A2AE', rgb: [.075, .092, .118] },
];
export const stateInfo = (s: State) => STATES.find((x) => x.id === s)!;

/** The usual order of the work: structure, services, floor, safety, furniture, then the loose things. */
const ORDER: readonly (readonly string[])[] = [
  ['shell'], ['door', 'ramp', 'wall'], ['ac_split_24000btu', 'ac_package_60000btu', 'ac', 'hvac'], ['sockets_220v_usb', 'led_panels_600'], ['carpet_m2', 'wc_cabins', 'wc_accessible', 'sink'],
  ['smoke_detectors', 'fire_extinguishers', 'showers', 'basins', 'urinals_if_male_block'], ['sofa_beds', 'bunk_beds', 'desks', 'med_beds', 'cook', 'prep', 'fridge', 'table', 'bench', 'seats', 'prayer_rows', 'mihrab', 'cabinet', 'shelf'],
  ['shoe_shelf_pairs', 'screen_65in', 'speakers', 'electric_fans', 'chair', 'fridge_first_aid', 'stretchers', 'wheelchairs'], ['pillow_blanket_sets', 'bins_50l', 'bins_10l', 'mosquito_traps'],
];
const STEP = new Map(ORDER.flatMap((keys, i) => keys.map((k) => [k, i] as const)));

/** The thing that a line describes: the cooling belongs to the air conditioners, the thickness to the carpet. */
export const thingOf = (key: string, t: Tent): string => (key === 'cooling_btu' ? lineOf('ac', t) : key === 'carpet_mm' ? 'carpet_m2' : key);
/** Everything in the tent, the shell first. */
export const allRows = (t: Tent): Row[] => [{ key: 'shell', count: 1, src: 'plan' }, ...rowsOf(t)];

export function stateOf(key: string, t: Tent, issue?: Issue): State {
  const thing = thingOf(key, t), at = 3 + (t.number * 7 + t.camp * 3) % 5, step = STEP.get(thing) ?? ORDER.length - 1;
  // Work with an open issue cannot count as completed.
  if (allOf(issue).some((x) => thingOf(issueLine(x, t), t) === thing)) return 'doing';
  return step < at ? 'done' : step <= at + 1 ? 'doing' : 'todo';
}
