import { useLocale } from '../i18n/LocaleContext';
import { BrandHud } from './BrandHud';
import './radar-loader.css';

/** The radar with the emblem from the login screen, in small: shown wherever something is loading. */
export function RadarLoader({ label }: { label?: string }) {
  const { t } = useLocale();
  return (
    <div className="radar-loader" role="status" aria-label={label ?? t.dashboard.loading}>
      <BrandHud />
    </div>
  );
}

/** The loader alone on a dark page. */
export function LoadingPage({ label }: { label?: string }) {
  return (
    <main className="security-screen">
      <RadarLoader label={label} />
    </main>
  );
}
