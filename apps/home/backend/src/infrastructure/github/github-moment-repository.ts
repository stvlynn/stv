import { ConfigurationError, UpstreamError } from '../../domain/shared/errors.ts'
import {
  expiresAt,
  type Moment,
  momentKinds,
  type MomentRepository
} from '../../domain/moment/moment.ts'
import {
  extractPlaylistVideoId,
  MUSIC_LABEL,
  orderPlaylist,
  type PlaylistEntry
} from '../../domain/playlist/playlist.ts'
import { getJson, isRecord, requirePositiveInt, requireString, sendJson } from '../http.ts'
import { GITHUB_API, githubHeaders } from './github-api.ts'

const SOURCE = 'github'
/** GitHub's largest page; the owner never has this many open issues. */
const PER_PAGE = 100

export interface GitHubMomentSettings {
  /** `owner/name` of the repository the issues are opened on. */
  repository: string
  /** Only this account's issues are moments. */
  author: string
  /** Needed to close issues, not to read them. */
  token?: string
}

export interface HomepageIssues {
  readonly moments: Moment[]
  readonly playlist: PlaylistEntry[]
}

/**
 * Fetches the owner's open issues once (with rendered HTML bodies) so both
 * moments (`note`, `story`) and the playlist (`music`) share one GitHub API
 * request in the browser.
 */
export async function fetchOwnerIssues(settings: GitHubMomentSettings): Promise<unknown[]> {
  const { repository, author, token } = settings
  const url = new URL(`${GITHUB_API}/repos/${repository}/issues`)
  url.searchParams.set('state', 'open')
  url.searchParams.set('creator', author)
  url.searchParams.set('sort', 'created')
  url.searchParams.set('direction', 'desc')
  url.searchParams.set('per_page', String(PER_PAGE))

  const body = await getJson(SOURCE, url.toString(), {
    ...githubHeaders(token),
    Accept: 'application/vnd.github.html+json'
  })
  if (!Array.isArray(body)) {
    throw new UpstreamError(SOURCE, `${url.pathname} did not return a list of issues`)
  }
  return body
}

/** Parses one list of raw GitHub issues into both live-eligible moments and the playlist. */
export async function listHomepageIssues(settings: GitHubMomentSettings): Promise<HomepageIssues> {
  const items = await fetchOwnerIssues(settings)
  return {
    moments: items.flatMap((item, index) => toMoments(item, index, settings.author)),
    playlist: orderPlaylist(
      items.flatMap((item, index) => {
        const entry = toPlaylistEntry(item, index, settings.author)
        return entry ? [entry] : []
      })
    )
  }
}

/**
 * Moments are the author's open issues on the repository that carry a kind
 * label. Bodies are requested as GitHub's sanitized HTML. Works in the
 * browser (no token, public data) and in the scheduled job (with a token).
 */
export class GitHubMomentRepository implements MomentRepository {
  private readonly settings: GitHubMomentSettings

  constructor(settings: GitHubMomentSettings) {
    this.settings = settings
  }

  async listOpen(): Promise<Moment[]> {
    const body = await fetchOwnerIssues(this.settings)
    return body.flatMap((item, index) => toMoments(item, index, this.settings.author))
  }

  async close(id: number): Promise<void> {
    const { repository, token } = this.settings
    if (!token) throw new ConfigurationError('Closing an issue needs a GitHub token.')
    await sendJson(
      SOURCE,
      'PATCH',
      `${GITHUB_API}/repos/${repository}/issues/${id}`,
      { state: 'closed', state_reason: 'completed' },
      githubHeaders(token)
    )
  }
}

/**
 * One moment per kind label on an issue the author opened; nothing for a
 * pull request, an issue without a kind label, or anyone else's issue.
 */
export function toMoments(item: unknown, index: number, author: string): Moment[] {
  if (!isRecord(item) || !isRecord(item.user) || !Array.isArray(item.labels)) {
    throw new UpstreamError(SOURCE, `issue ${index} is missing "user" or "labels"`)
  }
  if ('pull_request' in item) return []
  if (requireString(SOURCE, item.user, 'login') !== author) return []

  const labels = item.labels.map((label) =>
    isRecord(label) ? requireString(SOURCE, label, 'name') : String(label)
  )
  const kinds = momentKinds(labels)
  if (kinds.length === 0) return []

  const id = requirePositiveInt(SOURCE, item, 'number')
  const createdAt = requireString(SOURCE, item, 'created_at')
  const base = {
    id,
    text: requireString(SOURCE, item, 'title'),
    html: typeof item.body_html === 'string' ? item.body_html : '',
    url: requireString(SOURCE, item, 'html_url'),
    createdAt,
    expiresAt: expiresAt(createdAt, labels)
  }
  return kinds.map((kind) => ({ ...base, kind }))
}

/**
 * One playlist entry for an issue the author opened with the `music` label
 * and a YouTube Music / YouTube link in its body; null for everything else.
 */
export function toPlaylistEntry(
  item: unknown,
  index: number,
  author: string
): PlaylistEntry | null {
  if (!isRecord(item) || !isRecord(item.user) || !Array.isArray(item.labels)) {
    throw new UpstreamError(SOURCE, `issue ${index} is missing "user" or "labels"`)
  }
  if ('pull_request' in item) return null
  if (requireString(SOURCE, item.user, 'login') !== author) return null

  const labels = item.labels.map((label) =>
    isRecord(label) ? requireString(SOURCE, label, 'name') : String(label)
  )
  if (!labels.includes(MUSIC_LABEL)) return null

  const body =
    typeof item.body_html === 'string'
      ? item.body_html
      : typeof item.body === 'string'
        ? item.body
        : ''
  const videoId = extractPlaylistVideoId(body)
  if (!videoId) return null

  return {
    issueId: requirePositiveInt(SOURCE, item, 'number'),
    videoId,
    issueUrl: requireString(SOURCE, item, 'html_url'),
    createdAt: requireString(SOURCE, item, 'created_at')
  }
}
