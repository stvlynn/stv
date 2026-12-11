# Deployment

The Astro build emits one static site in `apps/blog/dist`. Cloudflare Worker `stv-site` serves the whole site at `stv.pm`: Static Assets serve `dist/`, and a script (`apps/blog/worker/index.ts`) runs first on the paths `run_worker_first` lists in `apps/blog/wrangler.jsonc` (highlight cards, shared-highlight pages, the inline comments API, the talk remote relay; see [ADR 006](../decisions/006-highlight-worker.md) and [ADR 008](../decisions/008-talk-remote-relay.md)). The script needs no secrets. Bindings are `ASSETS` and `TALK_REMOTE_ROOMS`, the Durable Object for a talk's remote. Drawing a card takes more CPU time than the Workers free plan allows per request. The legacy host `blog.stv.pm` is a proxied redirect in the same Cloudflare zone.

## Workers Builds

Configure the existing `stv-site` Worker in **Workers & Pages → stv-site → Settings → Builds**.

| Setting | Value |
| --- | --- |
| Git repository | `stvlynn/stv` |
| Production branch | `main` after merging the unified site |
| Root directory | `apps/blog` |
| Build command | `pnpm install --frozen-lockfile && pnpm build && pnpm test:build` |
| Deploy command | `pnpm deploy:worker` |
| Preview command | `pnpm exec wrangler versions upload` if using Version URLs |
| Build variables | `SKIP_DEPENDENCY_INSTALL=1`, `NODE_VERSION=24` |
| Build watch paths | `apps/blog/*`, `apps/home/*`, `packages/*`, `content/*`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.nvmrc` |

pnpm resolves the shared workspace and root lockfile from `apps/blog`. The homepage reads a versioned snapshot and the build needs no Unsplash secret. Dependency autoinstall is disabled because the build command already installs the workspace from the lockfile.

Manual deployment from an authenticated checkout is `pnpm build && pnpm test:build && pnpm deploy`. The deploy command uploads the existing output. Use `pnpm preview` to test the asset routing and headers with Wrangler first.

For the initial transition, see [migrating to stv.pm](site-migration.md). For routine rollbacks after migration, select a previous **unified** deployment in the Cloudflare dashboard. [Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [Worker rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

## Stories bot

The Telegram stories bot is a separate Worker, `stv-stories-bot`, deployed from `apps/home` with Wrangler ([how it works](../project/home.md#stories-from-telegram)). It is not part of the site's Workers Builds.

1. Create a bot with [@BotFather](https://t.me/BotFather) and add it to the channel as an administrator (it needs no rights beyond reading posts).
2. Create a fine-grained GitHub token **as `stvlynn`** for the repository `stvlynn/stv` with *Issues: read and write*. Only issues the owner opens are moments, so a GitHub App or another account's token does not work.
3. Check `TELEGRAM_CHANNEL` (`@stv_diary`) and `STORY_SYNC_MODE` (`approve` or `optimistic`) in `apps/home/wrangler.jsonc`.
4. From `apps/home`, store the secrets and deploy. The first deploy creates the `PENDING_POSTS` KV namespace; keep the id Wrangler writes into `wrangler.jsonc`.

   ```sh
   pnpm exec wrangler secret put TELEGRAM_BOT_TOKEN
   pnpm exec wrangler secret put TELEGRAM_WEBHOOK_SECRET   # any long random string
   pnpm exec wrangler secret put TELEGRAM_OWNER_ID         # 0 until step 6
   pnpm exec wrangler secret put GITHUB_TOKEN
   pnpm bot:deploy
   ```

5. Point Telegram at the Worker. The script asks for channel posts, their edits, button presses and private messages, one at a time; run it again whenever that list changes:

   ```sh
   TELEGRAM_BOT_TOKEN=… TELEGRAM_WEBHOOK_SECRET=… pnpm bot:webhook https://stv-stories-bot.<account>.workers.dev
   ```

6. Open a private chat with the bot and send `/start`. While `TELEGRAM_OWNER_ID` is `0` it answers with your Telegram id; store that as `TELEGRAM_OWNER_ID`, and `/start` then answers with the channel and mode. The bot can only write to you after you have started it.

Check delivery with `getWebhookInfo` (`https://api.telegram.org/bot<token>/getWebhookInfo`) and the Worker's logs. Rotating the bot token breaks the photo links of stories already posted.
