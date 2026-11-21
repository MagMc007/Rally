import type { Ticket, TicketStatus } from '../types/ticket.types';

/** Presentation buckets for the ticket wallet. */
export type TicketBucket = 'upcoming' | 'past';

/** Tickets belonging to one event, already ordered for display. */
export interface TicketGroup {
  eventId: string;
  event: Ticket['event'];
  title: string;
  startAt: string | null;
  tickets: Ticket[];
  bucket: TicketBucket;
}

/** Bucketed ticket groups, each sorted by soonest event start time. */
export interface GroupedTickets {
  upcoming: TicketGroup[];
  past: TicketGroup[];
}

const PAST_TICKET_STATUSES = new Set<TicketStatus>(['USED', 'CANCELLED']);

/**
 * Resolves a pass into the upcoming or past bucket using only its status and event start time.
 *
 * @param {Ticket} ticket Issued pass
 * @param {Date} now Reference time supplied by the caller
 * @returns {TicketBucket} Bucket key
 */
export function getTicketBucket(ticket: Ticket, now: Date): TicketBucket {
  if (PAST_TICKET_STATUSES.has(ticket.status)) {
    return 'past';
  }

  const rawStartAt = ticket.event?.startAt;
  if (!rawStartAt) {
    return 'upcoming';
  }

  const startTime = new Date(rawStartAt).getTime();
  if (Number.isNaN(startTime)) {
    return 'upcoming';
  }

  return startTime < now.getTime() ? 'past' : 'upcoming';
}

/**
 * Compares groups by soonest start time; groups without a usable date sort last.
 *
 * @param {TicketGroup} left First group
 * @param {TicketGroup} right Second group
 * @returns {number} Negative, zero or positive comparison result
 */
function compareByStartAt(left: TicketGroup, right: TicketGroup): number {
  const leftTime = left.startAt ? new Date(left.startAt).getTime() : Number.NaN;
  const rightTime = right.startAt ? new Date(right.startAt).getTime() : Number.NaN;
  const leftHasDate = Number.isFinite(leftTime);
  const rightHasDate = Number.isFinite(rightTime);

  if (leftHasDate && rightHasDate) {
    return leftTime - rightTime;
  }
  if (leftHasDate) {
    return -1;
  }
  if (rightHasDate) {
    return 1;
  }
  return left.eventId.localeCompare(right.eventId);
}

/**
 * Groups issued passes by event and prepares them for the ticket wallet.
 * Groups are ordered by soonest start time and passes by ticket code;
 * a group is upcoming when at least one of its passes is still upcoming.
 *
 * @param {Ticket[]} tickets Issued passes returned by the API
 * @param {Date} [now] Reference time for the upcoming/past split
 * @returns {GroupedTickets} Upcoming and past groups in display order
 */
export function groupTickets(tickets: Ticket[], now: Date = new Date()): GroupedTickets {
  const byEvent = new Map<string, TicketGroup>();

  for (const ticket of tickets) {
    let group = byEvent.get(ticket.eventId);

    if (!group) {
      group = {
        eventId: ticket.eventId,
        event: undefined,
        title: '',
        startAt: null,
        tickets: [],
        bucket: 'upcoming',
      };
      byEvent.set(ticket.eventId, group);
    }

    group.tickets.push(ticket);

    if (!group.event && ticket.event) {
      group.event = ticket.event;
      group.title = ticket.event.title;
      group.startAt = ticket.event.startAt;
    }
  }

  const groups: TicketGroup[] = Array.from(byEvent.values()).map((group) => {
    const orderedTickets = [...group.tickets].sort((left, right) =>
      left.ticketCode.localeCompare(right.ticketCode)
    );

    return {
      ...group,
      tickets: orderedTickets,
      bucket: orderedTickets.some((ticket) => getTicketBucket(ticket, now) === 'upcoming')
        ? 'upcoming'
        : 'past',
    };
  });

  groups.sort(compareByStartAt);

  return {
    upcoming: groups.filter((group) => group.bucket === 'upcoming'),
    past: groups.filter((group) => group.bucket === 'past'),
  };
}
