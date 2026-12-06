import type { Track } from '@stv/music';
import { coverAtLeast, createFetchJson, resolveSong, toTrack } from '@stv/music/lookup';

/** Twice the largest size the homepage's player draws a cover at. */
const COVER_WIDTH = 240;
const fetchJson = createFetchJson({ timeoutMs: 8_000, limit: 2_000_000 });

/**
 * A song for the homepage's playlist, resolved on request as the blog's
 * build resolves a post's song. The cover stays on YouTube's image hosts
 * (the Worker does not resize images); the player cuts it square.
 */
export async function resolveTrack(id: string): Promise<Track | null> {
  const resolved = await resolveSong(fetchJson, id);
  if (!resolved) return null;
  const cover = coverAtLeast(resolved.song, COVER_WIDTH);
  return toTrack(resolved, cover && { src: cover.url, width: cover.width, height: cover.height });
}
