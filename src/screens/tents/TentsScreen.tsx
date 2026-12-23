/** Tents screen: opens as a radar display and can change to the realistic 3D map. */
import { Suspense, lazy, useCallback, useState, useTransition } from 'react';
import type { ShellProps } from '../../dc/types';
import { RadarScreen } from '../radar/RadarScreen';
import type { TentsView } from './ViewSwitch';

const CampChecklist = lazy(() => import('../camp/CampChecklist'));
/** The view in use, kept while the user moves between screens; a new visit starts with the radar. */
let current: TentsView = 'radar';

export function TentsScreen(shell: ShellProps) {
  const [view, setView] = useState(current);
  // The old view stays until the other one has loaded.
  const [, start] = useTransition();
  const onView = useCallback((v: TentsView) => { current = v; start(() => setView(v)); }, []);
  return <Suspense fallback={null}>{view === 'radar' ? <RadarScreen {...shell} onView={onView} /> : <CampChecklist {...shell} onView={onView} />}</Suspense>;
}

export default TentsScreen;
