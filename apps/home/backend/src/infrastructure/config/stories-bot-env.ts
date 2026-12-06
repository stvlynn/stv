import { SYNC_MODES, type SyncMode } from '../../domain/channel-post/channel-post.ts'
import { ConfigurationError } from '../../domain/shared/errors.ts'

export interface StoriesBotSettings {
  telegramBotToken: string
  /** Telegram repeats it in every webhook request (`setWebhook`'s `secret_token`). */
  telegramWebhookSecret: string
  /** `@username` or numeric chat id (`-100…`) of the channel whose posts become stories. */
  telegramChannel: string
  /** The owner's Telegram user id: the bot talks to them and takes their button presses only. */
  telegramOwnerId: number
  mode: SyncMode
  /** The site owner's token: only the owner's issues are moments. */
  githubToken: string
}

/** The stories bot's Worker settings: secrets, and the channel and mode in `wrangler.jsonc`. */
export function readStoriesBotSettings(env: Record<string, unknown>): StoriesBotSettings {
  const required = (name: string): string => {
    const value = env[name]
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new ConfigurationError(`${name} is required by the stories bot.`)
    }
    return value.trim()
  }
  const telegramChannel = required('TELEGRAM_CHANNEL')
  if (!/^(@\w{4,}|-?\d+)$/.test(telegramChannel)) {
    throw new ConfigurationError(
      `TELEGRAM_CHANNEL must be @username or a numeric chat id, got "${telegramChannel}".`
    )
  }
  const ownerId = required('TELEGRAM_OWNER_ID')
  if (!/^\d+$/.test(ownerId)) {
    throw new ConfigurationError(`TELEGRAM_OWNER_ID must be a numeric user id, got "${ownerId}".`)
  }
  const mode = required('STORY_SYNC_MODE')
  if (!SYNC_MODES.includes(mode as SyncMode)) {
    throw new ConfigurationError(
      `STORY_SYNC_MODE must be one of ${SYNC_MODES.join(', ')}, got "${mode}".`
    )
  }
  return {
    telegramBotToken: required('TELEGRAM_BOT_TOKEN'),
    telegramWebhookSecret: required('TELEGRAM_WEBHOOK_SECRET'),
    telegramChannel,
    telegramOwnerId: Number(ownerId),
    mode: mode as SyncMode,
    githubToken: required('GITHUB_TOKEN')
  }
}
