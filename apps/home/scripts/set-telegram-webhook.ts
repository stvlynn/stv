import { ConfigurationError } from '../backend/src/domain/shared/errors.ts'
import { WEBHOOK_PATH } from '../backend/src/interfaces/telegram/stories-bot.ts'

// Points the bot at the deployed Worker:
//   TELEGRAM_BOT_TOKEN=… TELEGRAM_WEBHOOK_SECRET=… pnpm bot:webhook https://stv-stories-bot.<account>.workers.dev
const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim()
const origin = process.argv[2]
if (!token || !secret) {
  throw new ConfigurationError('TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET are required.')
}
if (!origin) throw new ConfigurationError('Pass the Worker’s address, e.g. https://….workers.dev')

const response = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: new URL(WEBHOOK_PATH, origin).toString(),
    secret_token: secret,
    // Channel posts, their edits, the owner's button presses and /start.
    allowed_updates: ['channel_post', 'edited_channel_post', 'callback_query', 'message'],
    // One update at a time, so the posts of an album arrive in order.
    max_connections: 1
  })
})
const answer = (await response.json()) as { ok: boolean; description?: string }
if (!answer.ok) throw new Error(`setWebhook failed: ${answer.description ?? response.status}`)
console.log(`Webhook set to ${new URL(WEBHOOK_PATH, origin)}`)
