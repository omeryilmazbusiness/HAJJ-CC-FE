import { useEffect, useState } from 'react';
import { LogOut, Shield } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useLocale } from '../i18n/LocaleContext';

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

  return (
    <div className="dashboard-shell" dir={isRtl ? 'rtl' : 'ltr'}>
      <header className="dashboard-topbar">
        <div className="dashboard-brand">
          <span className="brand-mark">{t.brandMark}</span>
          <span className="dashboard-sep" aria-hidden="true">/</span>
          <span className="dashboard-account">{t.dashboard.accountLabel}</span>
          <span className="profile-badge">
            <Shield size={12} />
            <span>{t.dashboard.profileBadge}</span>
          </span>
        </div>

        <div className="dashboard-actions">
          <div className="dashboard-user">
            <span className="dashboard-user-name">
              {user?.full_name || t.dashboard.accountLabel}
            </span>
            {user?.email && (
              <span className="dashboard-user-email" dir="ltr">
                {user.email}
              </span>
            )}
          </div>

          <div
            className="lang-switcher lang-switcher--inline"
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

          <button
            type="button"
            className="topbar-btn topbar-btn--ghost"
            onClick={() => void handleLogout(true)}
            disabled={signingOut}
            title={t.dashboard.signOutAll}
          >
            {t.dashboard.signOutAll}
          </button>

          <button
            type="button"
            className="topbar-btn"
            onClick={() => void handleLogout(false)}
            disabled={signingOut}
          >
            <LogOut size={14} />
            <span>{signingOut ? t.dashboard.signingOut : t.dashboard.signOut}</span>
          </button>
        </div>
      </header>

      <main className="dashboard-canvas" aria-label={t.dashboard.emptyTitle}>
        <div className="dashboard-empty">
          <div className="dashboard-empty-badge">
            {t.dashboard.accountLabel} · {t.dashboard.profileBadge}
          </div>
          <h1 className="dashboard-empty-title">{t.dashboard.emptyTitle}</h1>
          <p className="dashboard-empty-subtitle">{t.dashboard.emptySubtitle}</p>
        </div>
      </main>
    </div>
  );
}
