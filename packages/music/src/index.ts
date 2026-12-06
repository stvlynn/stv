/**
 * The music both sites play: songs and their timed lyrics (pure data and
 * rules). Resolving a song lives in `@stv/music/lookup`; the YouTube player
 * the pages drive in `@stv/music/youtube-embed`.
 */
export { clock, hasTranslation, showsTranslation, type Artwork, type LyricLine, type Lyrics, type Track } from './track';
export { parseLrc, withTranslations, withTranslationsByText } from './lrc';
export { activeLine, lyricLanguage } from './timeline';
export { isVideoId, youtubeMusicUrl, youtubeVideoId } from './video-id';
