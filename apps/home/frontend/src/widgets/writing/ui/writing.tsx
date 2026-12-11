import { blogHomeUrl, type Post, postTitle, postUrl } from '@/entities/post'
import { getCopy, LOCALE_META, type Locale } from '@/shared/i18n'
import { formatDay } from '@/shared/lib'
import { QuietLink, Section } from '@/shared/ui/section'

/** The blog's latest posts, newest first, in the edition for the reader's language. */
export function Writing({ posts, locale }: { posts: Post[]; locale: Locale }) {
  const copy = getCopy(locale)
  const lang = LOCALE_META[locale].htmlLang
  return (
    <Section
      id="writing"
      title={copy.writing.title}
      action={<QuietLink href={blogHomeUrl(locale)}>{copy.writing.all}</QuietLink>}
    >
      <ul>
        {posts.map((post) => (
          <li key={post.slug}>
            <a
              href={postUrl(post, locale)}
              hrefLang={lang}
              className="list-row flex items-baseline justify-between gap-6"
            >
              <span lang={lang} className="line-clamp-2 min-w-0 sm:line-clamp-1">
                {postTitle(post, locale)}
              </span>
              <time
                dateTime={post.publishedAt.slice(0, 10)}
                className="shrink-0 text-sm text-faint tabular-nums"
              >
                {formatDay(post.publishedAt, locale)}
              </time>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  )
}
