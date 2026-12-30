/** How far the work on each thing in a tent is. */
import type { Issue } from '../qms/issues';
import { partFor, type Part } from './contractors';
import { allOf, issueLine, lineOf, rowsOf, type Row, type Tent, type Text } from './data';

export type State = 'done' | 'doing' | 'todo';
export const STATES: { id: State; name: Text; /** The colour in the list. */ css: string; /** The same colour for the model, in linear light. */ rgb: readonly [number, number, number] }[] = [
  { id: 'done', name: ['Completed', 'مكتمل'], css: '#3DDC84', rgb: [.047, .716, .231] },
  { id: 'doing', name: ['In progress', 'قيد التنفيذ'], css: '#FF9A3D', rgb: [1, .323, .047] },
  { id: 'todo', name: ['Not started', 'لم يبدأ'], css: '#98A2AE', rgb: [.075, .092, .118] },
];
export const stateInfo = (s: State) => STATES.find((x) => x.id === s)!;

/** The thing that a line describes: the cooling belongs to the air conditioners, the thickness to the carpet. */
export const thingOf = (key: string, t: Tent): string => (key === 'cooling_btu' ? lineOf('ac', t) : key === 'carpet_mm' ? 'carpet_m2' : key);
/** Everything in the tent, the shell first. */
export const allRows = (t: Tent): Row[] => [{ key: 'shell', count: 1, src: 'plan' }, ...rowsOf(t)];

/** How far a thing is: as far as the handover of the part of the tent that it belongs to. */
export function stateOf(key: string, t: Tent, parts: readonly Part[], issue?: Issue): State {
  const thing = thingOf(key, t), at = partFor(thing, t, parts)?.handover_status ?? 'pending';
  // Work with an open issue cannot count as completed.
  if (allOf(issue).some((x) => thingOf(issueLine(x, t), t) === thing)) return 'doing';
  return at === 'approved' ? 'done' : at === 'pending' ? 'todo' : 'doing';
}
