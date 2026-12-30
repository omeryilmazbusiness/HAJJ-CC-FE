/** Asks for a link to a new password. What it says never depends on whether the account exists. */
import { useState, type FormEvent } from 'react';
import { MailCheck } from 'lucide-react';
import { authApi } from '../auth/apiClient';
import { AuthApiError } from '../auth/types';
import { useLocale } from '../i18n/LocaleContext';
import { W } from './recoveryWords';

export function ForgotPassword({ start, onBack }: { start: string; onBack: () => void }) {
  const { locale, t } = useLocale(), T = (x: readonly [string, string]) => x[locale === 'ar' ? 1 : 0];
  const [identifier, setIdentifier] = useState(start), [busy, setBusy] = useState(false), [sent, setSent] = useState(false), [fault, setFault] = useState('');

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const said = identifier.trim();
    if (!said.includes('@') && !/^(\+|00)[\d\s()-]{7,}$/.test(said)) return setFault(T(W.identifierNeeded));
    setBusy(true); setFault('');
    try { await authApi.forgotPassword(said, locale); setSent(true); }
    catch (x) {
      const f = x instanceof AuthApiError ? x : null;
      setFault(f?.serverCode === 'route_not_found' ? T(W.notHere) : f?.code === 'rate_limited' ? T(W.tooMany) : f?.code === 'network_error' ? t.errors.networkError : f?.code === 'timeout' ? t.errors.timeout : T(W.failed));
    } finally { setBusy(false); }
  };

  if (sent) return <div className="auth-form" role="status">
    <div className="auth-header"><MailCheck size={34} strokeWidth={1.4} color="#7dd3fc" /><h2 className="auth-title">{T(W.sentTitle)}</h2><p className="auth-subtitle"><bdi dir="ltr">{identifier.trim()}</bdi></p></div>
    <p className="auth-say">{T(W.sent)}</p><p className="auth-say dim">{T(W.sentHelp)}</p>
    <button type="button" className="primary-btn" onClick={onBack}>{T(W.back)}</button>
    <button type="button" className="forgot-link" onClick={() => setSent(false)}>{T(W.again)}</button>
  </div>;

  return <form className="auth-form" onSubmit={(e) => void send(e)} noValidate>
    <div className="auth-header"><h2 className="auth-title">{T(W.forgotTitle)}</h2><p className="auth-subtitle">{T(W.forgotAbout)}</p></div>
    <div className="field-group">
      <label htmlFor="forgot-identifier" className="field-label">{T(W.identifier)}</label>
      <input id="forgot-identifier" type="text" dir="auto" autoComplete="username" autoFocus className="text-input" placeholder={t.identifierPlaceholder} value={identifier} disabled={busy} aria-invalid={!!fault} onChange={(e) => { setIdentifier(e.target.value); setFault(''); }} />
    </div>
    {fault && <div className="auth-feedback auth-feedback--error" role="alert">{fault}</div>}
    <button type="submit" className="primary-btn" disabled={busy}>{T(busy ? W.sending : W.send)}</button>
    <button type="button" className="forgot-link" disabled={busy} onClick={onBack}>{T(W.back)}</button>
  </form>;
}
