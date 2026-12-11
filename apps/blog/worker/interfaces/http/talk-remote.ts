import type { Env } from '../../env';
import { readJoin } from '../../domain/talk-remote';
import { CROSS_SITE_MESSAGE, sameSite } from './origin';
import { fail } from './respond';

const UPGRADE_REQUIRED = 'Open this endpoint with a WebSocket.';
const BAD_JOIN = 'Expected a room id and a role of host or remote.';
const TOO_MANY_JOINS = 'Too many connections from this address. Try again in a minute.';

/**
 * `GET /api/v1/talks/remote/<room>?role=host|remote`, forwarded to the room's Durable Object.
 * A request that is not a WebSocket is 426. A socket whose room or role is not on the contract is 400.
 * More sockets from one IP than `TALK_REMOTE_JOINS` allows is 429.
 */
export async function connectTalkRemote(request: Request, env: Env): Promise<Response> {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
    return fail(426, 'UPGRADE_REQUIRED', UPGRADE_REQUIRED);
  }
  const url = new URL(request.url);
  const join = readJoin(url.pathname, url.searchParams.get('role'));
  if (!join) return fail(400, 'BAD_REQUEST', BAD_JOIN);
  if (!sameSite(request, true)) return fail(403, 'FORBIDDEN', CROSS_SITE_MESSAGE);
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) throw new Error('Cloudflare did not set CF-Connecting-IP.');
  const { success } = await env.TALK_REMOTE_JOINS.limit({ key: ip });
  if (!success) return fail(429, 'TOO_MANY_REQUESTS', TOO_MANY_JOINS);
  const id = env.TALK_REMOTE_ROOMS.idFromName(join.room);
  return env.TALK_REMOTE_ROOMS.get(id).fetch(request);
}
