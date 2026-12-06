import type { Env } from '../../env';
import { COMMENT_TEXT_LENGTH, isLocale, isPostId, NOTES_API_PATH, parseAnchor, site } from '../../domain/highlight';
import { addNote, listNotes, type AddNoteError } from '../../application/highlights';
import { cached, forget } from '../../infrastructure/cache';
import { GiscusError } from '../../infrastructure/giscus';
import { GitHubError } from '../../infrastructure/github';
import { fail, ok } from './respond';

export const HIGHLIGHTS_PATH = NOTES_API_PATH;
/** How long a post's inline comments are served from the cache; adding one clears it. */
const LIST_TTL = 60;

const listKey = (origin: string, id: string) => `${origin}${HIGHLIGHTS_PATH}?post=${id}`;

const errors: Record<AddNoteError, [number, string]> = {
  POST_NOT_FOUND: [404, 'No such post.'],
  ANCHOR_STALE: [422, 'The passage is no longer in the post.'],
  TEXT_INVALID: [422, `A comment holds 1 to ${COMMENT_TEXT_LENGTH} characters.`],
  DISCUSSION_LOCKED: [409, 'Comments on this post are closed.'],
};

export async function getHighlights(request: Request, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  const id = url.searchParams.get('post') ?? '';
  if (!isPostId(id)) return fail(400, 'BAD_REQUEST', 'Name a post with `post`.');
  return cached(listKey(url.origin, id), LIST_TTL, async () => ok({ notes: await listNotes(id) }), ctx);
}

interface AddBody {
  post?: unknown;
  locale?: unknown;
  anchor?: unknown;
  text?: unknown;
  session?: unknown;
}

/** Only pages of this site may add comments as their reader. */
function sameSite(request: Request): boolean {
  const origin = request.headers.get('Origin');
  return origin === new URL(request.url).origin || origin === new URL(site.url).origin;
}

export async function postHighlight(request: Request, env: Env): Promise<Response> {
  if (!sameSite(request)) return fail(403, 'FORBIDDEN', 'Cross-site requests are not accepted.');
  let body: AddBody;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'BAD_REQUEST', 'The body is not JSON.');
  }
  const anchor = typeof body.anchor === 'string' ? parseAnchor(body.anchor) : undefined;
  const locale = typeof body.locale === 'string' && isLocale(body.locale) ? body.locale : undefined;
  if (typeof body.post !== 'string' || !isPostId(body.post) || !anchor || !locale || typeof body.text !== 'string' || typeof body.session !== 'string' || !body.session) {
    return fail(400, 'BAD_REQUEST', 'Expected `post`, `locale`, `anchor`, `text` and `session`.');
  }

  const origin = new URL(request.url).origin;
  try {
    const result = await addNote(env, origin, { id: body.post, locale, anchor, text: body.text, session: body.session });
    if (typeof result === 'string') {
      const [status, message] = errors[result];
      return fail(status, result, message);
    }
    await forget(listKey(origin, body.post));
    return ok({ note: result }, 201);
  } catch (error) {
    if (error instanceof GiscusError && (error.status === 400 || error.status === 401 || error.status === 403)) {
      return fail(401, 'SESSION_INVALID', 'Sign in again to comment.');
    }
    if (error instanceof GiscusError || error instanceof GitHubError) {
      console.error('highlights: upstream failed', error.message);
      return fail(502, 'UPSTREAM_FAILED', 'GitHub did not take the comment. Try again.');
    }
    throw error;
  }
}
