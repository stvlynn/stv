import type { Env } from '../../env';
import { readJoin } from '../../domain/talk-remote';
import { CROSS_SITE_MESSAGE, sameSite } from './origin';
import { fail } from './respond';

const UPGRADE_REQUIRED = 'Open this endpoint with a WebSocket.';
const BAD_JOIN = 'Expected a room id and a role of host or remote.';

/**
 * `GET /api/v1/talks/remote/<room>?role=host|remote`, forwarded to the room's Durable Object.
 * A request that is not a WebSocket is 426. A socket whose room or role is not on the contract is 400.
 */
export function connectTalkRemote(request: Request, env: Env): Response | Promise<Response> {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
    return fail(426, 'UPGRADE_REQUIRED', UPGRADE_REQUIRED);
  }
  const url = new URL(request.url);
  const join = readJoin(url.pathname, url.searchParams.get('role'));
  if (!join) return fail(400, 'BAD_REQUEST', BAD_JOIN);
  if (!sameSite(request, true)) return fail(403, 'FORBIDDEN', CROSS_SITE_MESSAGE);
  const id = env.TALK_REMOTE_ROOMS.idFromName(join.room);
  return env.TALK_REMOTE_ROOMS.get(id).fetch(request);
}
