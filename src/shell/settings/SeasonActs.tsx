/** Starting, closing and preparing a Hajj season. Each step is asked once more, because the backend does not take it back. */
import { useState } from 'react';
import { explain } from '../../api/problems';
import { GpmIcon } from '../icons';
import { latin } from '../../welcome/words';
import { tellChanged } from '../control/ask';
import { moveSeason, saveCompany, type Company } from './company';

export function SeasonActs({ T, year, stage, form }: { T: (en: string, ar: string) => string; year: number; stage: 'planned' | 'active' | 'over'; form: Company }) {
  const [ask, setAsk] = useState(false), [typed, setTyped] = useState(''), [busy, setBusy] = useState(false), [fault, setFault] = useState<readonly [string, string] | null>(null);
  const ar = year.toLocaleString('ar-EG', { useGrouping: false }), closing = stage === 'active';
  const open = (on: boolean) => { setAsk(on); setTyped(''); setFault(null); };
  const go = async () => {
    setBusy(true); setFault(null);
    try { await (stage === 'over' ? saveCompany(form) : moveSeason(closing ? 'close' : 'activate')); tellChanged(); open(false); } catch (e) { setFault(explain(e)); } finally { setBusy(false); }
  };
  const label = stage === 'over' ? T(`Prepare the season ${year} AH`, `تجهيز موسم ${ar} هـ`) : closing ? T('Close the season', 'إغلاق الموسم') : T('Start the season', 'بدء الموسم');
  if (!ask) return <button type="button" className={`st-act${closing ? ' red' : ''}`} onClick={() => open(true)}><GpmIcon name={closing ? 'exit' : 'start'} size={20} /><span>{label}</span></button>;
  return (
    <div className="cp-ask" role="alertdialog" aria-label={label}>
      <p>{stage === 'over' ? T(`Prepare the season ${year} AH? It begins without camps and tents.`, `تجهيز موسم ${ar} هـ؟ يبدأ دون مخيمات أو خيام.`)
        : closing ? T(`Close the season ${year} AH for good? Its camps and tents can no longer be changed, and the maps stay empty until the next season has camps.`, `إغلاق موسم ${ar} هـ نهائيًا؟ لن يمكن تغيير مخيماته وخيامه، وتبقى الخرائط فارغة حتى تُضاف مخيمات الموسم التالي.`)
          : T(`Start the season ${year} AH now? A started season can only be closed, not taken back.`, `بدء موسم ${ar} هـ الآن؟ الموسم الذي بدأ يمكن إغلاقه فقط، ولا يمكن التراجع عن بدئه.`)}</p>
      {closing && <label className="st-sure"><span>{T(`Type ${year} to confirm`, `اكتب ${ar} للتأكيد`)}</span><input inputMode="numeric" dir="ltr" autoComplete="off" value={typed} onChange={(e) => setTyped(latin(e.target.value).replace(/\D/g, '').slice(0, 4))} /></label>}
      {fault && <p className="cp-fault" role="alert">{T(fault[0], fault[1])}</p>}
      <button type="button" className="cp-quiet" disabled={busy} onClick={() => open(false)}>{T('Not now', 'ليس الآن')}</button>
      <button type="button" className={`cp-go${closing ? ' red' : ''}`} disabled={busy || (closing && typed !== String(year))} aria-busy={busy} onClick={() => void go()}>{busy ? T('One moment…', 'لحظة…') : closing ? T('Close it', 'إغلاق') : stage === 'over' ? T('Prepare it', 'تجهيز') : T('Start it', 'بدء')}</button>
    </div>
  );
}
