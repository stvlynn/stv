import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import remarkDirective from 'remark-directive';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

import { site } from './src/shared/config/site';
import { remarkBlogDirectives } from './src/app/markdown/remark-blog-directives';
import { remarkHtmlEmbed } from './src/app/markdown/remark-html-embed';
import { rehypeFigures } from './src/app/markdown/rehype-figures';
import { rehypeInternalLinks } from './src/app/markdown/rehype-internal-links';
import { rehypeTextBlocks } from './src/app/markdown/rehype-text-blocks';
import { postAssets } from './src/app/integrations/post-assets';
import { talkDecks } from './src/app/integrations/talk-decks';

export default defineConfig({
  site: site.url,
  srcDir: './src/app',
  devToolbar: { enabled: false },
  trailingSlash: 'always',
  build: { format: 'directory' },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  integrations: [react(), sitemap(), postAssets(), talkDecks()],
  image: { layout: 'constrained', responsiveStyles: true },
  markdown: {
    syntaxHighlight: { type: 'shiki', excludeLangs: ['mermaid', 'math'] },
    shikiConfig: {
      themes: { light: 'github-light', dark: 'vitesse-dark' },
      defaultColor: false,
      wrap: false,
    },
    processor: unified({
      remarkPlugins: [remarkMath, remarkDirective, remarkBlogDirectives, remarkHtmlEmbed],
      rehypePlugins: [[rehypeKatex, { strict: false }], rehypeFigures, rehypeInternalLinks, rehypeTextBlocks],
    }),
  },
  vite: {
    plugins: [tailwindcss()],
    // The homepage, shared packages, content and pnpm's store live outside this app.
    // Disable FSEvents so Chokidar uses Node's kqueue watcher instead of fsevents@2.3.3,
    // which drops change events on macOS 26 and prevents live reload.
    server: {
      fs: { allow: ['.', '../home', '../../packages', '../../content', '../../node_modules'] },
      watch: {
        useFsEvents: false,
        ignored: ['**/.wrangler/**', '**/dist/**'],
      },
    },
  },
});
