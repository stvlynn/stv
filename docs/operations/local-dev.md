# Local development

```sh
nvm use
corepack enable
make dev
```

Open `http://localhost:4321/` for the homepage, `/ja/` and `/zh/` for its translations, and `/blog/` or `/blog/en/` for the blog. Astro serves embedded HTML, PDF and video at `/blog/posts/<slug>/<file>`.

`make dev` installs workspace dependencies, stops the project's existing Astro dev server, and starts a fresh one. After installing, use `pnpm dev` to start Astro directly. Edits across `apps/blog`, `apps/home`, `packages/*`, and `content/` reload automatically (`apps/blog/astro.config.ts` disables FSEvents in Vite's watcher so macOS uses Node's kqueue watcher reliably).

## Writing

1. Create `content/posts/<slug>/index.md` with the frontmatter in [the Markdown guide](../frontend/markdown.md).
2. Put `cover.jpg` or `cover.png`, and any images, HTML demos or videos, in the same directory.
3. Use `pnpm check` to validate the content schema. New topics require a slug in `apps/blog/src/entities/topic/model/topics.ts` and a name in both blog dictionaries.

The first build optimizes every image. Later builds reuse `apps/blog/node_modules/.astro`. If a Markdown plugin change appears stale, restart after removing the data-store cache under `apps/blog/.astro` and `apps/blog/node_modules/.astro`.

## Updating the gallery

Export `UNSPLASH_ACCESS_KEY` and run `pnpm refresh:photos`. Review and commit the resulting `apps/home/photos.json` with the update. The command validates every returned photo and replaces the snapshot only after a successful fetch. `UNSPLASH_USERNAME` and `UNSPLASH_API_URL` can point to another profile or a local test stub. Ordinary builds read the checked-in snapshot.

## Adding a talk

Each talk is a folder, `content/talks/<slug>/`, served at `/talks/<slug>/` and listed in the homepage's Talks section ([homepage](../project/home.md#talks)):

```text
content/talks/<slug>/
  talk.yaml     title (en, ja, zh), event, date, lang (the default deck language)
                and optional translations (additional locale codes)
  slides/
    index.html            default edition at /talks/<slug>/
    <locale>/index.html   additional edition at /talks/<slug>/<locale>/
    assets/               assets shared by the editions
```

Use the [`talk-slides` skill](../../.claude/skills/talk-slides/SKILL.md) to author a deck from the muShenzhen template. Build in the deck's source project and copy the complete output into `slides/`. The site copies that directory verbatim. Use relative links to deck assets and keep the site integration when syncing a new build. A talk folder without `slides/index.html` fails the build.

List additional editions in `translations`, for example `translations: [en]` for a deck with `lang: zh`. Use matching slide IDs and order across editions so the same URL fragment opens the same slide in each edition. Readers select an edition by its URL. The homepage links to the reader's edition when available and to the default edition otherwise. A translated homepage title only affects the listing.

Call `mountMobileGuide({ step, locale })` from `/talks/_shared/mobile-guide.js` in the viewer. Pass the deck's own `step(-1 | 1)` callback so taps advance intermediate animation steps. The module loads its styles and returns `true` on mobile devices (detected from the user agent) when it takes over mobile taps. Use that return value to disable the deck's own click-to-step listener. Leave the guide out of the presenter view. On first entry per tab it opens a full-screen translucent overlay: on mobile it starts with a rotate-phone step (Skip / Next) while portrait and requests motion access immediately on entry (retrying once on an ordinary touch if the browser requires a user gesture), then moves to full-screen left/right tap zones once the viewport turns landscape, motion detects a steady landscape grip, or the reader taps Next; on desktop it shows an arrow-key navigation hint that passes the first arrow/page keypress straight through to the deck. Viewport detection works independently of motion permission.

## Checking the build

```sh
pnpm check
pnpm build
pnpm test:build
pnpm preview
```

Use desktop and phone widths to check both surfaces and both themes when changing UI.

## Highlights and the Worker

`pnpm dev` runs Astro alone: selecting text shows the toolbar, but highlight cards, shared-highlight previews and inline comments come from the Worker script and fail there. To try them, build and run the Worker over the output:

```sh
pnpm build
pnpm preview
```

`pnpm preview` is `wrangler dev` at `http://localhost:8787/`; rebuild to pick up page changes, while changes under `apps/blog/worker/` reload by themselves. `pnpm check` typechecks the Worker (`tsc -p worker`) as well as the site.
