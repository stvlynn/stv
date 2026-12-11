# Architecture

```text
content/       ─────► Astro collections ──► apps/blog (routes, shell, blog UI) ──► dist/ ──► stv-site Worker
apps/home/     ──────────────────────────► React homepage and photo snapshot
Telegram channel ──► stv-stories-bot Worker (apps/home/worker) ──► story issues on stvlynn/stv
packages/design/ ────────────────────────► Shared typography, colors, motion and material tokens
packages/i18n/   ────────────────────────► Shared trilingual (en, ja, zh) locale metadata and route helpers
packages/music/  ────────────────────────► Shared track model, song/lyrics lookup and YouTube embed protocol
```

The Astro application owns the shared document shell and all routes. `@stv/home` is a workspace package of React views, locale dictionaries, snapshot tooling, and the GitHub adapter for the notes and stories (read in the browser, expired by a scheduled job). The build itself makes no GitHub request. A second Worker, the stories bot, opens story issues from the owner's Telegram channel posts ([ADR 007](../decisions/007-telegram-stories-bot.md)). The Astro homepage route reads the same posts collection as the blog, and the talks collection (`content/talks/`, whose built decks are copied to `/talks/<slug>/`), and passes serializable data into the React component. The photo updater writes a checked-in snapshot separately from the site build.

- [Homepage source and runtime](home.md)
- [Blog content model and routes](blog.md)
- [Cloudflare configuration](../operations/deployment.md)
- [Quality gates](../quality/testing.md)
