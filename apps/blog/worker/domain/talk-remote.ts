/**
 * The Worker's view of a talk's remote room. The wire contract is the
 * browser's (`src/entities/talk-remote/model/wire.ts`): frames are opaque text,
 * already encrypted, and this module only decides which socket is told what.
 */
import {
  MAX_FRAME_LENGTH,
  TALK_REMOTE_PATH,
  isRoomId,
  isTalkRemoteRole,
  type RoomFrame,
  type TalkRemoteRole,
} from '../../src/entities/talk-remote/model/wire';

export {
  CLOSE_REPLACED,
  KEEPALIVE_PING,
  KEEPALIVE_PONG,
  MAX_FRAME_LENGTH,
  TALK_REMOTE_PATH,
  isRoomId,
  isTalkRemoteRole,
  peerRole,
} from '../../src/entities/talk-remote/model/wire';
export type { RoomFrame, TalkRemoteRole } from '../../src/entities/talk-remote/model/wire';

/** A binary frame is not a message this relay carries. */
export const CLOSE_UNSUPPORTED_DATA = 1003;
/** A text frame longer than {@link MAX_FRAME_LENGTH}. */
export const CLOSE_MESSAGE_TOO_BIG = 1009;
/** The socket sent faster than {@link FRAME_BUDGET} allows. */
export const CLOSE_POLICY = 1008;
/** The socket failed. Departure is announced once the close is delivered. */
export const CLOSE_ERROR = 1011;

/**
 * Frames one socket may relay per window. Drawing sends about one frame per
 * animation frame (≤ 60/s) and only while the peer link is down; this leaves
 * room for that and stops a flood.
 */
export const FRAME_BUDGET = { frames: 1200, windowMs: 10_000 } as const;

/** A socket's count in its current window, kept in its attachment across hibernation. */
export interface FrameWindow {
  start: number;
  count: number;
}

/** The window after one more frame at `now`, and whether that frame is within budget. */
export function countFrame(window: FrameWindow | null, now: number): { window: FrameWindow; allowed: boolean } {
  const next =
    window && now - window.start < FRAME_BUDGET.windowMs ? { start: window.start, count: window.count + 1 } : { start: now, count: 1 };
  return { window: next, allowed: next.count <= FRAME_BUDGET.frames };
}

/** Sent with `CLOSE_REPLACED`. The contract fixes the code. */
export const REPLACED_CLOSE_REASON = 'replaced';

export interface RefusedFrame {
  code: typeof CLOSE_UNSUPPORTED_DATA | typeof CLOSE_MESSAGE_TOO_BIG;
  reason: string;
}

/** Room and role from the socket URL, or `undefined` when either is not valid. */
export function readJoin(pathname: string, role: string | null): { room: string; role: TalkRemoteRole } | undefined {
  const prefix = `${TALK_REMOTE_PATH}/`;
  if (!pathname.startsWith(prefix)) return undefined;
  const room = pathname.slice(prefix.length);
  if (!isRoomId(room) || !isTalkRemoteRole(role)) return undefined;
  return { room, role };
}

export function peerFrame(present: boolean): string {
  return JSON.stringify({ t: 'peer', present } satisfies RoomFrame);
}

export function messageFrame(data: string): string {
  return JSON.stringify({ t: 'msg', d: data } satisfies RoomFrame);
}

/** A text frame to forward, or a close for one this relay refuses. The bytes are not inspected. */
export function classifyFrame(message: string | ArrayBuffer): { relay: string } | { refuse: RefusedFrame } {
  if (typeof message !== 'string') return { refuse: { code: CLOSE_UNSUPPORTED_DATA, reason: 'binary' } };
  if (message.length > MAX_FRAME_LENGTH) return { refuse: { code: CLOSE_MESSAGE_TOO_BIG, reason: 'too large' } };
  return { relay: messageFrame(message) };
}

/**
 * What each side is told when a socket joins.
 * The peer is told only when it is already connected, so an empty room stays quiet.
 */
export function joinNotices(peerPresent: boolean): { self: string; peer: string | undefined } {
  return {
    self: peerFrame(peerPresent),
    peer: peerPresent ? peerFrame(true) : undefined,
  };
}

/**
 * Whether the other role should hear `present: false`.
 * False while any other socket of the departing role is still open, so replacing
 * a socket does not announce a gap.
 */
export function roleDeparted(otherOpenSockets: number): boolean {
  return otherOpenSockets === 0;
}
