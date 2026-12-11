/**
 * One side of a remote-control room. Messages are sealed with the room key
 * (`cipher.ts`), split into frames (`frames.ts`) and sent over a WebRTC
 * DataChannel when the peers have reached each other directly, over the
 * Worker's relay socket otherwise. The relay also carries the WebRTC
 * negotiation, sealed like everything else, so it cannot interpose itself.
 *
 * The host offers the DataChannel (`startDirect`); the remote answers.
 * The relay socket reconnects on its own after drops, when the page comes
 * back to the foreground and when the network returns.
 */
import {
  CLOSE_REPLACED,
  KEEPALIVE_PING,
  KEEPALIVE_PONG,
  isRtcSignal,
  roomSocketPath,
  type RoomFrame,
  type RtcSignal,
  type TalkRemoteRole,
} from '@entities/talk-remote';
import { ICE_SERVERS, KEEPALIVE_MS, RECONNECT_DELAYS, SILENT_MS } from '../config/ice';
import { importKey, seal, unseal } from './cipher';
import { FrameJoiner, splitFrames } from './frames';

/**
 * - `connecting`: first attempt still under way
 * - `relay`: frames go through the Worker
 * - `direct`: frames go peer to peer
 * - `offline`: neither is open; reconnecting
 * - `replaced`: another tab took this role in the room
 */
export type ChannelStatus = 'connecting' | 'relay' | 'direct' | 'offline' | 'replaced';

export interface ChannelEvents<In> {
  message(message: In): void;
  peer(present: boolean): void;
  status(status: ChannelStatus): void;
}

const otherRole = (role: TalkRemoteRole): TalkRemoteRole => (role === 'host' ? 'remote' : 'host');

export class RemoteChannel<Out extends { type: string }, In extends { type: string }> {
  private readonly key: Promise<CryptoKey>;
  private ws: WebSocket | null = null;
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private readonly joiner = new FrameJoiner();
  private closed = false;
  private attempt = 0;
  private retryTimer = 0;
  private keepTimer = 0;
  private lastHeard = 0;
  private current: ChannelStatus = 'connecting';
  /** Sealing and opening are asynchronous; these chains keep frames in order. */
  private outgoing: Promise<void> = Promise.resolve();
  private incoming: Promise<void> = Promise.resolve();

  constructor(
    private readonly role: TalkRemoteRole,
    readonly room: string,
    keyText: string,
    private readonly events: ChannelEvents<In>,
  ) {
    this.key = importKey(keyText);
    addEventListener('online', this.wake);
    document.addEventListener('visibilitychange', this.wake);
    this.connect();
  }

  get status(): ChannelStatus {
    return this.current;
  }

  /** Seals and sends a message; returns false when no transport is open. */
  send(message: Out | RtcSignal): boolean {
    const viaRelay = isRtcSignal(message) || this.dc?.readyState !== 'open';
    const transport = viaRelay ? this.ws : this.dc;
    if (!transport || transport.readyState !== (viaRelay ? WebSocket.OPEN : 'open')) return false;
    this.outgoing = this.outgoing
      .then(async () => {
        const sealed = await seal(await this.key, this.role, JSON.stringify(message));
        const target = viaRelay ? this.ws : this.dc;
        for (const frame of splitFrames(sealed)) target?.send(frame);
      })
      .catch((error: unknown) => console.error('remote control: could not send', error));
    return true;
  }

  /** Resolves once every message sent so far has left. */
  flush(): Promise<void> {
    return this.outgoing;
  }

  /** Host only: offers a direct connection to the remote. */
  startDirect(): void {
    this.closeDirect();
    const pc = this.peerConnection();
    this.wireChannel(pc.createDataChannel('talk', { ordered: true }));
    pc.onnegotiationneeded = () => {
      pc.setLocalDescription()
        .then(() => {
          if (pc.localDescription) this.send({ type: 'rtc', description: pc.localDescription.toJSON() });
        })
        .catch((error: unknown) => console.warn('remote control: no direct connection', error));
    };
  }

  close(): void {
    this.closed = true;
    clearTimeout(this.retryTimer);
    clearInterval(this.keepTimer);
    removeEventListener('online', this.wake);
    document.removeEventListener('visibilitychange', this.wake);
    this.closeDirect();
    this.ws?.close(1000);
    this.ws = null;
  }

  private connect(): void {
    if (this.closed) return;
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${scheme}//${location.host}${roomSocketPath(this.room, this.role)}`);
    this.ws = ws;
    ws.onopen = () => {
      this.attempt = 0;
      this.lastHeard = Date.now();
      clearInterval(this.keepTimer);
      this.keepTimer = window.setInterval(this.keepAlive, KEEPALIVE_MS);
      this.refreshStatus();
    };
    ws.onmessage = ({ data }) => {
      this.lastHeard = Date.now();
      if (data === KEEPALIVE_PONG) return;
      const frame = JSON.parse(String(data)) as RoomFrame;
      if (frame.t === 'peer') {
        if (!frame.present) this.closeDirect();
        this.events.peer(frame.present);
      } else {
        this.receive(frame.d);
      }
    };
    ws.onclose = ({ code }) => {
      if (this.ws !== ws) return;
      clearInterval(this.keepTimer);
      this.ws = null;
      if (this.closed) return;
      if (code === CLOSE_REPLACED) {
        this.closed = true;
        this.closeDirect();
        this.setStatus('replaced');
        return;
      }
      this.refreshStatus();
      const delay = RECONNECT_DELAYS[Math.min(this.attempt, RECONNECT_DELAYS.length - 1)];
      this.attempt += 1;
      this.retryTimer = window.setTimeout(() => this.connect(), delay);
    };
  }

  /** Reconnects at once when the page returns to the foreground or the network comes back. */
  private readonly wake = () => {
    if (this.closed || document.visibilityState !== 'visible') return;
    if (this.ws && this.ws.readyState <= WebSocket.OPEN) return;
    clearTimeout(this.retryTimer);
    this.connect();
  };

  private readonly keepAlive = () => {
    const ws = this.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (Date.now() - this.lastHeard > SILENT_MS) {
      ws.close();
      return;
    }
    ws.send(KEEPALIVE_PING);
  };

  private receive(frame: string): void {
    const payload = this.joiner.push(frame);
    if (payload === null) return;
    this.incoming = this.incoming
      .then(async () => {
        const text = await unseal(await this.key, otherRole(this.role), payload);
        const message = JSON.parse(text) as In | RtcSignal;
        if (isRtcSignal(message)) await this.signal(message);
        else this.events.message(message as In);
      })
      .catch((error: unknown) => console.warn('remote control: dropped a frame', error));
  }

  private async signal(message: RtcSignal): Promise<void> {
    if (message.type === 'ice') {
      if (this.pc) await this.pc.addIceCandidate(message.candidate ?? undefined);
      return;
    }
    const { description } = message;
    if (description.type === 'offer') {
      this.closeDirect();
      const pc = this.peerConnection();
      pc.ondatachannel = ({ channel }) => this.wireChannel(channel);
      await pc.setRemoteDescription(description);
      await pc.setLocalDescription();
      if (pc.localDescription) this.send({ type: 'rtc', description: pc.localDescription.toJSON() });
    } else if (this.pc) {
      await this.pc.setRemoteDescription(description);
    }
  }

  private peerConnection(): RTCPeerConnection {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.pc = pc;
    pc.onicecandidate = ({ candidate }) => {
      this.send({ type: 'ice', candidate: candidate ? candidate.toJSON() : null });
    };
    pc.onconnectionstatechange = () => {
      if (this.pc === pc && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) this.closeDirect();
    };
    return pc;
  }

  private wireChannel(dc: RTCDataChannel): void {
    this.dc = dc;
    dc.onopen = () => this.refreshStatus();
    dc.onclose = () => {
      if (this.dc !== dc) return;
      this.dc = null;
      this.refreshStatus();
    };
    dc.onmessage = ({ data }) => this.receive(String(data));
  }

  private closeDirect(): void {
    const { dc, pc } = this;
    this.dc = null;
    this.pc = null;
    dc?.close();
    pc?.close();
    if (!this.closed) this.refreshStatus();
  }

  private refreshStatus(): void {
    if (this.dc?.readyState === 'open') this.setStatus('direct');
    else if (this.ws?.readyState === WebSocket.OPEN) this.setStatus('relay');
    else this.setStatus(this.current === 'connecting' && this.attempt === 0 ? 'connecting' : 'offline');
  }

  private setStatus(status: ChannelStatus): void {
    if (status === this.current) return;
    this.current = status;
    this.events.status(status);
  }
}
