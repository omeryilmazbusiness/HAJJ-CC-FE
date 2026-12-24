import './viewSwitch.css';
import type { ShellProps } from '../../dc/types';

/** The pictures of the camps: the radar display, the same display with detailed models and a drone, and the realistic 3D map. */
export type TentsView = 'radar' | 'detailed' | 'real';
const VIEWS: { id: TentsView; en: string; ar: string }[] = [
  { id: 'radar', en: 'Radar', ar: 'رادار' },
  { id: 'detailed', en: 'Detailed', ar: 'تفصيلي' },
  { id: 'real', en: 'Realistic', ar: 'واقعي' },
];

export function ViewSwitch({ view, lang, onView }: { view: TentsView; lang: ShellProps['lang']; onView: (view: TentsView) => void }) {
  return (
    <div className="tents-views" role="group" aria-label={lang === 'ar' ? 'مظهر الخريطة' : 'Map view'}>
      {VIEWS.map((v) => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => onView(v.id)}>{lang === 'ar' ? v.ar : v.en}</button>)}
    </div>
  );
}
