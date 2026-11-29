import { describe, it, expect } from 'vitest';
import type { Ticket } from '../types/ticket.types';
import { getTicketBucket, groupTickets } from './groupTickets';

const REFERENCE_NOW = new Date('2026-11-21T12:00:00.000Z');

const EVENT_A_ID = '55555555-5555-4555-8555-555555555555';
const EVENT_B_ID = '66666666-6666-4666-8666-666666666666';
const EVENT_C_ID = '77777777-7777-4777-8777-777777777777';

/**
 * Builds a ticket with valid defaults so each test only declares what it exercises.
 */
function makeTicket(
  overrides: Partial<Ticket> & Pick<Ticket, 'id' | 'ticketCode' | 'eventId' | 'status'>
): Ticket {
  return {
    orderId: 'order-uuid-1',
    checkedInAt: null,
    createdAt: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}

const futureEvent = {
  id: EVENT_A_ID,
  title: 'Weekly  live  Jazz  Session',
  venue: 'Bole Garden Stage',
  city: 'Addis Ababa',
  location: 'Bole Garden Stage, Addis Ababa',
  policies: null,
  startAt: '2026-12-21T18:30:00.000Z',
  endAt: '2026-12-21T22:00:00.000Z',
  bannerUrl: null,
  status: 'PUBLISHED' as const,
};

const laterEvent = {
  ...futureEvent,
  id: EVENT_C_ID,
  title: 'Startup Summit',
  startAt: '2027-01-10T09:00:00.000Z',
  endAt: '2027-01-10T17:00:00.000Z',
};

const pastEvent = {
  ...futureEvent,
  id: EVENT_B_ID,
  title: 'Comedy Night Addis',
  startAt: '2026-11-10T20:00:00.000Z',
  endAt: '2026-11-10T23:00:00.000Z',
};

describe('getTicketBucket', () => {
  it('marks used and cancelled passes as past regardless of the event date', () => {
    expect(
      getTicketBucket(
        makeTicket({
          id: 'ticket-1',
          ticketCode: 'RLY-AAAA',
          eventId: EVENT_A_ID,
          status: 'USED',
          event: futureEvent,
        }),
        REFERENCE_NOW
      )
    ).toBe('past');
  });

  it('uses the event start time for otherwise valid passes', () => {
    const base = {
      id: 'ticket-2',
      ticketCode: 'RLY-BBBB',
      eventId: EVENT_A_ID,
      status: 'VALID' as const,
    };

    expect(getTicketBucket(makeTicket({ ...base, event: futureEvent }), REFERENCE_NOW)).toBe(
      'upcoming'
    );
    expect(getTicketBucket(makeTicket({ ...base, event: pastEvent }), REFERENCE_NOW)).toBe('past');
  });

  it('keeps a pass without event dates in the upcoming bucket', () => {
    expect(
      getTicketBucket(
        makeTicket({ id: 'ticket-3', ticketCode: 'RLY-CCCC', eventId: EVENT_A_ID, status: 'VALID' }),
        REFERENCE_NOW
      )
    ).toBe('upcoming');
  });
});

describe('groupTickets', () => {
  it('groups passes by event and orders codes within each group', () => {
    const result = groupTickets(
      [
        makeTicket({
          id: 'ticket-1',
          ticketCode: 'RLY-ZZZZ',
          eventId: EVENT_A_ID,
          status: 'VALID',
          event: futureEvent,
        }),
        makeTicket({
          id: 'ticket-2',
          ticketCode: 'RLY-AAAA',
          eventId: EVENT_A_ID,
          status: 'VALID',
          event: futureEvent,
        }),
        makeTicket({
          id: 'ticket-3',
          ticketCode: 'RLY-MMMM',
          eventId: EVENT_B_ID,
          status: 'USED',
          event: pastEvent,
        }),
      ],
      REFERENCE_NOW
    );

    expect(result.upcoming).toHaveLength(1);
    expect(result.upcoming[0].eventId).toBe(EVENT_A_ID);
    expect(result.upcoming[0].title).toBe('Weekly  live  Jazz  Session');
    expect(result.upcoming[0].tickets.map((ticket) => ticket.ticketCode)).toEqual([
      'RLY-AAAA',
      'RLY-ZZZZ',
    ]);
    expect(result.past[0].eventId).toBe(EVENT_B_ID);
  });

  it('orders groups by soonest start time and places undated groups last', () => {
    const result = groupTickets(
      [
        makeTicket({
          id: 'ticket-1',
          ticketCode: 'RLY-CCCC',
          eventId: EVENT_C_ID,
          status: 'VALID',
          event: laterEvent,
        }),
        makeTicket({ id: 'ticket-2', ticketCode: 'RLY-AAAA', eventId: EVENT_A_ID, status: 'VALID' }),
        makeTicket({
          id: 'ticket-3',
          ticketCode: 'RLY-BBBB',
          eventId: EVENT_A_ID,
          status: 'VALID',
          event: futureEvent,
        }),
      ],
      REFERENCE_NOW
    );

    expect(result.upcoming.map((group) => group.eventId)).toEqual([
      EVENT_A_ID,
      EVENT_C_ID,
    ]);
  });

  it('treats a mixed-status event as upcoming while one pass is still valid', () => {
    const result = groupTickets(
      [
        makeTicket({
          id: 'ticket-1',
          ticketCode: 'RLY-AAAA',
          eventId: EVENT_A_ID,
          status: 'USED',
          event: futureEvent,
        }),
        makeTicket({
          id: 'ticket-2',
          ticketCode: 'RLY-BBBB',
          eventId: EVENT_A_ID,
          status: 'VALID',
          event: futureEvent,
        }),
      ],
      REFERENCE_NOW
    );

    expect(result.upcoming).toHaveLength(1);
    expect(result.past).toHaveLength(0);
  });

  it('does not use ticket price or payment metadata to decide the bucket', () => {
    const result = groupTickets(
      [
        makeTicket({
          id: 'ticket-1',
          ticketCode: 'RLY-AAAA',
          eventId: EVENT_A_ID,
          status: 'VALID',
          event: futureEvent,
          ticketType: { id: 'tier-1', name: 'VIP', price: '999999999.00' },
        }),
      ],
      REFERENCE_NOW
    );

    expect(result.upcoming).toHaveLength(1);
  });

  it('returns empty buckets for an empty list', () => {
    expect(groupTickets([], REFERENCE_NOW)).toEqual({ upcoming: [], past: [] });
  });
});
