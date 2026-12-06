/**
 * A song's title, artist, length and cover, as YouTube Music's own web
 * client reads them. The public oEmbed endpoint has no length and names art
 * tracks after a "<artist> - Topic" channel, so this asks the endpoint the
 * music.youtube.com page uses. YouTube Music names a song in the reader's
 * language where the label gave it a name there (ヨルシカ in Japanese,
 * Yorushika in English); both are read, so lyric catalogs that file the song
 * under either can be matched.
 */
import type { FetchJson } from './fetch-json';

const ENDPOINT = 'https://music.youtube.com/youtubei/v1/player?prettyPrint=false';
const CLIENT = { clientName: 'WEB_REMIX', clientVersion: '1.20241211.01.00' };
/** The first names the song as shown; the others only help find its lyrics. */
const LANGUAGES = ['en', 'ja'];

export interface Song {
  id: string;
  title: string;
  artist: string;
  /** Every title and artist credit YouTube Music gave the song, the shown ones first. */
  titles: string[];
  artists: string[];
  /** Seconds. */
  duration: number;
  /** The covers YouTube Music offers, smallest first. */
  artworks: Thumbnail[];
}

export interface Thumbnail {
  url: string;
  width: number;
  height: number;
}

interface Details {
  videoId: string;
  title: string;
  author: string;
  lengthSeconds: string;
  thumbnail?: { thumbnails?: Thumbnail[] };
}

async function fetchDetails(fetchJson: FetchJson, id: string, hl: string): Promise<Details | null> {
  const response = await fetchJson<{ videoDetails?: Details }>(ENDPOINT, {
    json: { videoId: id, context: { client: { ...CLIENT, hl } } },
    headers: { origin: 'https://music.youtube.com' },
  });
  const details = response?.videoDetails;
  return details?.videoId === id ? details : null;
}

/** The song behind a video id, or null when YouTube Music does not know it. */
export async function fetchSong(fetchJson: FetchJson, id: string): Promise<Song | null> {
  const [shown, ...others] = await Promise.all(LANGUAGES.map((hl) => fetchDetails(fetchJson, id, hl)));
  if (!shown) return null;
  const all = [shown, ...others.filter((details): details is Details => details !== null)];
  return {
    id,
    title: shown.title,
    artist: shown.author,
    titles: [...new Set(all.map((details) => details.title))],
    artists: [...new Set(all.map((details) => details.author))],
    duration: Number(shown.lengthSeconds),
    artworks: [...(shown.thumbnail?.thumbnails ?? [])].sort((a, b) => a.width - b.width),
  };
}
