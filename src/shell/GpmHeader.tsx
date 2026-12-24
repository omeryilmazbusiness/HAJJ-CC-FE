import { Soft } from './Soft';
import { useEffect, useState, type MouseEvent } from 'react';
import type { Sector, ShellProps } from '../dc/types';
import './header.css';

/** Screen that is currently open; drives the highlighted entry in the menu and the icon nav. */
export type HeaderScreen = 'main' | 'dash2' | 'camp' | 'qms' | 'tasks' | 'contractor';

interface Item { screen: HeaderScreen | null; target: string; en: string; ar: string }

const FILES: Record<HeaderScreen, string> = {
  main: 'Main.dc.html',
  dash2: '09_Dashboard2_Tents_Contractors.dc.html',
  camp: '02_Camp_Checklist_and_Tent_Grid.dc.html',
  qms: '04_QMS_Kanban_Issue_Board.dc.html',
  tasks: '06_Tasks_Board.dc.html',
  contractor: '11_Contractor_Field_Command.dc.html',
};

const DASHBOARDS: Item[] = [
  { screen: 'main', target: FILES.main, en: 'Executive Command Overview', ar: 'نظرة القيادة التنفيذية' },
  { screen: 'dash2', target: FILES.dash2, en: '3D Camp & Critical Fault Telemetry', ar: 'القياس ثلاثي الأبعاد للمخيمات والأعطال الحرجة' },
  { screen: 'camp', target: FILES.camp, en: 'Camp Checklist & Tent Grid', ar: 'قائمة فحص المخيم وشبكة الخيام' },
  { screen: 'qms', target: FILES.qms, en: 'QMS Issue Board', ar: 'لوحة مشكلات الجودة' },
  { screen: null, target: '05_Pilgrim_Support_Omnichannel.dc.html', en: 'Pilgrim Support Omnichannel', ar: 'دعم الحجاج متعدد القنوات' },
  { screen: 'tasks', target: FILES.tasks, en: 'Tasks Board', ar: 'لوحة المهام' },
  { screen: 'contractor', target: FILES.contractor, en: 'Contractor & Field Command', ar: 'قيادة المقاولين والميدان' },
];

const NAV: (Item & { d: string })[] = [
  { screen: 'camp', target: FILES.camp, en: 'Sector Breakdown', ar: 'تفصيل القطاعات', d: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5' },
  { screen: 'qms', target: FILES.qms, en: 'QMS Feed', ar: 'مشكلات الجودة', d: 'M12 3l10 18H2L12 3zM12 10v5M12 18v.5' },
  { screen: 'tasks', target: FILES.tasks, en: 'Task Board', ar: 'لوحة المهام', d: 'M9 4h6a1 1 0 011 1v1H8V5a1 1 0 011-1zM6 6h12a1 1 0 011 1v13H5V7a1 1 0 011-1zM9 13l2 2 4-4' },
  { screen: 'contractor', target: FILES.contractor, en: 'Personnel', ar: 'الكوادر', d: 'M16 19v-1.5a3.5 3.5 0 00-3.5-3.5h-5A3.5 3.5 0 004 17.5V19M10 11a3 3 0 100-6 3 3 0 000 6zM20 19v-1.5a3.5 3.5 0 00-2.5-3.3M15.5 5.2a3 3 0 010 5.6' },
];

const SECTORS: { id: Sector; en: string; ar: string; d: string; temp: string }[] = [
  { id: 'Arafat', en: 'Arafat', ar: 'عرفات', d: 'M3 20l6.5-11 4 6.5 2.5-3.5L21 20H3z', temp: '43°C' },
  { id: 'Mina', en: 'Mina', ar: 'منى', d: 'M3 20L12 4l9 16H3zM12 4v16M9 20l3-6 3 6', temp: '41°C' },
];

// MOCK countdown target, fixed once per page load so every screen shows the same value.
const HAJJ_AT = Date.now() + ((15 * 24 + 22) * 60 + 42) * 60000;

const arDigits = (s: string) => s.replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]);

function Icon({ d, size = 22, stroke = 'currentColor', width = 2 }: { d: string; size?: number; stroke?: string; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** The one header shared by every GPM screen. Rendered inside the 1920x1080 stage. */
export function GpmHeader({
  active, lang, onToggleLang, onNavigate, sector, onSector, userName, userEmail, signingOut, onSignOut,
}: ShellProps & { active: HeaderScreen }) {
  const [menu, setMenu] = useState<'dash' | 'profile' | null>(null);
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

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.gh-pop')) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  const go = (target: string) => (e: MouseEvent) => {
    e.preventDefault();
    setMenu(null);
    onNavigate(target);
  };
  const toggle = (m: 'dash' | 'profile') => () => setMenu((cur) => (cur === m ? null : m));

  const cur = SECTORS.find((s) => s.id === sector) ?? SECTORS[0];
  const days = String(Math.floor(Math.max(0, HAJJ_AT - Date.now()) / 86400000));
  const dashLabel = T('Dashboards', 'لوحات المعلومات');
  const langLabel = T('Switch language to Arabic', 'التبديل إلى الإنجليزية');
  const opLabel = T('Profile and role · GPM', 'الملف الشخصي والدور · مدير المشروع العام');
  // Screens without an icon of their own are represented by the dashboards icon.
  const dashActive = !NAV.some((n) => n.screen === active);

  return (
    <header className={`gph${ar ? ' gh-ar' : ''}`} dir={ar ? 'rtl' : 'ltr'}>
      <div className="gh-start">
        <span className="gh-brand">HAJJ 360</span>
        <div className="gh-sectors" role="group" aria-label={T('Sector', 'القطاع')}>
          {SECTORS.map((s) => {
            const on = s.id === cur.id;
            const label = T(s.en, s.ar);
            return (
              <button key={s.id} type="button" className={`gh-sector${on ? ' on' : ''}`} aria-pressed={on} aria-label={label} title={label} onClick={() => onSector(s.id)}>
                <Icon d={s.d} size={20} />
                {on && <span>{label}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <nav className="gh-nav" aria-label={T('Global quick navigation', 'التنقل السريع')}>
        <div className="gh-pop">
          <button type="button" className={`gh-icon${dashActive ? ' on' : ''}${menu === 'dash' ? ' open' : ''}`} aria-haspopup="menu" aria-expanded={menu === 'dash'} aria-label={dashLabel} title={dashLabel} onClick={toggle('dash')}>
            <Icon d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
          </button>
          <Soft>{menu === 'dash' && (
            <div className="gh-menu gh-dash" role="menu" aria-label={dashLabel}>
              {DASHBOARDS.map((i) => (
                <a key={i.target} role="menuitem" href="#" className={`gh-item${i.screen === active ? ' on' : ''}`} aria-current={i.screen === active ? 'page' : undefined} onClick={go(i.target)}>
                  {T(i.en, i.ar)}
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
              <Icon d={n.d} />
            </a>
          );
        })}
      </nav>
      <i className="gh-scan" style={{ animationDelay: `-${phase % 9000}ms` }} aria-hidden="true" />

      <div className="gh-end">
        <div className="gh-tel">
          <span title={T('Hajj countdown', 'العد التنازلي للحج')}>
            <Icon d="M7 3v3M17 3v3M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM4 9.5h16M8 14h3" size={20} stroke="#38BDF8" width={1.9} />
            <b>{T(`${days}d`, `${D(days)} ي`)}</b>
          </span>
          <i />
          <span title={T(`${cur.en} temperature`, `حرارة ${cur.ar}`)}>
            <Icon d="M14 14.8V5a2 2 0 10-4 0v9.8a4 4 0 104 0z" size={20} stroke="#F59E0B" width={1.9} />
            <b>{D(cur.temp)}</b>
          </span>
          <i />
        </div>
        <button type="button" className="gh-lang" onClick={onToggleLang} aria-label={langLabel} title={langLabel}>
          <Icon d="M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" size={18} stroke="#94A3B8" width={1.8} />
          <span className={ar ? '' : 'on'}>EN</span>
          <i />
          <span className={ar ? 'on' : ''}>عربي</span>
        </button>
        <div className="gh-pop">
          <button type="button" className="gh-op" aria-haspopup="menu" aria-expanded={menu === 'profile'} aria-label={opLabel} title={opLabel} onClick={toggle('profile')}>
            <span className="gh-av">
              <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
                <circle cx="22" cy="22" r="20.5" stroke="rgba(176,210,236,.18)" strokeWidth=".7" />
                <circle cx="22" cy="22" r="18" stroke="rgba(176,210,236,.22)" />
                <circle className="gh-arc" style={{ animationDelay: `-${phase % 8000}ms` }} cx="22" cy="22" r="20.5" stroke="#38BDF8" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="26 103" />
              </svg>
              <span>{T('GP', 'م م')}</span>
              <i />
            </span>
            <Icon d="M6 9l6 6 6-6" size={14} />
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
    </header>
  );
}
