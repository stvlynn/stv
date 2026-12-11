/**
 * One talk-remote room. The object stores nothing: a socket's tag is its role
 * and survives hibernation, and frame bytes are forwarded without being read.
 *
 * Compatibility date 2026-11-27 enables `web_socket_auto_reply_to_close`, so
 * the runtime completes a close handshake before `webSocketClose` and calling
 * `close()` there is unnecessary. `setWebSocketAutoResponse` lives in the
 * constructor because hibernation constructs the object again on wake.
 */
import { DurableObject } from 'cloudflare:workers';
import type { Env } from '../env';
import {
  CLOSE_ERROR,
  CLOSE_POLICY,
  CLOSE_REPLACED,
  KEEPALIVE_PING,
  KEEPALIVE_PONG,
  REPLACED_CLOSE_REASON,
  classifyFrame,
  countFrame,
  isTalkRemoteRole,
  joinNotices,
  peerFrame,
  peerRole,
  readJoin,
  roleDeparted,
  type FrameWindow,
  type TalkRemoteRole,
} from '../domain/talk-remote';

export class TalkRemoteRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(KEEPALIVE_PING, KEEPALIVE_PONG));
  }

  fetch(request: Request): Response {
    const url = new URL(request.url);
    const join = readJoin(url.pathname, url.searchParams.get('role'));
    if (!join) throw new Error('Talk remote room received a join the HTTP adapter should have rejected.');

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    // Accept before closing the previous socket. A synchronous `webSocketClose`
    // then still sees this socket, and does not announce that the role left.
    const previous = this.ctx.getWebSockets(join.role);
    this.ctx.acceptWebSocket(server, [join.role]);
    for (const ws of previous) ws.close(CLOSE_REPLACED, REPLACED_CLOSE_REASON);

    const notices = joinNotices(this.openSockets(peerRole(join.role)).length > 0);
    server.send(notices.self);
    if (notices.peer !== undefined) this.send(peerRole(join.role), notices.peer);

    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    const outcome = classifyFrame(message);
    if ('refuse' in outcome) {
      ws.close(outcome.refuse.code, outcome.refuse.reason);
      return;
    }
    const { window, allowed } = countFrame(ws.deserializeAttachment() as FrameWindow | null, Date.now());
    if (!allowed) {
      ws.close(CLOSE_POLICY, 'rate limited');
      return;
    }
    ws.serializeAttachment(window);
    const role = this.roleOf(ws);
    if (!role) throw new Error('Talk remote socket has no role tag.');
    this.send(peerRole(role), outcome.relay);
  }

  webSocketClose(ws: WebSocket, _code: number, _reason: string, _wasClean: boolean): void {
    // Presence follows whichever sockets are still open, not this close code:
    // a replacement and a real leave both arrive here.
    this.noteDeparture(ws);
  }

  webSocketError(ws: WebSocket, _error: unknown): void {
    ws.close(CLOSE_ERROR, 'error');
  }

  /**
   * Sockets of `role` that still belong to the room, excluding one that is leaving.
   * `CONNECTING` counts: a socket accepted earlier in this turn may not read as
   * `OPEN` yet, and it is the replacement that must keep the role present.
   */
  private openSockets(role: TalkRemoteRole, except?: WebSocket): WebSocket[] {
    return this.ctx.getWebSockets(role).filter((ws) => {
      if (ws === except) return false;
      return ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING;
    });
  }

  private roleOf(ws: WebSocket): TalkRemoteRole | undefined {
    for (const tag of this.ctx.getTags(ws)) {
      if (isTalkRemoteRole(tag)) return tag;
    }
    return undefined;
  }

  private noteDeparture(ws: WebSocket): void {
    const role = this.roleOf(ws);
    if (!role) throw new Error('Talk remote socket has no role tag.');
    if (roleDeparted(this.openSockets(role, ws).length)) this.send(peerRole(role), peerFrame(false));
  }

  /** Drops the frame when `role` has no open socket. */
  private send(role: TalkRemoteRole, frame: string): void {
    for (const ws of this.openSockets(role)) ws.send(frame);
  }
}
