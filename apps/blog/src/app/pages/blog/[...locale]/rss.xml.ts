import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts, postPath } from '@entities/post';
import { localeFromParam, localeParams, localizePath, t } from '@shared/i18n';

const legacyOrigin = 'https://blog.stv.pm';

export const getStaticPaths = localeParams;

export async function GET(context: APIContext) {
  const locale = localeFromParam(context.params.locale);
  const posts = await getPosts();
  return rss({
    title: t(locale, 'site.title'),
    description: t(locale, 'site.description'),
    site: context.site!,
    items: posts.map((post) => ({
      title: post.data.title[locale],
      description: post.data.summary[locale],
      pubDate: post.data.date,
      link: localizePath(locale, postPath(post.id)),
      // Chinese and English feeds preserve the original blog.stv.pm permalink as their permanent GUID;
      // newer locales (ja) use their canonical stv.pm permalink.
      customData: `<guid isPermaLink="true">${
        locale === 'zh' || locale === 'en'
          ? new URL(`${locale === 'en' ? '/en' : ''}${postPath(post.id)}`, legacyOrigin)
          : new URL(localizePath(locale, postPath(post.id)), context.site!)
      }</guid>`,
      categories: post.data.topics,
    })),
  });
}
