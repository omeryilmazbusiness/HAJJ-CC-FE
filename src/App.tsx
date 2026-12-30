import { AuthProvider, useAuth } from './auth/AuthContext';
import { opened } from './auth/returned';
import { LoadingPage } from './components/RadarLoader';
import { Safe } from './components/Safe';
import { LocaleProvider, useLocale } from './i18n/LocaleContext';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { PasswordChangePage } from './pages/PasswordChangePage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';

function AppRouter() {
  const { phase } = useAuth();
  const { t } = useLocale();

  if (phase === 'initializing') {
    return <LoadingPage label={t.dashboard.sessionChecking} />;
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
      <Safe>
        {opened.reset !== null ? <ResetPasswordPage token={opened.reset} /> : <AuthProvider>
          <AppRouter />
        </AuthProvider>}
      </Safe>
    </LocaleProvider>
  );
}

export default App;
