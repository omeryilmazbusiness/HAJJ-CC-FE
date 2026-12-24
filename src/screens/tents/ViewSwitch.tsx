import './viewSwitch.css';
import type { ShellProps } from '../../dc/types';

/** The pictures of the camps: the radar display, the same display with detailed models and a drone, and the realistic 3D map. */
export type TentsView = 'radar' | 'detailed' | 'real';
const VIEWS: { id: TentsView; en: string; ar: string }[] = [
  { id: 'radar', en: 'Radar', ar: 'رادار' },
  { id: 'detailed', en: 'Detailed', ar: 'تفصيلي' },
  { id: 'real', en: 'Realistic', ar: 'واقعي' },
];

/** `only` leaves out the other views. */
export function ViewSwitch({ view, lang, only, onView }: { view: TentsView; lang: ShellProps['lang']; only?: readonly TentsView[]; onView: (view: TentsView) => void }) {
  return (
    <div className="tents-views" role="group" aria-label={lang === 'ar' ? 'مظهر الخريطة' : 'Map view'}>
      {VIEWS.filter((v) => !only || only.includes(v.id)).map((v) => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => onView(v.id)}>{lang === 'ar' ? v.ar : v.en}</button>)}
    </div>
  );
}
