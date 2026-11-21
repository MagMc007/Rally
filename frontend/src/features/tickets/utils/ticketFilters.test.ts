import { describe, it, expect } from 'vitest';
import { parseTicketFilters } from './ticketFilters';

describe('parseTicketFilters', () => {
  it('uses default pagination when nothing is supplied', () => {
    expect(parseTicketFilters('')).toEqual({
      status: undefined,
      eventId: undefined,
      page: 1,
      limit: 20,
    });
  });

  it('parses status, event, page and limit from a query string', () => {
    const eventId = '55555555-5555-4555-8555-555555555555';

    expect(parseTicketFilters(`status=VALID&eventId=${eventId}&page=2&limit=40`)).toEqual({
      status: 'VALID',
      eventId,
      page: 2,
      limit: 40,
    });
  });

  it('drops invalid status and malformed event identifiers', () => {
    expect(parseTicketFilters('status=UNKNOWN&eventId=not-a-uuid')).toEqual({
      status: undefined,
      eventId: undefined,
      page: 1,
      limit: 20,
    });
  });

  it('reads URLSearchParams and clamps pagination', () => {
    const params = new URLSearchParams('status=USED&page=0&limit=1000');

    expect(parseTicketFilters(params)).toMatchObject({ status: 'USED', page: 1, limit: 100 });
  });
});
