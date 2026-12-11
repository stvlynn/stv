/**
 * Serves each talk's built deck, `content/talks/<slug>/slides/`, at
 * `/talks/<slug>/` in dev, and copies it into the build as it is. A deck is
 * a finished static site with its own scripts and styles: nothing here
 * rewrites it.
 */
import type { AstroIntegration } from 'astro';
import { cpSync, createReadStream, existsSync, readdirSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { talksBasePath, talkToolPaths } from '../../shared/config/site';

const SLIDES = 'slides';

const mimeTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
};

export function talkDecks(): AstroIntegration {
  let talksDir = '';
  /** Every talk folder; each must hold a built deck, or the homepage would link to nothing. */
  const decks = () =>
    readdirSync(talksDir)
      .filter((slug) => statSync(join(talksDir, slug)).isDirectory())
      .map((slug) => {
        if ((Object.values(talkToolPaths) as string[]).includes(slug)) {
          throw new Error(`content/talks/${slug}: /talks/${slug}/ is reserved for the deck console and remote`);
        }
        if (!existsSync(join(talksDir, slug, SLIDES, 'index.html'))) {
          throw new Error(`content/talks/${slug}: no deck at ${SLIDES}/index.html`);
        }
        return slug;
      });
  return {
    name: 'talk-decks',
    hooks: {
      'astro:config:done': ({ config }) => {
        talksDir = fileURLToPath(new URL('../../content/talks/', config.root));
      },
      'astro:server:setup': ({ server }) => {
        const pattern = new RegExp(`^${talksBasePath}/([^/?#]+)(/[^?#]*)?`);
        server.middlewares.use((req, res, next) => {
          const match = pattern.exec(decodeURIComponent(req.url ?? ''));
          if (!match) return next();
          const [, slug, rest] = match;
          const deck = join(talksDir, slug, SLIDES);
          if (!existsSync(deck)) return next();
          if (!rest) {
            res.statusCode = 308;
            res.setHeader('Location', `${talksBasePath}/${slug}/`);
            return res.end();
          }
          const file = normalize(join(deck, rest.endsWith('/') ? `${rest}index.html` : rest));
          const type = mimeTypes[extname(file).toLowerCase()];
          if (!file.startsWith(deck + sep) || !type || !existsSync(file)) return next();
          res.setHeader('Content-Type', type);
          res.setHeader('Cache-Control', 'no-cache');
          createReadStream(file).pipe(res);
        });
      },
      'astro:build:done': ({ dir, logger }) => {
        const slugs = decks();
        for (const slug of slugs) {
          const target = fileURLToPath(new URL(`.${talksBasePath}/${slug}/`, dir));
          cpSync(join(talksDir, slug, SLIDES), target, {
            recursive: true,
            filter: (source) => !source.endsWith('.DS_Store'),
          });
        }
        logger.info(`copied ${slugs.length} talk decks`);
      },
    },
  };
}
