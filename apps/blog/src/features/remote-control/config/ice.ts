/** STUN servers for the direct (peer-to-peer) connection. Without a path between the peers, frames stay on the relay. */
export const ICE_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }];

/** Reconnection delays for the relay socket, in milliseconds; the last repeats. */
export const RECONNECT_DELAYS = [500, 1000, 2000, 4000, 8000];

/** A keep-alive ping goes out this often; a socket silent for `SILENT_MS` is replaced. */
export const KEEPALIVE_MS = 15_000;
export const SILENT_MS = 40_000;
