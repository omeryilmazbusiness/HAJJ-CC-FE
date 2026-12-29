import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { AuthApiError } from '../auth/types';
import { useLocale } from '../i18n/LocaleContext';

type PasswordErrorState = {
  code:
    | 'missing_credentials'
    | 'password_mismatch'
    | 'password_too_weak'
    | 'current_password_incorrect'
    | 'rate_limited'
    | 'network_error'
    | 'timeout'
    | 'unknown_error';
  retryAfter?: number;
};

export function isStrongPassword(password: string): boolean {
  return (
    password.length >= 12 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

export function PasswordChangePage() {
  const { completePasswordChange, logout } = useAuth();
  const { locale, isRtl, t, setLocale } = useLocale();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorState, setErrorState] = useState<PasswordErrorState | null>(null);

  useEffect(() => {
    document.title = t.pageTitle;
  }, [t.pageTitle]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorState(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorState({ code: 'missing_credentials' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorState({ code: 'password_mismatch' });
      return;
    }
    if (!isStrongPassword(newPassword)) {
      setErrorState({ code: 'password_too_weak' });
      return;
    }

    setSubmitting(true);
    try {
      await completePasswordChange({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      if (err instanceof AuthApiError) {
        if (err.code === 'current_password_incorrect') {
          setErrorState({ code: 'current_password_incorrect' });
        } else if (err.code === 'password_invalid') {
          setErrorState({ code: 'password_too_weak' });
        } else if (err.code === 'rate_limited') {
          setErrorState({
            code: 'rate_limited',
            retryAfter: err.retryAfterSeconds,
          });
        } else if (err.code === 'network_error') {
          setErrorState({ code: 'network_error' });
        } else if (err.code === 'timeout') {
          setErrorState({ code: 'timeout' });
        } else {
          setErrorState({ code: 'unknown_error' });
        }
      } else {
        setErrorState({ code: 'unknown_error' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const errorMessage = (() => {
    if (!errorState) return null;
    switch (errorState.code) {
      case 'missing_credentials':
        return t.errors.missingCredentials;
      case 'password_mismatch':
        return t.errors.passwordMismatch;
      case 'password_too_weak':
        return t.errors.passwordTooWeak;
      case 'current_password_incorrect':
        return t.errors.currentPasswordIncorrect;
      case 'rate_limited':
        return t.errors.rateLimited(errorState.retryAfter);
      case 'network_error':
        return t.errors.networkError;
      case 'timeout':
        return t.errors.timeout;
      default:
        return t.errors.unknownError;
    }
  })();

  return (
    <main className="security-screen" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="lang-switcher" role="group" aria-label={t.languageGroupAria}>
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

      <section className="security-card">
        <div className="security-badge">
          <ShieldCheck size={16} />
          <span>{t.dashboard.accountLabel} · {t.dashboard.profileBadge}</span>
        </div>

        <h1 className="auth-title">{t.passwordChange.title}</h1>
        <p className="auth-subtitle">{t.passwordChange.subtitle}</p>

        <form className="auth-form security-form" onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label htmlFor="current-password" className="field-label">
              {t.passwordChange.currentLabel}
            </label>
            <div className="input-wrapper">
              <input
                id="current-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="current-password"
                className="text-input text-input--with-icon"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (errorState) setErrorState(null);
                }}
                disabled={submitting}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPasswords((prev) => !prev)}
                aria-label={showPasswords ? t.hidePasswordAria : t.showPasswordAria}
              >
                {showPasswords ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="new-password" className="field-label">
              {t.passwordChange.newLabel}
            </label>
            <input
              id="new-password"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="new-password"
              className="text-input"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (errorState) setErrorState(null);
              }}
              disabled={submitting}
            />
          </div>

          <div className="field-group">
            <label htmlFor="confirm-password" className="field-label">
              {t.passwordChange.confirmLabel}
            </label>
            <input
              id="confirm-password"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="new-password"
              className="text-input"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errorState) setErrorState(null);
              }}
              disabled={submitting}
            />
          </div>

          <p className="password-hint">{t.passwordChange.requirements}</p>

          {errorMessage && (
            <div className="auth-feedback auth-feedback--error" role="alert">
              {errorMessage}
            </div>
          )}

          <button type="submit" className="primary-btn" disabled={submitting}>
            {submitting
              ? t.passwordChange.submittingButton
              : t.passwordChange.submitButton}
          </button>

          <button
            type="button"
            className="sso-btn"
            onClick={() => void logout()}
            disabled={submitting}
          >
            {t.passwordChange.cancelButton}
          </button>
        </form>
      </section>
    </main>
  );
}
