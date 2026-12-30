import { useAuth } from '../auth/AuthContext';
import { Photo } from '../components/Photo';
import { daysTo } from '../welcome/words';
import { HAJJ } from './hajj';
import { Soft } from './Soft';
import { Suspense, lazy, useEffect, useRef, useState, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { Sector, ShellProps } from '../dc/types';
import { BrandMark, GpmIcon, type IconName } from './icons';
import { onAsked } from './control/ask';
import { useSettings } from './settings/store';
import { useWarmth } from './warmth';
import './header.css';

// The panel brings the camp catalogue with it: it is loaded after the first screen, or when the mark is first pressed.
const ControlPanel = lazy(() => import('./control/ControlPanel').then((m) => ({ default: m.ControlPanel })));

const SettingsPanel = lazy(() => import('./settings/SettingsPanel').then((m) => ({ default: m.SettingsPanel })));

/** Screen that is currently open; drives the highlighted entry in the menu and the icon nav. */
export type HeaderScreen = 'main' | 'dash2' | 'camp' | 'qr' | 'qms' | 'tasks' | 'contractor';

type Menu = 'dash' | 'profile' | 'panel' | 'settings';
interface Item { screen: HeaderScreen; target: string; en: string; ar: string }

export const FILES: Record<HeaderScreen, string> = {
  main: 'Main.dc.html',
  dash2: '09_Dashboard2_Tents_Contractors.dc.html',
  camp: '02_Camp_Checklist_and_Tent_Grid.dc.html',
  qr: '12_QR_Codes.dc.html',
  qms: '04_QMS_Kanban_Issue_Board.dc.html',
  tasks: '06_Tasks_Board.dc.html',
  contractor: '11_Contractor_Field_Command.dc.html',
};

const DASHBOARDS: (Item & { about: [string, string] })[] = [
  { screen: 'main', target: FILES.main, en: 'Dashboard 1', ar: 'اللوحة ١', about: ['Overview', 'نظرة عامة'] },
  { screen: 'dash2', target: FILES.dash2, en: 'Dashboard 2', ar: 'اللوحة ٢', about: ['3D camps and faults', 'المخيمات والأعطال ثلاثية الأبعاد'] },
];
/** The dashboards menu opens when the pointer rests on its icon, and allows a short way off it. In milliseconds. */
const REST = 70, AWAY = 220;

const NAV: (Item & { icon: IconName })[] = [
  { screen: 'camp', target: FILES.camp, en: 'Camps and tents', ar: 'المخيمات والخيام', icon: 'camp' },
  { screen: 'qr', target: FILES.qr, en: 'QR codes', ar: 'رموز QR', icon: 'code' },
  { screen: 'qms', target: FILES.qms, en: 'QMS issues', ar: 'مشكلات الجودة', icon: 'issue' },
  { screen: 'tasks', target: FILES.tasks, en: 'Tasks', ar: 'المهام', icon: 'tasks' },
  { screen: 'contractor', target: FILES.contractor, en: 'Contractors', ar: 'المقاولون', icon: 'contractor' },
];

const SECTORS: { id: Sector; en: string; ar: string; icon: IconName }[] = [
  { id: 'Arafat', en: 'Arafat', ar: 'عرفات', icon: 'arafat' },
  { id: 'Mina', en: 'Mina', ar: 'منى', icon: 'mina' },
];

const arDigits = (s: string) => s.replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]);

/** The one header shared by every GPM screen. Rendered inside the 1920x1080 stage. */
export function GpmHeader({
  active, lang, onToggleLang, onNavigate, sector, onSector, userName, userEmail, signingOut, onSignOut, onWelcome,
}: ShellProps & { active: HeaderScreen }) {
  const [menu, setMenu] = useState<Menu | null>(null);
  const [panel, setPanel] = useState(false), [gear, setGear] = useState(false);
  const { days: showDays, heat } = useSettings(), { user, renewPhoto } = useAuth();
  const [, tick] = useState(0);
  // Each screen mounts its own header: start the loops at the page clock so they carry on across screens.
  const [phase] = useState(() => performance.now());
  const ar = lang === 'ar';
  const T = (en: string, arabic: string) => (ar ? arabic : en);
  const D = (s: string) => (ar ? arDigits(s) : s);

  useEffect(() => {
    const id = window.setInterval(() => { if (!document.hidden) tick((n) => n + 1); }, 60000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => onAsked(() => { setPanel(true); setMenu('panel'); }), []);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.gh-pop,.gh-gear,.cp,.pl')) setMenu(null);
    };
    // The two panels first go back one step on Escape and close themselves.
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && menu !== 'panel' && menu !== 'settings') setMenu(null); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  // Only a mouse can rest on the icon; touch and the keyboard open the menu with a press.
  const wait = useRef(0);
  useEffect(() => () => window.clearTimeout(wait.current), []);
  const hover = (on: boolean) => (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    window.clearTimeout(wait.current);
    wait.current = window.setTimeout(() => setMenu((m) => (m === 'panel' || m === 'settings' ? m : on ? 'dash' : m === 'dash' ? null : m)), on ? REST : AWAY);
  };

  const go = (target: string) => (e: MouseEvent) => {
    e.preventDefault();
    window.clearTimeout(wait.current);
    setMenu(null);
    onNavigate(target);
  };
  const toggle = (m: Menu) => () => setMenu((cur) => (cur === m ? null : m));

  const cur = SECTORS.find((s) => s.id === sector) ?? SECTORS[0], warm = useWarmth()[cur.id];
  // The time at the holy sites, wherever the reader sits.
  const clock = warm?.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh' });
  const days = String(daysTo(HAJJ));
  const dashLabel = T('Dashboards', 'لوحات المعلومات');
  const langLabel = T('Switch language to Arabic', 'التبديل إلى الإنجليزية');
  const opLabel = T('Profile and role · GPM', 'الملف الشخصي والدور · مدير المشروع العام');
  const dash = DASHBOARDS.find((d) => d.screen === active);

  return (
    <header className={`gph${ar ? ' gh-ar' : ''}`} dir={ar ? 'rtl' : 'ltr'}>
      <div className="gh-start">
        <div className="gh-pop">
          <button type="button" className={`gh-brand${menu === 'panel' ? ' open' : ''}`} aria-haspopup="dialog" aria-expanded={menu === 'panel'} aria-label={T('HAJJ 360, control panel', 'حج 360، لوحة التحكم')} title={T('Control panel', 'لوحة التحكم')} onClick={() => { setPanel(true); toggle('panel')(); }}><BrandMark /><span>HAJJ<b>360</b></span></button>
        </div>
        {/* The other screens cover both sectors or choose one themselves. */}
        {dash && <div className="gh-sectors" role="group" aria-label={T('Sector', 'القطاع')}>
          {SECTORS.map((s) => {
            const on = s.id === cur.id;
            const label = T(s.en, s.ar);
            return (
              <button key={s.id} type="button" className={`gh-sector${on ? ' on' : ''}`} aria-pressed={on} onClick={() => onSector(s.id)}>
                <GpmIcon name={s.icon} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>}
      </div>

      <nav className="gh-nav" aria-label={T('Global quick navigation', 'التنقل السريع')}>
        <div className="gh-pop" onPointerEnter={hover(true)} onPointerLeave={hover(false)}>
          <button type="button" className={`gh-icon${dash ? ' on' : ''}${menu === 'dash' ? ' open' : ''}`} aria-haspopup="menu" aria-expanded={menu === 'dash'} aria-label={dashLabel} onClick={(e) => ((e.nativeEvent as PointerEvent).pointerType === 'mouse' ? setMenu('dash') : toggle('dash')())}>
            <GpmIcon name="dashboard" size={24} />
            {dash && <span>{T(dash.en, dash.ar)}</span>}
            <GpmIcon name="down" size={14} className="gh-dn" />
          </button>
          <Soft>{menu === 'dash' && (
            <div className="gh-menu gh-dash" role="menu" aria-label={dashLabel}>
              {DASHBOARDS.map((i) => (
                <a key={i.target} role="menuitem" href="#" className={`gh-item${i.screen === active ? ' on' : ''}`} aria-current={i.screen === active ? 'page' : undefined} onClick={go(i.target)}>
                  <b>{T(i.en, i.ar)}</b><small>{T(...i.about)}</small>
                </a>
              ))}
            </div>
          )}</Soft>
        </div>
        {NAV.map((n) => {
          const label = T(n.en, n.ar);
          const on = n.screen === active;
          return (
            <a key={n.en} href="#" className={`gh-icon${on ? ' on' : ''}`} aria-label={label} aria-current={on ? 'page' : undefined} title={label} onClick={go(n.target)}>
              <GpmIcon name={n.icon} size={24} />
              {on && <span>{label}</span>}
            </a>
          );
        })}
      </nav>
      <i className="gh-scan" style={{ animationDelay: `-${phase % 9000}ms` }} aria-hidden="true" />

      <div className="gh-end">
        <div className="gh-tel">
          {showDays && <span title={T('Hajj countdown', 'العد التنازلي للحج')}>
            <GpmIcon name="calendar" color="#38BDF8" />
            <b>{T(`${days}d`, `${D(days)} ي`)}</b>
          </span>}
          {heat && <span title={warm ? T(`${cur.en}, ${clock} Makkah time. Calculated by MET Norway, not measured on site`, `${cur.ar}، ${D(clock!)} بتوقيت مكة. محسوبة من MET Norway وليست قياسًا في الموقع`) : T(`${cur.en}: temperature not known right now`, `${cur.ar}: درجة الحرارة غير معروفة الآن`)}>
            <GpmIcon name="heat" color="#F59E0B" />
            <b dir="ltr">{warm ? D(`${warm.c}°C`) : '–'}</b>
          </span>}
        </div>
        <button type="button" className="gh-lang" onClick={onToggleLang} aria-label={langLabel} title={langLabel}>
          <GpmIcon name="globe" size={20} />
          <span className={ar ? '' : 'on'}>EN</span>
          <span className={ar ? 'on' : ''}>عربي</span>
        </button>
        <button type="button" className={`gh-gear${menu === 'settings' ? ' open' : ''}`} aria-haspopup="dialog" aria-expanded={menu === 'settings'} aria-label={T('Settings', 'الإعدادات')} title={T('Settings', 'الإعدادات')} onClick={() => { setGear(true); toggle('settings')(); }}><GpmIcon name="settings" size={24} /></button>
        <div className="gh-pop">
          <button type="button" className="gh-op" aria-haspopup="menu" aria-expanded={menu === 'profile'} aria-label={opLabel} title={opLabel} onClick={toggle('profile')}>
            <span className="gh-av">
              <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
                <circle cx="22" cy="22" r="20.5" stroke="rgba(176,210,236,.18)" strokeWidth=".7" />
                <circle cx="22" cy="22" r="18" stroke="rgba(176,210,236,.22)" />
                <circle className="gh-arc" style={{ animationDelay: `-${phase % 8000}ms` }} cx="22" cy="22" r="20.5" stroke="#38BDF8" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="26 103" />
              </svg>
              <Photo src={user?.photo_url} onGone={renewPhoto}><span>{T('GP', 'م م')}</span></Photo>
              <i />
            </span>
            <GpmIcon name="down" size={16} />
          </button>
          <Soft>{menu === 'profile' && (
            <div className="gh-menu gh-profile" role="menu" aria-label={opLabel}>
              <div className="gh-who"><b>{userName}</b>{userEmail && <span>{userEmail}</span>}</div>
              <button type="button" role="menuitem" className="gh-item" disabled={signingOut} onClick={() => onSignOut(false)}>{T('Sign out', 'تسجيل الخروج')}</button>
              <button type="button" role="menuitem" className="gh-item" disabled={signingOut} onClick={() => onSignOut(true)}>{T('Sign out of all devices', 'تسجيل الخروج من جميع الأجهزة')}</button>
            </div>
          )}</Soft>
        </div>
      </div>
      {panel && <Suspense><ControlPanel open={menu === 'panel'} lang={lang} onClose={() => setMenu(null)} /></Suspense>}
      {gear && <Suspense><SettingsPanel open={menu === 'settings'} active={active} onClose={() => setMenu(null)} onWelcome={onWelcome} signingOut={signingOut} onSignOut={onSignOut} /></Suspense>}
    </header>
  );
}
