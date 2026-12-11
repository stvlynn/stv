/**
 * What a deck's console (host) and its remote say to each other once their
 * frames are decrypted. See `wire.ts` for the relay underneath.
 *
 * Pairing happens in a room whose id and key the QR code shows:
 *   remote → hello · host → pending { code } · the presenter allows it on the
 *   laptop · host → move { room, key, token }.
 * Both then leave for the new room, which was never on screen, and the
 * remote presents its token:
 *   remote → hello { token } · host → welcome { deck, index }.
 */
import { isRoomId } from './wire';
import type { DeckSnapshot } from './deck';

export type InkTool = 'pen' | 'laser';

/** A stroke drawn on the remote, in fractions (0–1) of the slide's width and height. */
export type InkEvent =
  | { op: 'begin'; id: string; slide: number; tool: InkTool; color: string; x: number; y: number }
  /** Further points, as flat x, y pairs. */
  | { op: 'move'; id: string; points: number[] }
  | { op: 'end'; id: string }
  | { op: 'clear'; slide: number };

/** WebRTC negotiation, always sent through the relay. */
export type RtcSignal =
  | { type: 'rtc'; description: RTCSessionDescriptionInit }
  | { type: 'ice'; candidate: RTCIceCandidateInit | null };

export type RemoteMessage =
  | { type: 'hello'; device: string; token?: string }
  | { type: 'go'; index: number }
  | { type: 'step'; delta: -1 | 1 }
  | { type: 'ink'; ink: InkEvent }
  | { type: 'bye' }
  | RtcSignal;

export type HostMessage =
  | { type: 'pending'; code: string }
  /** The presenter declined, or the token is not this session's. */
  | { type: 'rejected' }
  | { type: 'move'; room: string; key: string; token: string }
  | { type: 'welcome'; deck: DeckSnapshot; index: number }
  | { type: 'state'; index: number }
  | { type: 'bye' }
  | RtcSignal;

export const isRtcSignal = (message: { type: string }): message is RtcSignal =>
  message.type === 'rtc' || message.type === 'ice';

/** Fragment of the remote page's URL: `#r=<room>&k=<key>[&t=<token>]`. */
export interface RemoteTicket {
  room: string;
  key: string;
  token?: string;
}

export function ticketFragment({ room, key, token }: RemoteTicket): string {
  const params = new URLSearchParams({ r: room, k: key });
  if (token) params.set('t', token);
  return `#${params}`;
}

export function parseTicket(hash: string): RemoteTicket | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const room = params.get('r');
  const key = params.get('k');
  if (!room || !key || !isRoomId(room)) return null;
  const token = params.get('t') ?? undefined;
  return { room, key, token };
}
