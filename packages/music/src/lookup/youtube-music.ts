/**
 * A song's title, artist, length and cover, as YouTube Music's own web
 * client reads them. The public oEmbed endpoint has no length and names art
 * tracks after a "<artist> - Topic" channel, and the `/player` endpoint is
 * bot-gated (`LOGIN_REQUIRED`) from datacenter IPs such as Cloudflare Workers.
 * Asking the queue metadata endpoint (`/next`) avoids stream checks while
 * returning the song's localized title, clean artist credit, length and square
 * covers. YouTube Music names a song in the reader's language where the label
 * gave it one (ヨルシカ in Japanese, Yorushika in English); both are read so
 * lyric catalogs filed under either can be matched.
 */
import type { FetchJson } from './fetch-json';

const ENDPOINT = 'https://music.youtube.com/youtubei/v1/next?prettyPrint=false';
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

interface Runs {
  runs?: Array<{ text?: string }>;
}

interface PanelVideoRenderer {
  videoId?: string;
  title?: Runs;
  shortBylineText?: Runs;
  longBylineText?: Runs;
  lengthText?: Runs;
  thumbnail?: { thumbnails?: Thumbnail[] };
}

interface QueueItem {
  playlistPanelVideoRenderer?: PanelVideoRenderer;
  playlistPanelVideoWrapperRenderer?: {
    primaryRenderer?: { playlistPanelVideoRenderer?: PanelVideoRenderer };
  };
}

interface NextResponse {
  contents?: {
    singleColumnMusicWatchNextResultsRenderer?: {
      tabbedRenderer?: {
        watchNextTabbedResultsRenderer?: {
          tabs?: Array<{
            tabRenderer?: {
              content?: {
                musicQueueRenderer?: {
                  content?: {
                    playlistPanelRenderer?: {
                      contents?: QueueItem[];
                    };
                  };
                };
              };
            };
          }>;
        };
      };
    };
  };
}

interface Details {
  videoId: string;
  title: string;
  author: string;
  duration: number;
  thumbnails: Thumbnail[];
}

const joinRuns = (runs?: Runs) => runs?.runs?.map((part) => part.text ?? '').join('').trim() ?? '';

/** Parses `m:ss` or `h:mm:ss` (including comma-grouped hours) into seconds. */
export function parseLength(text: string): number {
  const parts = text
    .trim()
    .split(':')
    .map((part) => Number(part.replaceAll(',', '')));
  if (parts.length < 2 || parts.some((part) => !Number.isFinite(part) || part < 0)) return 0;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

/** Extracts the queue's first track renderer from a `/youtubei/v1/next` response. */
export function extractNextDetails(response: NextResponse | null, id: string): Details | null {
  const first =
    response?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs?.[0]?.tabRenderer?.content
      ?.musicQueueRenderer?.content?.playlistPanelRenderer?.contents?.[0];
  const renderer = first?.playlistPanelVideoRenderer ?? first?.playlistPanelVideoWrapperRenderer?.primaryRenderer?.playlistPanelVideoRenderer;
  if (!renderer || renderer.videoId !== id) return null;
  const title = joinRuns(renderer.title);
  const author = joinRuns(renderer.shortBylineText) || joinRuns(renderer.longBylineText).split(' • ')[0]?.trim() || '';
  if (!title) return null;
  return {
    videoId: id,
    title,
    author,
    duration: parseLength(joinRuns(renderer.lengthText)),
    thumbnails: renderer.thumbnail?.thumbnails ?? [],
  };
}

async function fetchDetails(fetchJson: FetchJson, id: string, hl: string): Promise<Details | null> {
  const response = await fetchJson<NextResponse>(ENDPOINT, {
    json: { videoId: id, isAudioOnly: true, context: { client: { ...CLIENT, hl } } },
    headers: { origin: 'https://music.youtube.com' },
  });
  return extractNextDetails(response, id);
}

/** The song behind a video id, or null when YouTube Music does not know it. */
export async function fetchSong(fetchJson: FetchJson, id: string): Promise<Song | null> {
  const results = await Promise.all(LANGUAGES.map((hl) => fetchDetails(fetchJson, id, hl)));
  const all = results.filter((details): details is Details => details !== null);
  const shown = all[0];
  if (!shown) return null;
  return {
    id,
    title: shown.title,
    artist: shown.author,
    titles: [...new Set(all.map((details) => details.title))],
    artists: [...new Set(all.map((details) => details.author).filter(Boolean))],
    duration: shown.duration,
    artworks: [...shown.thumbnails].sort((a, b) => a.width - b.width),
  };
}
