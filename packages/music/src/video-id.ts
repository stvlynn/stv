const ID = /^[\w-]{11}$/;
const WATCH_HOSTS = new Set(['music.youtube.com', 'www.youtube.com', 'youtube.com', 'm.youtube.com']);

/**
 * The video id in a YouTube Music or YouTube link (`music.youtube.com/watch?v=…`,
 * `youtube.com/watch?v=…`, `youtu.be/…`), or null for any other link.
 */
export function youtubeVideoId(link: string): string | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : WATCH_HOSTS.has(url.hostname) && url.pathname === '/watch' ? url.searchParams.get('v') : null;
  return id && ID.test(id) ? id : null;
}

/** Whether `value` has the shape of a YouTube video id. */
export const isVideoId = (value: string) => ID.test(value);

export const youtubeMusicUrl = (id: string) => `https://music.youtube.com/watch?v=${id}`;
