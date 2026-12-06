/**
 * The stories bot: a Worker Telegram calls for every post in the owner's
 * channel and for the owner's replies in their private chat with the bot.
 * Original posts become stories on the homepage (`story` issues on the
 * site's repository), after the owner approves them or at once with a way
 * to undo; reposts are left out. It also serves the photos those stories
 * link to. See docs/project/home.md#stories-from-telegram.
 */
import { readStoriesBotSettings } from '../backend/src/infrastructure/config/stories-bot-env.ts'
import { issueUrl } from '../backend/src/infrastructure/github/github-api.ts'
import { GitHubChannelStoryRepository } from '../backend/src/infrastructure/github/github-channel-story-repository.ts'
import { KvPendingPosts } from '../backend/src/infrastructure/kv/kv-pending-posts.ts'
import { TelegramOwnerInbox } from '../backend/src/infrastructure/telegram/owner-inbox.ts'
import { PhotoLinks } from '../backend/src/infrastructure/telegram/photo-links.ts'
import { TelegramBotApi } from '../backend/src/infrastructure/telegram/telegram-bot-api.ts'
import {
  handlePhoto,
  handleWebhook,
  WEBHOOK_PATH
} from '../backend/src/interfaces/telegram/stories-bot.ts'
import { site } from '../frontend/src/shared/config/site.ts'

/** Secrets (`wrangler secret put`), vars and the KV namespace in wrangler.jsonc. */
export interface Env {
  TELEGRAM_BOT_TOKEN: string
  TELEGRAM_WEBHOOK_SECRET: string
  TELEGRAM_OWNER_ID: string
  TELEGRAM_CHANNEL: string
  STORY_SYNC_MODE: string
  GITHUB_TOKEN: string
  /** Posts waiting for the owner's approval. */
  PENDING_POSTS: KVNamespace
}

/** The data center's cache: a photo is fetched from Telegram once per location. */
const cache = () => (caches as unknown as { default: Cache }).default

export default {
  async fetch(request, env, ctx) {
    const settings = readStoriesBotSettings(env as unknown as Record<string, unknown>)
    const url = new URL(request.url)
    const telegram = new TelegramBotApi(settings.telegramBotToken)
    // The photo links are signed with the bot's token, which never leaves the Worker.
    const photos = new PhotoLinks(url.origin, settings.telegramBotToken)

    if (url.pathname === WEBHOOK_PATH) {
      return handleWebhook(request, {
        webhookSecret: settings.telegramWebhookSecret,
        channel: settings.telegramChannel,
        mode: settings.mode,
        ownerId: settings.telegramOwnerId,
        stories: new GitHubChannelStoryRepository({
          ...site.moments,
          token: settings.githubToken,
          photoUrl: (fileId) => photos.url(fileId)
        }),
        pending: new KvPendingPosts(env.PENDING_POSTS),
        inbox: new TelegramOwnerInbox(telegram, settings.telegramOwnerId, (id) =>
          issueUrl(site.moments.repository, id)
        )
      })
    }

    if (request.method === 'GET') {
      const hit = await cache().match(request)
      if (hit) return hit
    }
    const response = await handlePhoto(request, {
      verify: (pathname) => photos.verify(pathname),
      download: (fileId) => telegram.download(fileId)
    })
    if (request.method === 'GET' && response.ok) {
      ctx.waitUntil(cache().put(request, response.clone()))
    }
    return response
  }
} satisfies ExportedHandler<Env>
