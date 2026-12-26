import { AuthProvider, useAuth } from './auth/AuthContext';
import { LoadingPage } from './components/RadarLoader';
import { LocaleProvider, useLocale } from './i18n/LocaleContext';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { PasswordChangePage } from './pages/PasswordChangePage';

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
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </LocaleProvider>
  );
}

export default App;
