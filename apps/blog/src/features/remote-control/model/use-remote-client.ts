/**
 * The remote's side of remote control: joins the room in the URL's ticket,
 * introduces itself, waits for the presenter to allow it, follows the move
 * to the session room (the new ticket replaces the URL's fragment, so a
 * reload rejoins it), then mirrors the deck and sends commands.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  parseTicket,
  ticketFragment,
  type DeckSnapshot,
  type HostMessage,
  type InkEvent,
  type RemoteMessage,
  type RemoteTicket,
} from '@entities/talk-remote';
import { RemoteChannel, type ChannelStatus } from '../lib/channel';

/**
 * - `invalid`: the URL carries no ticket
 * - `waiting`: the console is not in the room (yet, or any more)
 * - `pending`: the presenter has to allow this device
 * - `declined`: the presenter declined it
 * - `ready`: paired; the deck is here
 * - `ended`: either side ended the session
 * - `replaced`: this remote was opened again elsewhere
 */
export type ClientPhase = 'invalid' | 'connecting' | 'waiting' | 'pending' | 'declined' | 'ready' | 'ended' | 'replaced';

type ClientChannel = RemoteChannel<RemoteMessage, HostMessage>;

const readTicket = () => parseTicket(location.hash);

export function useRemoteClient(device: string) {
  const [ticket, setTicket] = useState<RemoteTicket | null>(readTicket);
  const [phase, setPhase] = useState<ClientPhase>(() => (readTicket() ? 'connecting' : 'invalid'));
  const [status, setStatus] = useState<ChannelStatus>('connecting');
  const [code, setCode] = useState('');
  const [deck, setDeck] = useState<DeckSnapshot | null>(null);
  const [index, setIndex] = useState(0);
  const [hostPresent, setHostPresent] = useState(false);
  const channel = useRef<ClientChannel | null>(null);

  useEffect(() => {
    if (!ticket) return;
    const current: ClientChannel = new RemoteChannel('remote', ticket.room, ticket.key, {
      status(next) {
        setStatus(next);
        if (next === 'replaced') setPhase('replaced');
      },
      peer(present) {
        setHostPresent(present);
        if (present) current.send({ type: 'hello', device, token: ticket.token });
        else setPhase((phase) => (phase === 'connecting' || phase === 'pending' ? 'waiting' : phase));
      },
      message(message) {
        switch (message.type) {
          case 'pending':
            setCode(message.code);
            setPhase('pending');
            return;
          case 'rejected':
            setPhase('declined');
            return;
          case 'move': {
            const next = { room: message.room, key: message.key, token: message.token };
            history.replaceState(null, '', ticketFragment(next));
            setTicket(next);
            return;
          }
          case 'welcome':
            setDeck(message.deck);
            setIndex(message.index);
            setPhase('ready');
            return;
          case 'state':
            setIndex(message.index);
            return;
          case 'bye':
            setPhase('ended');
            current.close();
            return;
        }
      },
    });
    channel.current = current;
    setPhase((phase) => (phase === 'ready' ? phase : 'connecting'));
    return () => {
      current.close();
      if (channel.current === current) channel.current = null;
    };
  }, [device, ticket]);

  const send = useCallback((message: RemoteMessage) => channel.current?.send(message) ?? false, []);
  const go = useCallback((target: number) => send({ type: 'go', index: target }), [send]);
  const step = useCallback((delta: -1 | 1) => send({ type: 'step', delta }), [send]);
  const ink = useCallback((event: InkEvent) => send({ type: 'ink', ink: event }), [send]);
  const disconnect = useCallback(async () => {
    const current = channel.current;
    current?.send({ type: 'bye' });
    await current?.flush();
    current?.close();
    setPhase('ended');
  }, []);

  return { phase, status, code, deck, index, hostPresent, go, step, ink, disconnect };
}
