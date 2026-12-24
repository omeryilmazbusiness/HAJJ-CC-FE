/** Tents screen: opens as a radar display, and can change to the detailed radar or to the realistic 3D map. */
import { Suspense, lazy, use, useCallback, useState, useTransition } from 'react';
import type { ShellProps } from '../../dc/types';
import { RadarScreen } from '../radar/RadarScreen';
import { RADAR, type RadarKit } from '../radar/kit';
import type { TentsView } from './ViewSwitch';

const CampChecklist = lazy(() => import('../camp/CampChecklist'));
let detailed: Promise<RadarKit> | null = null;
const loadDetailed = () => (detailed ??= import('../radar/detail').then((m) => m.DETAILED, (e: unknown) => { detailed = null; throw e; }));
/** The view in use, kept while the user moves between screens; a new visit starts with the radar. */
let current: TentsView = 'radar';

type Props = ShellProps & { view: TentsView; onView: (view: TentsView) => void };
/** Both radar pictures are one screen, so the region, camera and target in use stay when the picture changes. */
function View({ view, ...props }: Props) {
  if (view === 'real') return <CampChecklist {...props} />;
  return <RadarScreen {...props} kit={view === 'detailed' ? use(loadDetailed()) : RADAR} />;
}

export function TentsScreen(shell: ShellProps) {
  const [view, setView] = useState(current);
  // The old view stays until the other one has loaded.
  const [, start] = useTransition();
  const onView = useCallback((v: TentsView) => { current = v; start(() => setView(v)); }, []);
  return <Suspense fallback={null}><View {...shell} view={view} onView={onView} /></Suspense>;
}

export default TentsScreen;
