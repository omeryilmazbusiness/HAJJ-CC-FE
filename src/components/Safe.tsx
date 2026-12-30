/** Stands around the whole app: whatever breaks in it, nobody is left in front of an empty dark page. */
import { Component, type ReactNode } from 'react';
import { useLocale } from '../i18n/LocaleContext';
import { isMissingPart, renew } from '../renew';
import { LoadingPage } from './RadarLoader';

const WORDS = {
  en: { title: 'This page could not be shown', body: 'Reload it to go on. You stay signed in.', reload: 'Reload' },
  ar: { title: 'تعذّر عرض هذه الصفحة', body: 'أعد تحميلها للمتابعة. ستبقى مسجّل الدخول.', reload: 'إعادة التحميل' },
} as const;

function Broken() {
  const { locale, isRtl } = useLocale(), w = WORDS[locale];
  return (
    <main className="security-screen" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="security-card" role="alert">
        <h1 className="auth-title">{w.title}</h1>
        <p className="auth-subtitle">{w.body}</p>
        <button type="button" className="primary-btn" onClick={() => window.location.reload()}>{w.reload}</button>
      </div>
    </main>
  );
}

export class Safe extends Component<{ children: ReactNode }, { state: 'fine' | 'renewing' | 'broken' }> {
  state = { state: 'fine' as 'fine' | 'renewing' | 'broken' };
  // Until it is clear whether the page opens anew, the small radar shows.
  static getDerivedStateFromError() { return { state: 'renewing' as const }; }
  componentDidCatch(e: unknown) { if (!isMissingPart(e) || !renew(e)) this.setState({ state: 'broken' }); }
  render() {
    const { state } = this.state;
    return state === 'fine' ? this.props.children : state === 'renewing' ? <LoadingPage /> : <Broken />;
  }
}
