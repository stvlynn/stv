/**
 * The console's side of remote control.
 *
 * Pairing opens a room whose ticket the QR code shows. A remote that joins
 * asks to pair; the presenter sees its device and code and allows or
 * declines it. Allowing moves both into a fresh room with a fresh key and
 * hands the remote a token, so the code on the screen (and in the
 * audience's cameras) is worthless from then on. The session is kept in
 * this tab's storage, so a reload, or a switch to another edition of the
 * deck, rejoins it and the phone carries on.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ticketFragment,
  type DeckHost,
  type DeckSnapshot,
  type HostMessage,
  type InkEvent,
  type RemoteMessage,
} from '@entities/talk-remote';
import { randomBase64Url } from '@shared/lib';
import { RemoteChannel, type ChannelStatus } from '../lib/channel';
import { newKey } from '../lib/cipher';
import { pairingCode } from '../lib/device';

const SESSION_KEY = 'talks:remote:host';
const ROOM_BYTES = 16;

interface Session {
  room: string;
  key: string;
  token: string;
  /** The paired device's name, as it introduced itself. */
  device: string;
}

export interface PairingRequest {
  code: string;
  device: string;
}

export type HostPhase =
  | { kind: 'idle' }
  | { kind: 'pairing'; url: string; request: PairingRequest | null }
  | { kind: 'paired'; device: string };

type HostChannel = RemoteChannel<HostMessage, RemoteMessage>;

function readSession(): Session | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as Session | null;
    return value && value.room && value.key && value.token ? value : null;
  } catch {
    return null;
  }
}

function writeSession(session: Session | null) {
  if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else sessionStorage.removeItem(SESSION_KEY);
}

const isSlideIndex = (host: DeckHost, value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < host.slides.length;

interface Options {
  /** The deck, from the console's parent window. */
  host: DeckHost;
  /** Path of the remote page for the deck's locale, e.g. `/talks/remote/zh/`. */
  remotePath: string;
  /** The deck as the remote shows it, read when a remote is welcomed. */
  snapshot: () => DeckSnapshot;
  /** Draws the remote's ink on the presenting screen. */
  onInk: (event: InkEvent) => void;
}

export function useRemoteHost({ host, remotePath, snapshot, onInk }: Options) {
  const [session, setSession] = useState<Session | null>(readSession);
  const [pairing, setPairing] = useState<{ url: string; request: PairingRequest | null } | null>(null);
  const [status, setStatus] = useState<ChannelStatus>('connecting');
  const [present, setPresent] = useState(false);
  const sessionChannel = useRef<HostChannel | null>(null);
  const pairingChannel = useRef<HostChannel | null>(null);
  const callbacks = useRef({ snapshot, onInk });
  callbacks.current = { snapshot, onInk };

  // The paired session: answer the remote, follow its commands, report each slide change.
  useEffect(() => {
    if (!session) return;
    host.keepAlive(true);
    let welcomed = false;
    const welcome = () => channel.send({ type: 'welcome', deck: callbacks.current.snapshot(), index: host.index() });
    const channel: HostChannel = new RemoteChannel('host', session.room, session.key, {
      status: setStatus,
      peer: setPresent,
      message(message) {
        switch (message.type) {
          case 'hello':
            if (message.token !== session.token) {
              channel.send({ type: 'rejected' });
              return;
            }
            welcome();
            welcomed = true;
            channel.startDirect();
            return;
          case 'go':
            if (isSlideIndex(host, message.index)) host.go(message.index);
            return;
          case 'step':
            if (message.delta === 1 || message.delta === -1) host.step(message.delta);
            return;
          case 'ink':
            callbacks.current.onInk(message.ink);
            return;
          case 'bye':
            writeSession(null);
            host.keepAlive(false);
            setSession(null);
            return;
        }
      },
    });
    sessionChannel.current = channel;
    const offSlide = host.on('slide', (index) => channel.send({ type: 'state', index }));
    // The deck finished drawing its scenes' stills: the remote's previews get them too.
    const offStills = host.on('stills', () => {
      if (welcomed) welcome();
    });
    return () => {
      offSlide();
      offStills();
      channel.close();
      sessionChannel.current = null;
      setPresent(false);
    };
  }, [host, session]);

  const stopPairing = useCallback(() => {
    pairingChannel.current?.close();
    pairingChannel.current = null;
    setPairing(null);
  }, []);

  const startPairing = useCallback(() => {
    if (pairingChannel.current) return;
    const room = randomBase64Url(ROOM_BYTES);
    const key = newKey();
    const url = `${location.origin}${remotePath}${ticketFragment({ room, key })}`;
    const channel: HostChannel = new RemoteChannel('host', room, key, {
      status() {},
      peer(present) {
        if (!present) setPairing((current) => current && { ...current, request: null });
      },
      message(message) {
        if (message.type !== 'hello') return;
        const code = pairingCode();
        channel.send({ type: 'pending', code });
        setPairing((current) => current && { ...current, request: { code, device: message.device } });
      },
    });
    pairingChannel.current = channel;
    setPairing({ url, request: null });
  }, [remotePath]);

  useEffect(() => () => pairingChannel.current?.close(), []);

  const approve = useCallback(async () => {
    const channel = pairingChannel.current;
    const request = pairing?.request;
    if (!channel || !request) return;
    const next: Session = { room: randomBase64Url(ROOM_BYTES), key: newKey(), token: randomBase64Url(ROOM_BYTES), device: request.device };
    channel.send({ type: 'move', room: next.room, key: next.key, token: next.token });
    await channel.flush();
    sessionChannel.current?.send({ type: 'bye' });
    await sessionChannel.current?.flush();
    stopPairing();
    writeSession(next);
    setSession(next);
  }, [pairing, stopPairing]);

  const decline = useCallback(() => {
    pairingChannel.current?.send({ type: 'rejected' });
    setPairing((current) => current && { ...current, request: null });
  }, []);

  const disconnect = useCallback(async () => {
    sessionChannel.current?.send({ type: 'bye' });
    await sessionChannel.current?.flush();
    writeSession(null);
    host.keepAlive(false);
    setSession(null);
  }, [host]);

  const phase: HostPhase = pairing
    ? { kind: 'pairing', ...pairing }
    : session
      ? { kind: 'paired', device: session.device }
      : { kind: 'idle' };

  return { phase, status, present, startPairing, stopPairing, approve, decline, disconnect };
}
