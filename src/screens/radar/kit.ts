/** A picture of the radar: which map, hologram and small tent the screen shows. */
import { RadarField } from './field';
import { HoloTent, drawMini } from './holo';
import type { HoloOptions, HoloScene } from './holoScene';
import type { MapOptions, RadarMap } from './map';

export interface RadarKit {
  id: 'radar' | 'detailed';
  Map: new (cv: HTMLCanvasElement, opt: MapOptions) => RadarMap;
  Holo: new (cv: HTMLCanvasElement, opt: HoloOptions) => HoloScene;
  mini: (cv: HTMLCanvasElement, t: number, tints: readonly string[]) => void;
}
export const RADAR: RadarKit = { id: 'radar', Map: RadarField, Holo: HoloTent, mini: drawMini };
