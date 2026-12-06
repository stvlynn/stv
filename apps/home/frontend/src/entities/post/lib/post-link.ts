import { blogLocalePath } from '@stv/i18n'
import type { Locale } from '@/shared/i18n'
import type { Post } from '../model/types'

/** The post on the blog, in the edition for the reader's language. */
export function postUrl(post: Pick<Post, 'slug'>, locale: Locale): string {
  return blogLocalePath(locale, `/posts/${post.slug}/`)
}

/** The post's title in the reader's language. */
export function postTitle(post: Pick<Post, 'title'>, locale: Locale): string {
  return post.title[locale]
}

/** The blog's home page in the reader's language. */
export function blogHomeUrl(locale: Locale): string {
  return blogLocalePath(locale, '/')
}
