/**
 * Resolving a YouTube Music song into a `Track`: its title, artist, length
 * and covers from YouTube Music, and line-synced lyrics from the catalogs.
 * The blog's build runs it once per song and keeps the result; the site's
 * Worker runs it on request for the homepage's playlist. Each passes its own
 * `FetchJson`.
 */
import type { Artwork, Lyrics, Track } from '../track';
import type { FetchJson } from './fetch-json';
import { youtubeMusicUrl } from '../video-id';
import { findLyrics } from './lyrics-sources';
import { fetchSong, type Song, type Thumbnail } from './youtube-music';

export { createFetchJson, type FetchJson, type FetchJsonOptions, type JsonRequest } from './fetch-json';
export type { Song, Thumbnail };

export interface ResolvedSong {
  song: Song;
  lyrics: Lyrics | null;
}

/** The song and its lyrics, or null when YouTube Music does not know the id or cannot be reached. */
export async function resolveSong(fetchJson: FetchJson, id: string): Promise<ResolvedSong | null> {
  const song = await fetchSong(fetchJson, id);
  if (!song) return null;
  return { song, lyrics: await findLyrics(fetchJson, song) };
}

/** The smallest cover at least `width` pixels wide, or the largest there is. */
export function coverAtLeast(song: Song, width: number): Thumbnail | null {
  return song.artworks.find((item) => item.width >= width) ?? song.artworks.at(-1) ?? null;
}

export function toTrack({ song, lyrics }: ResolvedSong, artwork: Artwork | null): Track {
  return { id: song.id, url: youtubeMusicUrl(song.id), title: song.title, artist: song.artist, duration: song.duration, artwork, lyrics };
}
