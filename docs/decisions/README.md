# Decisions

This section records architecture decision records (ADRs). Each ADR explains why a significant decision was made and what alternatives were considered.

## When to write an ADR

Write an ADR when the decision:

- Is hard to reverse.
- Affects multiple layers or teams.
- Has non-obvious trade-offs.

## Existing decisions

- [`adr-template.md`](adr-template.md) — template for new ADRs.
- [`001-astro-static-blog.md`](001-astro-static-blog.md) — Astro static site with a markdown content folder.
- [`002-navy-ink-palette.md`](002-navy-ink-palette.md) — Navy Ink colors on Sunbeam's structure, shared with stv.pm.
- [`003-home-nextjs-single-page.md`](003-home-nextjs-single-page.md) — Next.js for the homepage (from the stv.pm repository).
- [`004-monorepo.md`](004-monorepo.md) — both sites in one pnpm workspace with a shared design package.

## Naming

Use a sequential number and a short kebab-case title:

```
decisions/
  001-use-uuid-for-ids.md
  002-choose-postgresql.md
```
- [`005-unified-static-site.md`](005-unified-static-site.md) — one Astro build and Worker for the homepage and blog.
- [`006-highlight-worker.md`](006-highlight-worker.md) — a Worker script for highlight cards, shared-highlight previews and inline comments.
- [`007-telegram-stories-bot.md`](007-telegram-stories-bot.md) — a Worker that turns Telegram channel posts into stories, after the owner's approval or with an undo.
- [`008-talk-remote-relay.md`](008-talk-remote-relay.md) — a Durable Object that relays a talk's encrypted remote-control frames, without storing them.
