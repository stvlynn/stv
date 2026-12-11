import { describe, expect, it } from 'vitest';
import { parseTicket, ticketFragment } from './session';

const room = 'A'.repeat(22);

describe('remote ticket', () => {
  it('round-trips through the URL fragment', () => {
    const ticket = { room, key: 'k_-9', token: 't0' };
    expect(parseTicket(ticketFragment(ticket))).toEqual(ticket);
    expect(parseTicket(ticketFragment({ room, key: 'k' }))).toEqual({ room, key: 'k', token: undefined });
  });

  it('refuses a fragment without a valid room and key', () => {
    expect(parseTicket('')).toBeNull();
    expect(parseTicket(`#r=${room}`)).toBeNull();
    expect(parseTicket('#r=short&k=k')).toBeNull();
  });
});
