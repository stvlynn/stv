import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { InfoPage } from '@entities/info-page';
import type { Post } from '@entities/post';
import { localizePath, type Locale } from '@shared/i18n';

/** What an Open Graph card shows; one card per page and locale. */
export type Card =
  | { kind: 'site'; locale: Locale }
  | { kind: 'post'; locale: Locale; title: string; cover: Buffer }
  | { kind: 'page'; locale: Locale; title: string };

export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;

/** Public path of a card image; the route files under `pages/[...locale]/og/` serve them. */
export const ogImagePath = {
  site: (locale: Locale) => localizePath(locale, '/og/site.jpg'),
  post: (locale: Locale, id: string) => localizePath(locale, `/og/posts/${id}.jpg`),
  page: (locale: Locale, id: string) => localizePath(locale, `/og/pages/${id}.jpg`),
};

export const siteCard = (locale: Locale): Card => ({ kind: 'site', locale });

/**
 * The cover is read from the source file beside the post. Posts name it
 * `cover.<ext>` (see docs/frontend/markdown.md); Astro does not expose the
 * source path of an imported image.
 */
export async function postCard(post: Post, locale: Locale): Promise<Card> {
  const cover = join(dirname(resolve(post.filePath!)), `cover.${post.data.cover.format}`);
  return {
    kind: 'post',
    locale,
    title: post.data.title[locale],
    cover: await readFile(cover),
  };
}

export const pageCard = (page: InfoPage, locale: Locale): Card => ({ kind: 'page', locale, title: page.data.title[locale] });
