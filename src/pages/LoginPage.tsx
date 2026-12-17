import { useEffect, useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, Lock } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { AuthApiError, type AuthErrorCode } from '../auth/types';
import { RadarBackground } from '../components/RadarBackground';
import { useLocale } from '../i18n/LocaleContext';

type FeedbackState =
  | { type: 'error'; code: AuthErrorCode | 'missing_credentials'; retryAfter?: number }
  | { type: 'info'; kind: 'sso_unavailable' | 'forgot_password' };

export function LoginPage() {
  const { login } = useAuth();
  const { locale, isRtl, t, setLocale } = useLocale();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  useEffect(() => {
    document.title = t.pageTitle;
  }, [t.pageTitle]);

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
    if (feedback.type === 'info') {
      return feedback.kind === 'sso_unavailable'
        ? t.errors.ssoUnavailable
        : t.errors.forgotPasswordInfo;
    }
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
      {/* Brand & Animated Radar Panel */}
      <section className="brand-panel" aria-label={t.brandPanelAria}>
        <RadarBackground isRtl={isRtl} />
        <div className="corner-bracket corner-bracket--top" aria-hidden="true" />
        <div className="corner-bracket corner-bracket--bottom" aria-hidden="true" />

        <header className="brand-top">
          <span className="brand-mark">{t.brandMark}</span>
        </header>

        <div className="brand-hero">
          <p className="brand-eyebrow">{t.eyebrow}</p>
          <h1 className="brand-title">{t.brandTitle}</h1>
          <div className="brand-accent-bar" aria-hidden="true" />

          <p className="brand-tagline">{t.tagline}</p>
          <p className="brand-description">{t.description}</p>

          <div className="brand-divider" aria-hidden="true" />

          <div className="brand-metrics">
            <div className="metric-item">
              <span className="metric-value metric-value--sky">
                {t.metrics.sectorsValue}
              </span>
              <span className="metric-label">{t.metrics.sectorsLabel}</span>
            </div>
            <div className="metric-item">
              <span className="metric-value metric-value--emerald">
                {t.metrics.telemetryValue}
              </span>
              <span className="metric-label">{t.metrics.telemetryLabel}</span>
            </div>
            <div className="metric-item">
              <span className="metric-value metric-value--amber">
                {t.metrics.coverageValue}
              </span>
              <span className="metric-label">{t.metrics.coverageLabel}</span>
            </div>
          </div>
        </div>

        <footer className="brand-footer">{t.footer}</footer>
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
          <div className="auth-header">
            <h2 className="auth-title">{t.signInTitle}</h2>
            <p className="auth-subtitle">{t.signInSubtitle}</p>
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
                onClick={() =>
                  setFeedback({ type: 'info', kind: 'forgot_password' })
                }
              >
                {t.forgotPassword}
              </button>
            </div>

            {feedback && feedbackMessage && (
              <div
                className={`auth-feedback${
                  feedback.type === 'error' ? ' auth-feedback--error' : ''
                }`}
                role={feedback.type === 'error' ? 'alert' : 'status'}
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

            <div className="auth-divider" aria-hidden="true">
              <span>{t.dividerOr}</span>
            </div>

            <button
              type="button"
              className="sso-btn"
              disabled={submitting}
              onClick={() =>
                setFeedback({ type: 'info', kind: 'sso_unavailable' })
              }
            >
              <Lock size={15} strokeWidth={1.8} />
              <span>{t.ssoButton}</span>
            </button>
          </form>

          <p className="auth-help">{t.helpText}</p>
        </div>
      </section>
    </main>
  );
}
