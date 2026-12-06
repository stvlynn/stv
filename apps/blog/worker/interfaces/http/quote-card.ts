import type { Env } from '../../env';
import { DEFAULT_BLOG_LOCALE, isLocale, isPostId, parseAnchor, type Locale } from '../../domain/highlight';
import { isCardLayout } from '../../domain/quote-card';
import { renderQuoteCard } from '../../application/quote-card';
import { cached } from '../../infrastructure/cache';
import { fail } from './respond';

/** `/blog[/(en|ja)]/og/quote/<layout>/<post>/<anchor>.png` */
export const QUOTE_CARD_ROUTE = /^\/blog(?:\/(en|ja))?\/og\/quote\/([a-z]+)\/([^/]+)\/([^/]+)\.png$/;

/** A day: a card changes only when its post is edited. */
const CARD_TTL = 86_400;

export function getQuoteCard(request: Request, env: Env, ctx: ExecutionContext, match: RegExpMatchArray): Promise<Response> | Response {
  const [, localeParam, layout, id, anchorParam] = match;
  const anchor = parseAnchor(anchorParam);
  if (!isCardLayout(layout) || !isPostId(id) || !anchor) return fail(404, 'NOT_FOUND', 'No such card.');
  const locale: Locale = isLocale(localeParam) ? localeParam : DEFAULT_BLOG_LOCALE;
  const url = new URL(request.url);
  return cached(url.origin + url.pathname, CARD_TTL, async () => {
    const png = await renderQuoteCard(env, url.origin, { locale, layout, id, anchor });
    if (!png) return fail(404, 'NOT_FOUND', 'The passage is not in the post.');
    return new Response(png, { headers: { 'Content-Type': 'image/png' } });
  }, ctx);
}
