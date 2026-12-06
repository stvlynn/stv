import type { Moment } from '@/entities/moment'
import { loadOwnerIssues } from '@/shared/api'

/**
 * The owner's open moments, read by the reader's browser straight from
 * GitHub's public API (sharing the request with the homepage playlist).
 */
export async function listMoments(force = false): Promise<Moment[]> {
  const { moments } = await loadOwnerIssues(force)
  return moments
}
