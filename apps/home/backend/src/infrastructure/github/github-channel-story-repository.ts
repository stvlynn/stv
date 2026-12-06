import type { ChannelStoryRepository } from '../../domain/channel-post/channel-story-repository.ts'
import type { StoryDraft } from '../../domain/channel-post/story-draft.ts'
import { UpstreamError } from '../../domain/shared/errors.ts'
import { getJson, isRecord, requirePositiveInt, sendJson } from '../http.ts'
import { GITHUB_API, githubHeaders } from './github-api.ts'
import { storyIssueBody, storyIssueKeys } from './story-markdown.ts'

const SOURCE = 'github'
const STORY_LABEL = 'story'
/** GitHub's largest page; the owner never has this many open stories. */
const PER_PAGE = 100

export interface GitHubChannelStorySettings {
  /** `owner/name` of the repository the stories are opened on. */
  repository: string
  /** The account whose issues are moments; `token` must be this account's. */
  author: string
  token: string
  /** Where the story's photo is served, by Telegram file id. */
  photoUrl: (fileId: string) => Promise<string>
}

/**
 * Stories made from channel posts are `story` issues the owner opens, as
 * any other story (GitHubMomentRepository reads them). The token has to be
 * the owner's, since only the owner's issues are moments. Each body ends
 * with the keys of the post it came from.
 */
export class GitHubChannelStoryRepository implements ChannelStoryRepository {
  private readonly settings: GitHubChannelStorySettings

  constructor(settings: GitHubChannelStorySettings) {
    this.settings = settings
  }

  async findOpen(keys: readonly string[]): Promise<number | null> {
    const { repository, author, token } = this.settings
    const url = new URL(`${GITHUB_API}/repos/${repository}/issues`)
    url.searchParams.set('state', 'open')
    url.searchParams.set('creator', author)
    url.searchParams.set('labels', STORY_LABEL)
    url.searchParams.set('per_page', String(PER_PAGE))

    const body = await getJson(SOURCE, url.toString(), githubHeaders(token))
    if (!Array.isArray(body)) {
      throw new UpstreamError(SOURCE, `${url.pathname} did not return a list of issues`)
    }
    const match = body.find(
      (issue) =>
        isRecord(issue) &&
        typeof issue.body === 'string' &&
        storyIssueKeys(issue.body).some((key) => keys.includes(key))
    )
    return match === undefined ? null : requirePositiveInt(SOURCE, match, 'number')
  }

  async create(draft: StoryDraft, keys: readonly string[]): Promise<number> {
    const { repository, token } = this.settings
    const created = await sendJson(
      SOURCE,
      'POST',
      `${GITHUB_API}/repos/${repository}/issues`,
      { title: draft.caption, body: await this.body(draft, keys), labels: [STORY_LABEL] },
      githubHeaders(token)
    )
    if (!isRecord(created)) throw new UpstreamError(SOURCE, 'creating an issue returned no issue')
    return requirePositiveInt(SOURCE, created, 'number')
  }

  async update(id: number, draft: StoryDraft, keys: readonly string[]): Promise<void> {
    const { repository, token } = this.settings
    await sendJson(
      SOURCE,
      'PATCH',
      `${GITHUB_API}/repos/${repository}/issues/${id}`,
      { title: draft.caption, body: await this.body(draft, keys) },
      githubHeaders(token)
    )
  }

  async withdraw(id: number): Promise<void> {
    await this.setState(id, { state: 'closed', state_reason: 'not_planned' })
  }

  async restore(id: number): Promise<void> {
    await this.setState(id, { state: 'open' })
  }

  private async setState(id: number, state: Record<string, string>): Promise<void> {
    const { repository, token } = this.settings
    await sendJson(
      SOURCE,
      'PATCH',
      `${GITHUB_API}/repos/${repository}/issues/${id}`,
      state,
      githubHeaders(token)
    )
  }

  private async body(draft: StoryDraft, keys: readonly string[]): Promise<string> {
    const photoUrl =
      draft.photoFileId === null ? null : await this.settings.photoUrl(draft.photoFileId)
    return storyIssueBody(draft, photoUrl, keys)
  }
}
