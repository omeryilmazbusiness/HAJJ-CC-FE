/** Tents screen: the real camps of Hajj 2027 as a radar display, a detailed radar or a realistic 3D map. Opens as the radar. */
import { useCallback, useState } from 'react';
import type { ShellProps } from '../../dc/types';
import { SiteScreen } from '../site/SiteScreen';
import type { TentsView } from './ViewSwitch';

/** The view in use, kept while the user moves between screens; a new visit starts with the radar. */
let current: TentsView = 'radar';

export function TentsScreen(shell: ShellProps) {
  const [view, setView] = useState(current);
  const onView = useCallback((v: TentsView) => { current = v; setView(v); }, []);
  return <SiteScreen {...shell} view={view} onView={onView} />;
}

export default TentsScreen;
