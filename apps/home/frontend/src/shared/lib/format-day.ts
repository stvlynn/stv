import { LOCALE_META, type Locale } from '@/shared/i18n'

const formatters = new Map<Locale, Intl.DateTimeFormat>()

/**
 * A calendar day (a post's publish day, a talk's) in the reader's language:
 * "Sep 9, 2026", "2026年9月9日". The day is kept at 00:00 UTC, so it is
 * formatted in UTC.
 */
export function formatDay(iso: string, locale: Locale): string {
  let formatter = formatters.get(locale)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(LOCALE_META[locale].intl, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC'
    })
    formatters.set(locale, formatter)
  }
  return formatter.format(new Date(iso))
}
