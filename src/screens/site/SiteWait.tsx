/** In place of a map while the tents are read. */
import { RadarLoader } from '../../components/RadarLoader';
import { retry, type SiteState } from './live';
import './siteWait.css';

export function SiteWait({ site, lang }: { site: SiteState; lang: 'en' | 'ar' }) {
  const T = (en: string, ar: string) => (lang === 'ar' ? ar : en);
  return <div className="site-wait">{site.state !== 'failed' ? <RadarLoader /> : <><p role="alert">{site.why ? T(site.why[0], site.why[1]) : T('The tents did not load.', 'لم يتم تحميل الخيام.')}</p><button type="button" onClick={retry}>{T('Try again', 'حاول مرة أخرى')}</button></>}</div>;
}
