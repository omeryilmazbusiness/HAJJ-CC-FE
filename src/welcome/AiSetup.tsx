/** Provider, key and model of the AI. Sample for now: the key stays in the memory of this page, it is neither checked, stored nor sent. */
import { useState } from 'react';
import { GpmIcon } from '../shell/icons';
import type { Words } from '../screens/site/data';
import { useAway } from './away';
import { PROVIDERS, modelName, providerOf } from './models';

export interface Ai { provider: string; model: string; key: string }
/** From this length on a text counts as a key. */
const LONG = 16;
export const connected = (a: Ai) => a.key.trim().length >= LONG;

export function AiSetup({ w, ai, onChange, onPower, onKick }: { w: Words; ai: Ai; onChange: (a: Ai) => void; /** A key came in or went away. */ onPower: (on: boolean) => void; onKick: () => void }) {
  const { T, n } = w, [open, setOpen] = useState<'provider' | 'model' | null>(null), [find, setFind] = useState(''), box = useAway(!!open, () => setOpen(null)), on = connected(ai), p = providerOf(ai.provider);
  const show = (k: 'provider' | 'model') => { setFind(''); setOpen(open === k ? null : k); };
  const type = (key: string) => {
    // A pasted key tells its provider, where the provider marks its keys.
    const by = connected({ ...ai, key }) ? PROVIDERS.find((q) => q.key?.test(key.trim())) : undefined, next = by && by.id !== ai.provider ? { provider: by.id, model: by.models[0].id, key } : { ...ai, key };
    onChange(next); if (connected(next) !== on || (on && Math.abs(key.length - ai.key.length) > 8)) onPower(connected(next));
  };
  const word = find.trim().toLowerCase(), models = p.models.filter((m) => !word || `${m.name} ${m.id}`.toLowerCase().includes(word));
  const model = (id: string) => { onChange({ ...ai, model: id }); setOpen(null); if (on && id !== ai.model) onKick(); };
  return (
    <div className="qs-has" ref={box}>
      <div className="qs-line"><span className="lb">{T('AI', 'الذكاء الاصطناعي')}</span><button type="button" id="qs-ai" className="qs-pick" aria-expanded={open === 'provider'} onClick={() => show('provider')}><span dir="ltr">{p.name}</span>{p.maker !== p.name && <small dir="ltr">{p.maker}</small>}<GpmIcon name="down" size={20} /></button></div>
      <div className={`qs-line key${on ? ' lit' : ''}`}><label htmlFor="qs-key">{T('API key', 'مفتاح API')}</label><input id="qs-key" className="secret" dir="ltr" type="text" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} data-1p-ignore data-lpignore="true" value={ai.key} placeholder={T('Paste your key', 'الصق مفتاحك')} onChange={(e) => type(e.target.value)} />{on ? <GpmIcon name="check" size={22} className="ok" /> : <GpmIcon name="key" size={22} className="dim" />}{ai.key && <button type="button" className="qs-x" aria-label={T('Remove the key', 'إزالة المفتاح')} onClick={() => type('')}><GpmIcon name="close" size={20} /></button>}</div>
      <div className="qs-line"><span className="lb">{T('Model', 'النموذج')}</span><button type="button" id="qs-model" className="qs-pick" aria-expanded={open === 'model'} onClick={() => show('model')}><span dir="ltr">{modelName(p.id, ai.model)}</span><small>{n(p.models.length)} {p.models.length === 1 ? T('version', 'إصدار') : T('versions', 'إصدارًا')}</small><GpmIcon name="down" size={20} /></button></div>
      {open === 'provider' && <div className="qs-drop two at1">{PROVIDERS.map((q) => <button type="button" key={q.id} dir="ltr" aria-pressed={q.id === p.id} onClick={() => { if (q.id !== p.id) { onChange({ ...ai, provider: q.id, model: q.models[0].id }); if (on) onKick(); } setOpen(null); }}><span>{q.name}</span>{q.maker !== q.name && <small>{q.maker}</small>}</button>)}</div>}
      {open === 'model' && <div className="qs-drop find at3">
        <input className="qs-find" autoFocus dir="auto" value={find} placeholder={T('Search, or write any model ID', 'ابحث أو اكتب معرّف أي نموذج')} aria-label={T('Search, or write any model ID', 'ابحث أو اكتب معرّف أي نموذج')} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const id = models[0]?.id ?? find.trim(); if (id) model(id); } }} />
        <div className="qs-list" dir="ltr">{models.map((m) => <button type="button" key={m.id} aria-pressed={m.id === ai.model} className={m.old ? 'old' : ''} onClick={() => model(m.id)}><span>{m.name}</span><small>{m.old ? T('Leaving soon', 'يتوقف قريبًا') : m.id}</small></button>)}{!models.length && <button type="button" onClick={() => model(find.trim())}><span>{find.trim()}</span><small>{T('Use this model', 'استخدم هذا النموذج')}</small></button>}</div>
      </div>}
    </div>
  );
}
