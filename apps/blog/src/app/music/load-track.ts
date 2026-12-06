/**
 * The song a post or page sets with `music:`, resolved once at build time:
 * its title, artist and length from YouTube Music, its cover, and line-synced
 * lyrics with translations where a source has them. Each song is kept in
 * `apps/blog/embeds/music/<id>.json` and its cover in
 * `apps/blog/public/embeds/music/<id>.webp`, so later builds ask nobody.
 * Delete the JSON to resolve the song again; edit it to correct the lyrics.
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFetchJson, resolveSong, toTrack } from '@stv/music/lookup';
import sharp from 'sharp';
import { youtubeVideoId, type Artwork, type Track } from '../../entities/track';
import { fetchBytes, queued, REQUEST_TIMEOUT_MS, USER_AGENT } from '../markdown/remote-fetch';

const APP = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const DATA_DIR = join(APP, 'embeds/music');
const ARTWORK_DIR = join(APP, 'public/embeds/music');
const ARTWORK_URL = '/embeds/music';
/** Twice the largest size the player draws it at. */
const ARTWORK_SIZE = 240;
const IMAGE_LIMIT = 6_000_000;
const fetchJson = createFetchJson({ timeoutMs: REQUEST_TIMEOUT_MS, limit: 2_000_000, userAgent: USER_AGENT });

const jobs = new Map<string, Promise<Track>>();

/** The song behind a `music:` link. The content schema only lets through links that have a video id. */
export function loadTrack(link: string): Promise<Track> {
  const id = youtubeVideoId(link);
  if (!id) throw new Error(`music: "${link}" is not a YouTube Music link`);
  const running = jobs.get(id);
  if (running) return running;
  const job = queued(() => load(id));
  jobs.set(id, job);
  return job;
}

async function load(id: string): Promise<Track> {
  const file = join(DATA_DIR, `${id}.json`);
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8')) as Track;
  const resolved = await resolveSong(fetchJson, id);
  if (!resolved) throw new Error(`music: YouTube Music has no song ${id}, or could not be reached`);
  const { song, lyrics } = resolved;
  // The largest cover, since the build cuts its own.
  const cover = song.artworks.at(-1);
  const artwork = cover ? await storeArtwork(id, cover.url) : null;
  if (!lyrics) console.warn(`music: no synced lyrics found for "${song.title}" by ${song.artist} (${id})`);
  const track = toTrack(resolved, artwork);
  await mkdir(DATA_DIR, { recursive: true });
  await writeAtomic(file, Buffer.from(`${JSON.stringify(track, null, 2)}\n`));
  return track;
}

/** The cover, cut square: art tracks are square already, a music video's frame is not. */
async function storeArtwork(id: string, url: string): Promise<Artwork | null> {
  const response = await fetchBytes(url, 'image/*', IMAGE_LIMIT);
  if (!response) {
    console.warn(`music: the cover of ${id} could not be fetched`);
    return null;
  }
  const { data, info } = await sharp(response.bytes).resize(ARTWORK_SIZE, ARTWORK_SIZE, { fit: 'cover' }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  await mkdir(ARTWORK_DIR, { recursive: true });
  await writeAtomic(join(ARTWORK_DIR, `${id}.webp`), data);
  return { src: `${ARTWORK_URL}/${id}.webp`, width: info.width, height: info.height };
}

async function writeAtomic(file: string, data: Buffer) {
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, data);
  await rename(temporary, file);
}
