/** One timed line of lyrics. An empty `text` marks an instrumental gap. */
export interface LyricLine {
  /** Seconds from the start of the song. */
  time: number;
  text: string;
  translation?: string;
}

export interface Lyrics {
  /** The service the lines came from. */
  source: string;
  /** The language the lines are sung in, as a BCP 47 tag (`ja`, `en` …), or `und`. */
  lang: string;
  /** The language of the translations, when the lines carry any. */
  translationLang?: string;
  lines: LyricLine[];
}

export interface Artwork {
  src: string;
  width: number;
  height: number;
}

/** A song as YouTube Music and the lyric catalogs describe it: what the players draw. */
export interface Track {
  /** The YouTube video id. */
  id: string;
  /** The song on YouTube Music. */
  url: string;
  title: string;
  artist: string;
  /** Seconds. */
  duration: number;
  artwork: Artwork | null;
  /** Line-synced lyrics; null when no source had them. */
  lyrics: Lyrics | null;
}

/** The lyrics carry translations into a language other than their own. */
export function hasTranslation(lyrics: Lyrics): boolean {
  return !!lyrics.translationLang && lyrics.translationLang !== lyrics.lang && lyrics.lines.some((line) => line.translation);
}

/**
 * Translations are shown to readers whose browser prefers their language
 * (`navigator.languages`, first entry, primary subtag), and never for lyrics
 * sung in the reader's own language.
 */
export function showsTranslation(lyricsLang: string, translationLang: string, languages: readonly string[]): boolean {
  const reader = languages[0]?.split('-')[0]?.toLowerCase();
  return reader === translationLang && reader !== lyricsLang;
}

/** `m:ss`, the way players count. */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
