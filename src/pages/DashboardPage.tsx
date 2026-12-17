import { Suspense, lazy, useEffect, useState } from 'react';
import { REQUIRED_PROFILE } from '../auth/apiClient';
import { useAuth } from '../auth/AuthContext';
import { useLocale } from '../i18n/LocaleContext';

// The command center is a large, animation-heavy view: keep it out of the login bundle.
const GpmDashboard = lazy(() => import('../dashboard/GpmDashboard'));

const DENIED = {
  en: {
    title: 'Access restricted',
    body: 'The Executive Command Center is available to the GPM profile only.',
    signOut: 'Sign out',
  },
  ar: {
    title: 'الوصول مقيّد',
    body: 'مركز القيادة التنفيذي متاح لملف مدير المشروع العام (GPM) فقط.',
    signOut: 'تسجيل الخروج',
  },
} as const;

export function DashboardPage() {
  const { user, logout, logoutAll } = useAuth();
  const { locale, isRtl, t, setLocale } = useLocale();
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    document.title = t.dashboardTitle;
  }, [t.dashboardTitle]);

  const handleLogout = async (allDevices: boolean) => {
    setSigningOut(true);
    try {
      if (allDevices) {
        await logoutAll();
      } else {
        await logout();
      }
    } finally {
      setSigningOut(false);
    }
  };

  // Defence in depth: the login flow already rejects non-GPM profiles; the API remains the
  // authority on every request, this only keeps the view itself from rendering for anyone else.
  const isGpm = !!user?.roles.some(
    (grant) => grant.role_name.trim().toUpperCase() === REQUIRED_PROFILE,
  );

  if (!isGpm) {
    const d = DENIED[locale];
    return (
      <main className="security-screen" dir={isRtl ? 'rtl' : 'ltr'}>
        <div className="security-card" role="alert">
          <h1 className="auth-title">{d.title}</h1>
          <p className="auth-subtitle">{d.body}</p>
          <button
            type="button"
            className="primary-btn"
            onClick={() => void handleLogout(false)}
            disabled={signingOut}
          >
            {d.signOut}
          </button>
        </div>
      </main>
    );
  }

  return (
    <Suspense
      fallback={
        <main className="security-screen" dir={isRtl ? 'rtl' : 'ltr'}>
          <div className="session-loader" role="status" aria-live="polite">
            <span className="session-dot" aria-hidden="true" />
            <span>{t.dashboard.sessionChecking}</span>
          </div>
        </main>
      }
    >
      <GpmDashboard
        lang={locale}
        onToggleLang={() => setLocale(locale === 'en' ? 'ar' : 'en')}
        userName={user?.full_name || t.dashboard.accountLabel}
        userEmail={user?.email}
        signingOut={signingOut}
        onSignOut={(all) => void handleLogout(all)}
      />
    </Suspense>
  );
}
