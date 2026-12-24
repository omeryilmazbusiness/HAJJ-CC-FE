/** The detailed picture of the radar. Loaded only when someone opens it, because it brings the models of all shared areas. */
import type { RadarKit } from '../kit';
import { DetailedField } from './field';
import { DetailedHolo } from './holo';
import { drawMini } from './mini';

export const DETAILED: RadarKit = { id: 'detailed', Map: DetailedField, Holo: DetailedHolo, mini: drawMini };
