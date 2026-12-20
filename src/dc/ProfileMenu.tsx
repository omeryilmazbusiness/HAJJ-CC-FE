import { useEffect, useState } from 'react';
import type { ShellProps } from './types';

const L = {
  en: { out: 'Sign out', all: 'Sign out of all devices', acct: 'Account' },
  ar: { out: 'تسجيل الخروج', all: 'تسجيل الخروج من جميع الأجهزة', acct: 'الحساب' },
} as const;

/** Invisible hit-area over the design's profile chip that opens the session menu (sign out). */
export function ProfileMenu({ lang, userName, userEmail, signingOut, onSignOut }: ShellProps) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => {
      if (!(e.target as HTMLElement).closest('.dcm')) setOpen(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', off);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', key); };
  }, [open]);
  const t = L[lang];
  return (
    <span className={`dcm${open ? ' open' : ''}`}>
      <button type="button" className="dcm-btn" aria-haspopup="menu" aria-expanded={open} aria-label={t.acct} title={t.acct} onClick={() => setOpen((o) => !o)} />
      {open && (
        <div className="dcm-menu" role="menu" aria-label={t.acct}>
          <div className="dcm-who"><b>{userName}</b>{userEmail && <span>{userEmail}</span>}</div>
          <button type="button" role="menuitem" className="dcm-item" disabled={signingOut} onClick={() => onSignOut(false)}>{t.out}</button>
          <button type="button" role="menuitem" className="dcm-item" disabled={signingOut} onClick={() => onSignOut(true)}>{t.all}</button>
        </div>
      )}
    </span>
  );
}
