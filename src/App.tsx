import { AuthProvider, useAuth } from './auth/AuthContext';
import { LocaleProvider, useLocale } from './i18n/LocaleContext';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { PasswordChangePage } from './pages/PasswordChangePage';

function AppRouter() {
  const { phase } = useAuth();
  const { isRtl, t } = useLocale();

  if (phase === 'initializing') {
    return (
      <main className="security-screen" dir={isRtl ? 'rtl' : 'ltr'}>
        <div className="session-loader" role="status" aria-live="polite">
          <span className="session-dot" aria-hidden="true" />
          <span>{t.dashboard.sessionChecking}</span>
        </div>
      </main>
    );
  }

  if (phase === 'password_change_required') {
    return <PasswordChangePage />;
  }

  if (phase === 'authenticated') {
    return <DashboardPage />;
  }

  return <LoginPage />;
}

export function App() {
  return (
    <LocaleProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </LocaleProvider>
  );
}

export default App;
