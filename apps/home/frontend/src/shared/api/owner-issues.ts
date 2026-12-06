import {
  type HomepageIssues,
  listHomepageIssues
} from '@backend/infrastructure/github/github-moment-repository'
import { site } from '@/shared/config'

let current: Promise<HomepageIssues> | null = null

/**
 * Reads the owner's open issues once per page load and shares the promise
 * between moments (`note`, `story`) and the playlist (`music`). Pass `force`
 * to fetch again (for refreshing signed GitHub image URLs in stories).
 */
export function loadOwnerIssues(force = false): Promise<HomepageIssues> {
  if (!current || force) {
    const request = listHomepageIssues(site.moments)
    current = request.catch((error: unknown) => {
      if (current === request) current = null
      throw error
    })
  }
  return current
}
