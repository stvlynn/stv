/**
 * Line-synced lyrics for a song, from LRCLib and NetEase Cloud Music, and
 * Chinese translations from NetEase.
 *
 * A candidate must carry one of the song's titles and one of its artists, so
 * a cover or a namesake is never taken for it (for NetEase, its own name for
 * the artist counts; see `neteaseArtist`). Its timing is used only when
 * its length is within a few seconds of the song's: a music video often runs
 * longer than the album take, and the album's timing would drift. NetEase's
 * translations are timed to its own lines; when the timed lines come from
 * elsewhere (LRCLib's, for a music video), the translations are matched to
 * them by their words. Timing is taken as the source gives it, never made up.
 */
import { parseLrc, withTranslations, withTranslationsByText } from '../lrc';
import { lyricLanguage } from '../timeline';
import type { LyricLine, Lyrics } from '../track';
import type { FetchJson } from './fetch-json';
import type { Song } from './youtube-music';

/** How far a candidate's length may be from the song's for its timing to be used, in seconds. */
const LENGTH_TOLERANCE = 3;

interface Timed {
  source: string;
  lines: LyricLine[];
}

export async function findLyrics(fetchJson: FetchJson, song: Song): Promise<Lyrics | null> {
  const [lrclib, netease] = await Promise.all([fromLrclib(fetchJson, song), fromNetease(fetchJson, song)]);
  const translated = netease?.lines.some((line) => line.translation) ? netease : null;
  // NetEase's own timing carries its translations exactly; prefer it when it fits the song.
  const timed: Timed | null = (netease?.fits && translated ? netease : null) ?? lrclib ?? (netease?.fits ? netease : null);
  if (!timed || !timed.lines.some((line) => line.text)) return null;
  const lines = translated && timed !== translated ? withTranslationsByText(timed.lines, translated.lines) : timed.lines;
  const hasTranslations = lines.some((line) => line.translation);
  return { source: timed.source, lang: lyricLanguage(lines), ...(hasTranslations ? { translationLang: 'zh' as const } : {}), lines };
}

/** Text compared without case, width, spacing or punctuation. */
const plain = (value: string) => value.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');

/**
 * The names a catalog title holds: `ヒッチコック - Hitchcock` is both, and
 * `Lemon (Remastered 2011)` or `希区柯克（Hitchcock）` is also what is
 * outside and inside the brackets.
 */
const titleNames = (title: string) => {
  const outside = title.replace(/\s*[([（【][^)\]）】]*[)\]）】]/g, '').trim();
  const inside = [...title.matchAll(/[([（【]([^)\]）】]*)[)\]）】]/g)].map((match) => match[1] ?? '');
  return [title, outside, ...inside, ...outside.split(/\s+[-–—/]\s+/)].map(plain).filter(Boolean);
};

const sameTitle = (candidates: string[], titles: string[]) => {
  const wanted = new Set(titles.flatMap(titleNames));
  return candidates.flatMap(titleNames).some((name) => wanted.has(name));
};

/** The artists a credit names: `A & B`, `A, B`, `A feat. B`. */
const credited = (credit: string) =>
  credit
    .split(/\s*(?:,|&|、|\/|\bfeat\.?|\bft\.?|\bx\b|\bwith\b)\s*/i)
    .map((name) => name.trim())
    .filter(Boolean);

const sameArtist = (candidates: string[], credits: string[]) => {
  const wanted = credits.flatMap(credited).map(plain);
  return candidates.flatMap(credited).map(plain).some((name) => name && wanted.some((artist) => artist === name));
};

/** The title to search a catalog with: the shown one, without its brackets. */
const searchTitle = (song: Song) => song.title.replace(/\s*[([（【][^)\]）】]*[)\]）】]/g, '').trim() || song.title;

interface LrclibRecord {
  trackName: string;
  artistName: string;
  duration: number;
  instrumental: boolean;
  syncedLyrics: string | null;
}

async function fromLrclib(fetchJson: FetchJson, song: Song): Promise<Timed | null> {
  const query = new URLSearchParams({ track_name: searchTitle(song), artist_name: credited(song.artist)[0] ?? song.artist });
  const records = (await fetchJson<LrclibRecord[]>(`https://lrclib.net/api/search?${query}`)) ?? [];
  const hit = records
    .filter((record) => record.syncedLyrics && !record.instrumental && sameTitle([record.trackName], song.titles) && sameArtist([record.artistName], song.artists))
    .filter((record) => Math.abs(record.duration - song.duration) <= LENGTH_TOLERANCE)
    .sort((a, b) => Math.abs(a.duration - song.duration) - Math.abs(b.duration - song.duration))[0];
  return hit ? { source: 'LRCLib', lines: parseLrc(hit.syncedLyrics!) } : null;
}

interface NeteaseSong {
  id: number;
  name: string;
  duration: number;
  artists: Array<{ name: string }>;
  alias?: string[];
  transNames?: string[];
}

const NETEASE_HEADERS = { referer: 'https://music.163.com/' };

/**
 * What NetEase calls the song's artist. It files artists under their own
 * script (米津玄師) where YouTube Music may give only a romanization (Kenshi
 * Yonezu); its artist search maps one to the other, so its first hit for the
 * credited name counts as the same artist.
 */
async function neteaseArtist(fetchJson: FetchJson, song: Song): Promise<string | null> {
  const s = credited(song.artist)[0] ?? song.artist;
  const found = await fetchJson<{ result?: { artists?: Array<{ name: string }> } }>(
    `https://music.163.com/api/search/get?${new URLSearchParams({ s, type: '100', limit: '1' })}`,
    { headers: NETEASE_HEADERS },
  );
  return found?.result?.artists?.[0]?.name ?? null;
}

/** The song on NetEase, whatever its length; `fits` says whether its timing is the song's. */
async function fromNetease(fetchJson: FetchJson, song: Song): Promise<(Timed & { fits: boolean }) | null> {
  const known = await neteaseArtist(fetchJson, song);
  const artists = known ? [...song.artists, known] : song.artists;
  const searches = song.titles.flatMap((title) => artists.map((artist) => `${title} ${credited(artist)[0] ?? artist}`));
  const results = await Promise.all(
    [...new Set(searches)].map((s) =>
      fetchJson<{ result?: { songs?: NeteaseSong[] } }>(`https://music.163.com/api/search/get?${new URLSearchParams({ s, type: '1', limit: '20' })}`, { headers: NETEASE_HEADERS }),
    ),
  );
  const hit = results
    .flatMap((found) => found?.result?.songs ?? [])
    .filter((item) => Number.isSafeInteger(item.id))
    .filter((item) => sameTitle([item.name, ...(item.alias ?? []), ...(item.transNames ?? [])], song.titles))
    .filter((item) => sameArtist(item.artists.map((artist) => artist.name), artists))
    .sort((a, b) => Math.abs(a.duration / 1000 - song.duration) - Math.abs(b.duration / 1000 - song.duration))[0];
  if (!hit) return null;
  const params = new URLSearchParams({ id: String(hit.id), lv: '1', tv: '-1' });
  const lyric = await fetchJson<{ lrc?: { lyric?: string }; tlyric?: { lyric?: string } }>(`https://music.163.com/api/song/lyric?${params}`, { headers: NETEASE_HEADERS });
  const lines = withTranslations(parseLrc(lyric?.lrc?.lyric ?? ''), parseLrc(lyric?.tlyric?.lyric ?? ''));
  return { source: 'NetEase Cloud Music', lines, fits: Math.abs(hit.duration / 1000 - song.duration) <= LENGTH_TOLERANCE };
}
