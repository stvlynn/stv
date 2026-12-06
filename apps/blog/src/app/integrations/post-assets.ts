/**
 * Serves the passthrough files that live next to each post (embedded HTML,
 * video) at `/blog/posts/<slug>/<file>` in dev, and copies them into the build.
 * Images are not passthrough: Astro's image pipeline owns them.
 */
import type { AstroIntegration } from 'astro';
import { createReadStream, existsSync, readdirSync, mkdirSync, copyFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blogBasePath, passthroughAssetExtensions, postsBasePath } from '../../shared/config/site';

const publicPostsPath = `${blogBasePath}${postsBasePath}`;

const mimeTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.mov': 'video/quicktime',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
};

const isPassthrough = (name: string) => (passthroughAssetExtensions as readonly string[]).includes(extname(name).toLowerCase());

export function postAssets(): AstroIntegration {
  let postsDir = '';
  return {
    name: 'post-assets',
    hooks: {
      'astro:config:done': ({ config }) => {
        postsDir = fileURLToPath(new URL('../../content/posts/', config.root));
      },
      'astro:server:setup': ({ server }) => {
        let reloadTimer: ReturnType<typeof setTimeout> | undefined;
        const reloadOnAssetChange = (file: string) => {
          const rel = relative(postsDir, file);
          if (rel.startsWith('..') || !isPassthrough(file)) return;
          clearTimeout(reloadTimer);
          reloadTimer = setTimeout(() => server.ws.send({ type: 'full-reload' }), 50);
        };
        server.watcher.on('change', reloadOnAssetChange);
        server.watcher.on('add', reloadOnAssetChange);
        server.watcher.on('unlink', reloadOnAssetChange);

        const pattern = new RegExp(`^${publicPostsPath}/([^/]+)/([^/?#]+)`);
        server.middlewares.use((req, res, next) => {
          const match = pattern.exec(decodeURIComponent(req.url ?? ''));
          if (!match || !isPassthrough(match[2])) return next();
          const file = join(postsDir, match[1], match[2]);
          if (!existsSync(file)) return next();
          const size = statSync(file).size;
          const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '');
          const start = range?.[1] ? Number(range[1]) : 0;
          const end = range?.[2] ? Number(range[2]) : size - 1;
          res.statusCode = range ? 206 : 200;
          res.setHeader('Content-Type', mimeTypes[extname(file).toLowerCase()]);
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Content-Length', end - start + 1);
          if (range) res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
          createReadStream(file, { start, end }).pipe(res);
        });
      },
      'astro:build:done': ({ dir, logger }) => {
        let copied = 0;
        for (const slug of readdirSync(postsDir)) {
          const source = join(postsDir, slug);
          if (!statSync(source).isDirectory()) continue;
          for (const name of readdirSync(source).filter(isPassthrough)) {
            const target = fileURLToPath(new URL(`.${publicPostsPath}/${slug}/`, dir));
            mkdirSync(target, { recursive: true });
            copyFileSync(join(source, name), join(target, name));
            copied += 1;
          }
        }
        logger.info(`copied ${copied} post assets`);
      },
    },
  };
}
