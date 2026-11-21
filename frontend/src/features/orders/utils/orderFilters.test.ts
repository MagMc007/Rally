import { describe, it, expect } from 'vitest';
import { parseOrderFilters } from './orderFilters';

describe('parseOrderFilters', () => {
  it('uses default pagination when nothing is supplied', () => {
    expect(parseOrderFilters('')).toEqual({ status: undefined, page: 1, limit: 20 });
  });

  it('parses status, page and limit from a query string', () => {
    expect(parseOrderFilters('status=PAID&page=3&limit=50')).toEqual({
      status: 'PAID',
      page: 3,
      limit: 50,
    });
  });

  it('accepts URLSearchParams input', () => {
    const params = new URLSearchParams('status=CANCELLED&page=2');

    expect(parseOrderFilters(params)).toMatchObject({ status: 'CANCELLED', page: 2 });
  });

  it('drops unsupported status values', () => {
    expect(parseOrderFilters('status=UNKNOWN').status).toBeUndefined();
  });

  it('clamps pagination to supported bounds', () => {
    expect(parseOrderFilters('page=0&limit=500')).toMatchObject({ page: 1, limit: 100 });
  });
});
