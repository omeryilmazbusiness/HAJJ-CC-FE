import { Suspense, lazy, startTransition, useEffect, useState, type ComponentType } from 'react';
import { REQUIRED_PROFILE } from '../auth/apiClient';
import { useAuth } from '../auth/AuthContext';
import { LoadingPage } from '../components/RadarLoader';
import type { Sector, ShellProps } from '../dc/types';
import { useLocale } from '../i18n/LocaleContext';
import { setWelcoming, welcomeDue } from '../renew';
import { openSettings, settings } from '../shell/settings/store';
import { Switch } from '../shell/Soft';

// The command center is a large, animation-heavy view: keep it out of the login bundle.
const loadGpmDashboard = () => import('../dashboard/GpmDashboard');
const loadDashboard2 = () => import('../dashboard2/Dashboard2');
const loadTentsScreen = () => import('../screens/tents/TentsScreen');
const loadQmsIssueBoard = () => import('../screens/qms/QmsIssueBoard');
const loadQrScreen = () => import('../screens/qr/QrScreen');
const loadTasksBoard = () => import('../screens/tasks/TasksBoard');
const loadContractorCommand = () => import('../screens/contractor/ContractorCommand');
const loadControlPanel = () => import('../shell/control/ControlPanel');
const loadSettingsPanel = () => import('../shell/settings/SettingsPanel');
const Welcome = lazy(() => import('../welcome/WelcomeScreen'));
const GpmDashboard = lazy(loadGpmDashboard);
const Dashboard2 = lazy(loadDashboard2);
const TentsScreen = lazy(loadTentsScreen);
const QmsIssueBoard = lazy(loadQmsIssueBoard);
const QrScreen = lazy(loadQrScreen);
const TasksBoard = lazy(loadTasksBoard);
const ContractorCommand = lazy(loadContractorCommand);
const LOADERS = [loadGpmDashboard, loadDashboard2, loadTentsScreen, loadQmsIssueBoard, loadQrScreen, loadTasksBoard, loadContractorCommand, loadControlPanel, loadSettingsPanel];

type View = 'main' | 'dash2' | 'camp' | 'qr' | 'qms' | 'tasks' | 'contractor';
// Design file name -> screen. Files without a screen on the canvas (05, 07, 08) are ignored.
const ROUTES: Record<string, View> = {
  'Main.dc.html': 'main',
  '09_Dashboard2_Tents_Contractors.dc.html': 'dash2',
  '02_Camp_Checklist_and_Tent_Grid.dc.html': 'camp',
  '04_QMS_Kanban_Issue_Board.dc.html': 'qms',
  '12_QR_Codes.dc.html': 'qr',
  '06_Tasks_Board.dc.html': 'tasks',
  '11_Contractor_Field_Command.dc.html': 'contractor',
};

const SCREENS: Record<View, ComponentType<ShellProps>> = {
  main: GpmDashboard,
  dash2: Dashboard2,
  camp: TentsScreen,
  qr: QrScreen,
  qms: QmsIssueBoard,
  tasks: TasksBoard,
  contractor: ContractorCommand,
};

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
  const { user, signedIn, logout, logoutAll } = useAuth();
  const { locale, isRtl, t, setLocale } = useLocale();
  const [signingOut, setSigningOut] = useState(false);
  // Everybody has their own settings; they decide what opens first.
  const [first] = useState(() => { openSettings(user?.id ?? ''); return settings(); });
  // The film and the quick start open after every sign-in, not after a reload; unless the page had to be opened anew before they were seen.
  const [welcome, setWelcome] = useState((signedIn || welcomeDue) && first.film);
  useEffect(() => setWelcoming(welcome), [welcome]);
  const [view, setView] = useState<View>(first.screen);
  const [sector, setSector] = useState<Sector>(first.sector);
  const onNavigate = (target: string) => {
    const next = ROUTES[target];
    // A transition keeps the current screen, header included, until the next one is ready to paint.
    if (next) startTransition(() => setView(next));
  };

  // Whoever signs in next may see other issues, tasks and people.
  useEffect(() => () => { void import('../screens/qms/issues').then((m) => m.forget()); void import('../screens/tasks/data').then((m) => m.forget()); void import('../screens/contractor/firms').then((m) => m.forget()); void import('../dashboard/data').then((m) => m.forget()); void import('../shell/settings/company').then((m) => m.forget()); void import('../screens/site/contractors').then((m) => m.forget()); void import('../screens/site/live').then((m) => m.forget()); }, []);
  useEffect(() => {
    document.title = t.dashboardTitle;
  }, [t.dashboardTitle]);

  // Defence in depth: the login flow already rejects non-GPM profiles; the API remains the
  // authority on every request, this only keeps the view itself from rendering for anyone else.
  const isGpm = !!user?.roles.some(
    (grant) => grant.role_name.trim().toUpperCase() === REQUIRED_PROFILE,
  );

  // Fetch the other screens once the first one is up, so switching does not wait for the network.
  useEffect(() => {
    if (!isGpm) return;
    const id = window.setTimeout(() => LOADERS.forEach((load) => void load().catch(() => undefined)), 1500);
    return () => window.clearTimeout(id);
  }, [isGpm]);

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

  const shell: ShellProps = {
    lang: locale,
    onToggleLang: () => setLocale(locale === 'en' ? 'ar' : 'en'),
    onNavigate,
    sector,
    onSector: setSector,
    userName: user?.full_name || t.dashboard.accountLabel,
    userEmail: user?.email,
    onWelcome: () => startTransition(() => setWelcome(true)),
    signingOut,
    onSignOut: (all) => void handleLogout(all),
  };
  const Screen = SCREENS[view];

  return (
    <Suspense fallback={<LoadingPage />}>
      <Switch id={welcome ? 'welcome' : view} load>
        {welcome ? <Welcome company={user?.tenant} lang={locale} onLang={shell.onToggleLang} onDone={() => setWelcome(false)} /> : <Screen {...shell} />}
      </Switch>
    </Suspense>
  );
}
