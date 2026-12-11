/**
 * The stv-site Worker. The site is static and served by Workers Static
 * Assets; this script answers what a static file cannot: highlight cards
 * drawn on request, link-preview metadata for shared highlights, the
 * inline comments API in front of giscus, the songs of the homepage's
 * playlist, and the relay that lets a talk's console and its remote meet.
 * See docs/project/blog.md.
 */
import type { Env } from './env';
import { route } from './interfaces/http/router';

export { TalkRemoteRoom } from './infrastructure/talk-remote-room';

export default {
  fetch: (request, env, ctx) => route(request, env, ctx),
} satisfies ExportedHandler<Env>;
