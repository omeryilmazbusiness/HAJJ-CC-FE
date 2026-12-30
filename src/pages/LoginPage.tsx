import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, Lock } from 'lucide-react';
import { authApi, type SsoProvider } from '../auth/apiClient';
import { opened } from '../auth/returned';
import { prime } from '../welcome/prime';
import { useAuth } from '../auth/AuthContext';
import { AuthApiError, type AuthErrorCode } from '../auth/types';
import { BrandHud } from '../components/BrandHud';
import { useLocale } from '../i18n/LocaleContext';
import { isMissingPart, renew } from '../renew';
import { ForgotPassword } from './ForgotPassword';
import { SSO_BUTTON, ssoFault as ssoFaultText } from './recoveryWords';

type FeedbackState =
  | { type: 'error'; code: AuthErrorCode | 'missing_credentials'; retryAfter?: number }
  | { type: 'sso'; code: string };

export function LoginPage() {
  const { login, ssoFault } = useAuth();
  const { locale, isRtl, t, setLocale } = useLocale();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackState | null>(ssoFault ? { type: 'sso', code: ssoFault } : null);
  const [forgot, setForgot] = useState(opened.forgot);
  const [sso, setSso] = useState<SsoProvider | null>(null);

  useEffect(() => {
    document.title = t.pageTitle;
  }, [t.pageTitle]);

  // Without an answer the page stays what it always was: a password works.
  useEffect(() => {
    let on = true;
    authApi.options().then((o) => { if (on) setSso(o.sso_provider); }, () => undefined);
    return () => { on = false; };
  }, []);

  // The film is fetched while the person types, so it is there right after the sign-in. If this page is older than the last publish, it shows here, before anything is typed.
  const untouched = useRef(true);
  useEffect(() => { if (identifier || password || submitting) untouched.current = false; }, [identifier, password, submitting]);
  useEffect(() => {
    const id = window.setTimeout(() => { import('../welcome/WelcomeScreen').catch((e: unknown) => { if (isMissingPart(e) && untouched.current) renew(e); }); }, 1000);
    return () => window.clearTimeout(id);
  }, []);

  const leaveForSso = async () => {
    setSubmitting(true);
    setFeedback(null);
    try {
      await authApi.leaveForSso(keepSignedIn);
      // The page is on its way out; the button stays pressed until then.
    } catch (err) {
      const e = err instanceof AuthApiError ? err : null;
      setFeedback(e && ['network_error', 'timeout', 'rate_limited'].includes(e.code) ? { type: 'error', code: e.code, retryAfter: e.retryAfterSeconds } : { type: 'sso', code: e?.serverCode ?? 'sso_failed' });
      setSubmitting(false);
    }
  };
  // Back from the provider's page with the button of the browser.
  useEffect(() => {
    const shown = (e: PageTransitionEvent) => { if (e.persisted) setSubmitting(false); };
    window.addEventListener('pageshow', shown);
    return () => window.removeEventListener('pageshow', shown);
  }, []);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const id = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldownSeconds]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || cooldownSeconds > 0) return;
    prime();

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !password) {
      setFeedback({ type: 'error', code: 'missing_credentials' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      await login({
        identifier: trimmedIdentifier,
        password,
        rememberDevice: keepSignedIn,
      });
      // Clear sensitive password from component state immediately after sign-in
      setPassword('');
    } catch (err) {
      if (err instanceof AuthApiError) {
        if (err.code === 'rate_limited' && err.retryAfterSeconds) {
          setCooldownSeconds(err.retryAfterSeconds);
        }
        setFeedback({
          type: 'error',
          code: err.code,
          retryAfter: err.retryAfterSeconds,
        });
      } else {
        setFeedback({ type: 'error', code: 'unknown_error' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const feedbackMessage = (() => {
    if (!feedback) return null;
    if (feedback.type === 'sso') return ssoFaultText(feedback.code)[isRtl ? 1 : 0];
    switch (feedback.code) {
      case 'missing_credentials':
        return t.errors.missingCredentials;
      case 'invalid_credentials':
        return t.errors.invalidCredentials;
      case 'profile_not_authorized':
        return t.errors.profileNotAuthorized;
      case 'tenant_mismatch':
        return t.errors.tenantMismatch;
      case 'rate_limited':
        return t.errors.rateLimited(
          cooldownSeconds > 0 ? cooldownSeconds : feedback.retryAfter,
        );
      case 'network_error':
        return t.errors.networkError;
      case 'timeout':
        return t.errors.timeout;
      default:
        return t.errors.unknownError;
    }
  })();

  return (
    <main className="login-shell" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Brand panel: translucent emblem, scanning HUD, wordmark */}
      <section className="brand-panel" aria-label={t.brandPanelAria}>
        <BrandHud />

        <header className="brand-top">
          <span className="brand-mark">{t.brandMark}</span>
        </header>

        <div className="brand-hero">
          <h1 className="brand-title">{t.brandTitle}</h1>
          <div className="brand-rule" aria-hidden="true" />
          <p className="brand-command">{t.commandCenter}</p>
          <p className="brand-city">{t.cityLabel}</p>
        </div>
      </section>

      {/* Sign-In Panel */}
      <section className="auth-panel" aria-label={t.authPanelAria}>
        <div
          className="lang-switcher"
          role="group"
          aria-label={t.languageGroupAria}
        >
          <button
            type="button"
            className={`lang-pill${locale === 'en' ? ' lang-pill--active' : ''}`}
            aria-pressed={locale === 'en'}
            onClick={() => setLocale('en')}
          >
            EN
          </button>
          <button
            type="button"
            className={`lang-pill${locale === 'ar' ? ' lang-pill--active' : ''}`}
            aria-pressed={locale === 'ar'}
            onClick={() => setLocale('ar')}
          >
            عربي
          </button>
        </div>

        <div className="auth-container">
          {forgot ? <ForgotPassword start={identifier} onBack={() => setForgot(false)} /> : <>
          <div className="auth-header">
            <h2 className="auth-title">{t.signInTitle}</h2>
            <div className="auth-title-rule" aria-hidden="true" />
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="field-group">
              <label htmlFor="identifier" className="field-label">
                {t.identifierLabel}
              </label>
              <div className="input-wrapper">
                <input
                  id="identifier"
                  name="identifier"
                  type="text"
                  dir="auto"
                  autoComplete="username"
                  placeholder={t.identifierPlaceholder}
                  className="text-input"
                  value={identifier}
                  disabled={submitting}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (feedback) setFeedback(null);
                  }}
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="password" className="field-label">
                {t.passwordLabel}
              </label>
              <div className="input-wrapper">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder={t.passwordPlaceholder}
                  className="text-input text-input--with-icon"
                  value={password}
                  disabled={submitting}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (feedback) setFeedback(null);
                  }}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? t.hidePasswordAria : t.showPasswordAria
                  }
                  disabled={submitting}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-options">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  className="checkbox-input"
                  checked={keepSignedIn}
                  disabled={submitting}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                />
                <span className="checkbox-box" aria-hidden="true">
                  {keepSignedIn && <Check size={11} strokeWidth={3} />}
                </span>
                <span>{t.keepSignedIn}</span>
              </label>

              <button
                type="button"
                className="forgot-link"
                disabled={submitting}
                onClick={() => { setFeedback(null); setForgot(true); }}
              >
                {t.forgotPassword}
              </button>
            </div>

            {feedback && feedbackMessage && (
              <div
                className="auth-feedback auth-feedback--error"
                role="alert"
                aria-live="polite"
              >
                {feedbackMessage}
              </div>
            )}

            <button
              type="submit"
              className="primary-btn"
              disabled={submitting || cooldownSeconds > 0}
            >
              {submitting ? t.signingInButton : t.signInButton}
            </button>

            {sso && <><div className="auth-divider" aria-hidden="true">
              <span>{t.dividerOr}</span>
            </div>

            <button
              type="button"
              className="sso-btn"
              disabled={submitting}
              onClick={() => void leaveForSso()}
            >
              <ProviderMark of={sso} />
              <span>{SSO_BUTTON[sso][isRtl ? 1 : 0]}</span>
            </button></>}
          </form>

          <p className="auth-help">{t.helpText}</p>
          </>}
        </div>
      </section>
    </main>
  );
}

function ProviderMark({ of }: { of: SsoProvider }) {
  if (of === 'microsoft') return <svg width="17" height="17" viewBox="0 0 21 21" aria-hidden="true"><path fill="#F25022" d="M0 0h10v10H0z" /><path fill="#7FBA00" d="M11 0h10v10H11z" /><path fill="#00A4EF" d="M0 11h10v10H0z" /><path fill="#FFB900" d="M11 11h10v10H11z" /></svg>;
  if (of === 'google') return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24 24 0 0 0 0 21.56l7.98-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>;
  return <Lock size={15} strokeWidth={1.8} />;
}
