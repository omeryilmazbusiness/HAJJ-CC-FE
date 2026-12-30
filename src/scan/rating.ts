/** How a stay is rated: five faces, and what should be better. The page behind a QR sticker asks, Dashboard 1 shows the answers. */
import type { components } from '../api/schema';
import type { IconName } from '../shell/icons';
import type { Text } from './ready';

/** From 1 to 5. */
export const FACES: readonly { icon: IconName; name: Text; col: string }[] = [
  { icon: 'face1', name: ['Very bad', 'سيئة جدًا'], col: '#FB7185' }, { icon: 'face2', name: ['Bad', 'سيئة'], col: '#FB923C' }, { icon: 'face3', name: ['Okay', 'مقبولة'], col: '#FBBF24' },
  { icon: 'face4', name: ['Good', 'جيدة'], col: '#A3E635' }, { icon: 'face5', name: ['Very good', 'ممتازة'], col: '#34D399' },
];
/** From this score on somebody is satisfied, as the backend counts it. */
export const SATISFIED = 4;
export type Reason = components['schemas']['PublicRating']['reasons'][number];
export const REASONS: Record<Reason, { icon: IconName; name: Text }> = {
  cooling: { icon: 'cooling', name: ['Cooling', 'التبريد'] }, cleanliness: { icon: 'spark', name: ['Cleanliness', 'النظافة'] }, water: { icon: 'water', name: ['Water', 'الماء'] },
  food: { icon: 'meal', name: ['Food', 'الطعام'] }, space: { icon: 'people', name: ['Space', 'المساحة'] }, staff: { icon: 'support', name: ['Staff', 'الخدمة'] },
};
