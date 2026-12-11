import type { Env } from '../../env';
import { DEFAULT_BLOG_LOCALE, HIGHLIGHT_PARAM, isLocale, isPostId, parseAnchor, type Locale } from '../../domain/highlight';
import { TALK_REMOTE_PATH } from '../../domain/talk-remote';
import { sharePage } from '../../application/share-page';
import { getHighlights, HIGHLIGHTS_PATH, postHighlight } from './highlights';
import { getTrack, MUSIC_ROUTE } from './music';
import { getQuoteCard, QUOTE_CARD_ROUTE } from './quote-card';
import { fail } from './respond';
import { connectTalkRemote } from './talk-remote';

/** `/blog[/(en|ja)]/posts/<post>/` */
const POST_PAGE = /^\/blog(?:\/(en|ja))?\/posts\/([^/]+)\/$/;

/**
 * The Worker runs first only on the paths `wrangler.jsonc` lists
 * (`run_worker_first`); everything it does not handle is the static site.
 */
export async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === HIGHLIGHTS_PATH) {
    if (request.method === 'GET') return getHighlights(request, ctx);
    if (request.method === 'POST') return postHighlight(request, env);
    return fail(405, 'METHOD_NOT_ALLOWED', 'Use GET or POST.');
  }
  if (url.pathname.startsWith('/blog/api/')) return fail(404, 'NOT_FOUND', 'No such endpoint.');

  const song = url.pathname.match(MUSIC_ROUTE);
  if (song && request.method === 'GET') return getTrack(request, ctx, song);
  if (url.pathname.startsWith(`${TALK_REMOTE_PATH}/`)) return connectTalkRemote(request, env);
  if (url.pathname.startsWith('/api/')) return fail(404, 'NOT_FOUND', 'No such endpoint.');

  const card = url.pathname.match(QUOTE_CARD_ROUTE);
  if (card && request.method === 'GET') return getQuoteCard(request, env, ctx, card);

  const post = url.pathname.match(POST_PAGE);
  const anchor = parseAnchor(url.searchParams.get(HIGHLIGHT_PARAM));
  if (post && anchor && isPostId(post[2]) && request.method === 'GET') {
    const locale: Locale = isLocale(post[1]) ? post[1] : DEFAULT_BLOG_LOCALE;
    return sharePage(env, request, locale, post[2], anchor);
  }

  return env.ASSETS.fetch(request);
}
