/**
 * The Worker's view of highlights. The rules are the browser's own
 * (`src/entities/highlight/model`, pure TypeScript), so an anchor means the
 * same passage on both sides.
 */
import {
  DEFAULT_BLOG_LOCALE,
  LOCALES,
  blogLocaleBase,
  isLocale,
  type Locale,
} from '@stv/i18n';
import { blogBasePath, postsBasePath, site } from '../../src/shared/config/site';

export {
  HIGHLIGHT_PARAM,
  parseAnchor,
  passageOf,
  postTextPath,
  quoteCardPath,
  serializeAnchor,
  truncate,
  type Anchor,
  type Passage,
  type PostText,
  type QuoteCardLayout,
} from '../../src/entities/highlight/model/anchor';
export { COMMENT_TEXT_LENGTH, commentBody, highlightUrl, parseCommentHtml } from '../../src/entities/highlight/model/comment';
export type { Note } from '../../src/entities/highlight/model/note';
export { NOTES_API_PATH } from '../../src/entities/highlight/model/note';
export { DEFAULT_BLOG_LOCALE, LOCALES, blogBasePath, blogLocaleBase as localeBase, isLocale, site, type Locale };

/** A post id as the site writes them; anything else is not a post. */
export const isPostId = (value: string) => /^[a-z0-9][a-z0-9-]{0,80}$/.test(value);

/** The public address of a post in a locale. */
export const postUrl = (locale: Locale, id: string) => new URL(`${blogLocaleBase(locale)}${postsBasePath}/${id}/`, site.url).href;

/** Whether a URL is the post's page, in any published locale. */
export function isPostPage(url: URL, id: string): boolean {
  if (url.host !== new URL(site.url).host) return false;
  return LOCALES.some((locale) => url.pathname === `${blogLocaleBase(locale)}${postsBasePath}/${id}/`);
}
