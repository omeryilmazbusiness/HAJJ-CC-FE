/** Words of the scan page in the chosen language. */
import { useLocale } from '../i18n/LocaleContext';
import type { Text } from './ready';

export const useWords = () => {
  const { locale } = useLocale(), ar = locale === 'ar';
  return {
    ar,
    T: (en: string, a: string) => (ar ? a : en),
    X: (t: Text) => t[ar ? 1 : 0],
    N: (v: string | number) => (ar ? String(v).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]) : String(v)),
  };
};
