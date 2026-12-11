/**
 * The wire contract of a talk's remote control: a deck's console (the host)
 * and the phone or tablet that drives it (the remote) meet in a room on the
 * Worker, which relays their frames. Every frame a client sends is already
 * encrypted with a key the Worker never sees (it travels in the QR code's
 * URL fragment), so the Worker treats it as an opaque string.
 *
 * Shared by the browser code and the Worker (`worker/tsconfig.json`).
 */

/** WebSocket endpoint: `${TALK_REMOTE_PATH}/<room>?role=<role>`. */
export const TALK_REMOTE_PATH = '/api/v1/talks/remote';

export const TALK_REMOTE_ROLES = ['host', 'remote'] as const;
export type TalkRemoteRole = (typeof TALK_REMOTE_ROLES)[number];

export const isTalkRemoteRole = (value: unknown): value is TalkRemoteRole =>
  typeof value === 'string' && (TALK_REMOTE_ROLES as readonly string[]).includes(value);

/** The other side of a room. */
export const peerRole = (role: TalkRemoteRole): TalkRemoteRole => (role === 'host' ? 'remote' : 'host');

/** A room id: 16 random bytes in unpadded base64url. */
export const ROOM_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;
export const isRoomId = (value: string): boolean => ROOM_ID_PATTERN.test(value);

/** Path of a room's socket for one role. */
export const roomSocketPath = (room: string, role: TalkRemoteRole): string =>
  `${TALK_REMOTE_PATH}/${room}?role=${role}`;

/** The largest text frame the Worker relays, in UTF-16 code units. Clients split larger messages. */
export const MAX_FRAME_LENGTH = 256 * 1024;

/** Keep-alive: a client sends `ping`, the Worker answers `pong` without waking the room. */
export const KEEPALIVE_PING = 'ping';
export const KEEPALIVE_PONG = 'pong';

/** Close code sent to a socket when a newer one of the same role joins its room. */
export const CLOSE_REPLACED = 4000;

/** Frames the Worker sends to a client, as JSON text. */
export type RoomFrame =
  /** Whether the other role is connected: sent on joining and whenever it changes. */
  | { t: 'peer'; present: boolean }
  /** A frame the other side sent, unchanged. */
  | { t: 'msg'; d: string };
