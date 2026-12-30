/** Behind the link of the mail: a new password for whoever holds the token. For everybody with an account, not only the GPM. */
import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { authApi } from '../auth/apiClient';
import { AuthApiError } from '../auth/types';
import { useLocale } from '../i18n/LocaleContext';
import { isStrongPassword } from './PasswordChangePage';
import { W } from './recoveryWords';

export function ResetPasswordPage({ token }: { token: string }) {
  const { locale, isRtl, t, setLocale } = useLocale(), T = (x: readonly [string, string]) => x[locale === 'ar' ? 1 : 0];
  const [next, setNext] = useState(''), [again, setAgain] = useState(''), [seen, setSeen] = useState(false), [busy, setBusy] = useState(false), [fault, setFault] = useState('');
  const [stage, setStage] = useState<'form' | 'done' | 'dead'>(token ? 'form' : 'dead');
  useEffect(() => { document.title = t.pageTitle; }, [t.pageTitle]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!isStrongPassword(next)) return setFault(t.errors.passwordTooWeak);
    if (next !== again) return setFault(t.errors.passwordMismatch);
    setBusy(true); setFault('');
    try { await authApi.resetPassword(token, next, locale); setNext(''); setAgain(''); setStage('done'); }
    catch (x) {
      const f = x instanceof AuthApiError ? x : null;
      if (f?.serverCode === 'invalid_reset_token' || f?.serverCode === 'route_not_found') setStage('dead');
      else setFault(f?.code === 'password_invalid' ? T(W.personal) : f?.code === 'rate_limited' ? T(W.tooMany) : f?.code === 'network_error' ? t.errors.networkError : f?.code === 'timeout' ? t.errors.timeout : T(W.failed));
    } finally { setBusy(false); }
  };
  // The whole page is loaded anew, so that a session of before does not go on.
  const leave = (path: string) => window.location.assign(path);

  return <main className="security-screen" dir={isRtl ? 'rtl' : 'ltr'}>
    <div className="lang-switcher" role="group" aria-label={t.languageGroupAria}>
      {(['en', 'ar'] as const).map((l) => <button key={l} type="button" className={`lang-pill${locale === l ? ' lang-pill--active' : ''}`} aria-pressed={locale === l} onClick={() => setLocale(l)}>{l === 'en' ? 'EN' : 'عربي'}</button>)}
    </div>
    <div className="auth-container">
      {stage === 'form' ? <form className="auth-form" onSubmit={(e) => void save(e)} noValidate>
        <div className="auth-header"><h1 className="auth-title">{T(W.resetTitle)}</h1><p className="auth-subtitle">{T(W.resetAbout)}</p></div>
        <div className="field-group">
          <label htmlFor="reset-next" className="field-label">{t.passwordChange.newLabel}</label>
          <div className="input-wrapper">
            <input id="reset-next" type={seen ? 'text' : 'password'} autoComplete="new-password" autoFocus className="text-input text-input--with-icon" value={next} disabled={busy} onChange={(e) => { setNext(e.target.value); setFault(''); }} />
            <button type="button" className="password-toggle" onClick={() => setSeen(!seen)} aria-label={seen ? t.hidePasswordAria : t.showPasswordAria}>{seen ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          </div>
        </div>
        <div className="field-group">
          <label htmlFor="reset-again" className="field-label">{t.passwordChange.confirmLabel}</label>
          <input id="reset-again" type={seen ? 'text' : 'password'} autoComplete="new-password" className="text-input" value={again} disabled={busy} onChange={(e) => { setAgain(e.target.value); setFault(''); }} />
        </div>
        <p className="password-hint">{t.passwordChange.requirements}</p>
        {fault && <div className="auth-feedback auth-feedback--error" role="alert">{fault}</div>}
        <button type="submit" className="primary-btn" disabled={busy}>{T(busy ? W.saving : W.save)}</button>
      </form> : <div className="auth-form" role="status">
        <div className="auth-header"><h1 className="auth-title">{T(stage === 'done' ? W.doneTitle : W.deadTitle)}</h1></div>
        <p className="auth-say">{T(stage === 'done' ? W.done : W.dead)}</p>
        {stage === 'dead' && <button type="button" className="primary-btn" onClick={() => leave('/forgot-password')}>{T(W.newLink)}</button>}
        <button type="button" className={stage === 'done' ? 'primary-btn' : 'sso-btn'} onClick={() => leave('/')}>{T(W.toSignIn)}</button>
      </div>}
    </div>
  </main>;
}
