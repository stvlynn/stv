export const GITHUB_API = 'https://api.github.com'

/** Headers GitHub's REST API asks for; the token only when there is one. */
export function githubHeaders(token?: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  }
}

/** An issue's page on github.com. */
export function issueUrl(repository: string, id: number): string {
  return `https://github.com/${repository}/issues/${id}`
}
