import { UpstreamError } from '../../domain/shared/errors.ts'
import { isRecord } from '../http.ts'

const SOURCE = 'telegram'
const API = 'https://api.telegram.org'
const TIMEOUT_MS = 10_000

/**
 * The Bot API. The token is part of every address, so errors name the
 * method and Telegram's description, never the address.
 */
export class TelegramBotApi {
  private readonly token: string

  constructor(token: string) {
    this.token = token
  }

  /** Calls `method` and returns its `result`. */
  async call(method: string, params: Record<string, unknown>): Promise<unknown> {
    const response = await this.request(method, new URL(`${API}/bot${this.token}/${method}`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    })
    const body: unknown = await response.json().catch((cause: unknown) => {
      throw new UpstreamError(SOURCE, `${method} did not return JSON`, { cause })
    })
    if (!isRecord(body) || body.ok !== true) {
      const description = isRecord(body) ? String(body.description) : 'no answer'
      throw new UpstreamError(SOURCE, `${method} failed: ${description}`)
    }
    return body.result
  }

  /**
   * Downloads a file the bot has seen. A file id stays valid; the path
   * `getFile` answers with lasts at least an hour, so it is asked for on
   * every download.
   */
  async download(fileId: string): Promise<Response> {
    const file = await this.call('getFile', { file_id: fileId })
    const filePath = isRecord(file) ? file.file_path : undefined
    if (typeof filePath !== 'string' || filePath.length === 0) {
      throw new UpstreamError(SOURCE, 'getFile returned no file_path')
    }
    return this.request('file download', new URL(`${API}/file/bot${this.token}/${filePath}`))
  }

  private async request(what: string, url: URL, init: RequestInit = {}): Promise<Response> {
    let response: Response
    try {
      response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
    } catch (cause) {
      throw new UpstreamError(SOURCE, `${what} failed`, { cause })
    }
    // The Bot API answers errors with a JSON description, read by `call`.
    if (!response.ok && !response.headers.get('Content-Type')?.includes('json')) {
      throw new UpstreamError(SOURCE, `${what} answered ${response.status} ${response.statusText}`)
    }
    return response
  }
}
