import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { topicSlugs } from '@entities/topic';
import { youtubeVideoId } from '@entities/track';
import { loadTrack } from './music';
import { locales } from '@shared/i18n';
import { talkLinkName } from '@shared/config/site';

const localized = z.object(Object.fromEntries(locales.map((locale) => [locale, z.string()])) as Record<(typeof locales)[number], z.ZodString>);

/**
 * A song to play beside the text: a YouTube Music (or YouTube) watch link,
 * resolved here, while the content syncs, into the song and its lyrics. The
 * build copies `public/` before it renders pages, so the cover the lookup
 * stores there must exist by then.
 */
const music = z
  .url()
  .refine((link) => youtubeVideoId(link) !== null, { message: 'music: expected a YouTube Music link, https://music.youtube.com/watch?v=<id>' })
  .transform((link) => loadTrack(link))
  .optional();

const posts = defineCollection({
  loader: glob({
    pattern: '*/index.md',
    base: '../../content/posts',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: ({ image }) =>
    z.object({
      title: localized,
      summary: localized,
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      tags: z.array(z.string()).default([]),
      topics: z.array(z.enum(topicSlugs)).min(1),
      icon: z.string().optional(),
      cover: image(),
      lang: z.enum(locales),
      notion: z.string().optional(),
      draft: z.boolean().default(false),
      /** The body was polished with AI; the post then ends with a note saying so. */
      aiAssisted: z.boolean().default(false),
      /** Names, identifying details or circumstances were changed; the closing note says so. */
      detailsAltered: z.boolean().default(false),
      music,
    }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: '../../content/pages' }),
  schema: z.object({
    title: localized,
    summary: localized,
    order: z.number(),
    lang: z.enum(locales),
    notion: z.string().optional(),
    music,
  }),
});

/** Terms a post can explain with `:term[…]{#id}`, one file per term: `content/glossary/<id>.yaml`. */
const glossary = defineCollection({
  loader: glob({ pattern: '*.yaml', base: '../../content/glossary' }),
  schema: z.object({
    term: localized,
    definition: localized,
    /** Where to read more about it. */
    source: z.url().optional(),
  }),
});

/**
 * Talks, one folder each: `content/talks/<slug>/talk.yaml` describes it, and
 * `slides/` holds the built deck, served verbatim at `/talks/<slug>/`.
 */
const talks = defineCollection({
  loader: glob({
    pattern: '*/talk.yaml',
    base: '../../content/talks',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: z.object({
    title: localized,
    /** Where it was given, in its own name: "muShenzhen × AAIF". */
    event: z.string(),
    date: z.coerce.date(),
    /** The language served at the deck's root. */
    lang: z.enum(locales),
    /** Additional editions under slides/<locale>/. */
    translations: z.array(z.enum(locales)).default([]),
    /** Short links for slide QR codes: `/talks/<slug>/<name>` redirects to the URL. */
    links: z.record(z.string().regex(talkLinkName), z.url({ protocol: /^https$/ })).default({}),
  }),
});

export const collections = { posts, pages, glossary, talks };
