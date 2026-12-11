import type { Locale, Localized } from '@/shared/i18n'

/** Serializable talk data passed from Astro to the talks list. */
export interface Talk {
  /** The deck, served by the site: `/talks/<slug>/`. */
  href: string
  title: Localized<string>
  /** Where it was given, in its own name. */
  event: string
  givenAt: string
  /** The language the deck is written in. */
  lang: Locale
}
