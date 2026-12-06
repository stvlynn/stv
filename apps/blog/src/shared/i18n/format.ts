import { LOCALE_META, type Locale } from './locales';

export function formatDate(date: Date, locale: Locale, style: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat(
    LOCALE_META[locale].intl,
    style === 'long' ? { year: 'numeric', month: 'long', day: 'numeric' } : { month: '2-digit', day: '2-digit' },
  ).format(date);
}

/** Machine-readable date (YYYY-MM-DD) for `<time datetime>`. */
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);
