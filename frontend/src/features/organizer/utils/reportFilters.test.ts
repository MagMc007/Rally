import { describe, it, expect } from 'vitest';
import { buildQueryParams } from '@/lib/utils/url';
import type { AttendeeStatusFilter } from '../types/report.types';
import {
  parseAttendeeFilters,
  parseReportDateRange,
  serializeAttendeeFilters,
  serializeReportDateRange,
} from './reportFilters';

describe('parseReportDateRange', () => {
  it('returns no boundaries when the URL has no date values', () => {
    expect(parseReportDateRange('')).toEqual({});
  });

  it('maps date-only values to UTC day boundaries', () => {
    expect(parseReportDateRange('from=2026-07-01&to=2026-07-05')).toEqual({
      from: '2026-07-01T00:00:00.000Z',
      to: '2026-07-05T23:59:59.999Z',
    });
  });

  it('keeps both boundaries when they fall on the same day', () => {
    expect(parseReportDateRange('from=2026-07-01&to=2026-07-01')).toEqual({
      from: '2026-07-01T00:00:00.000Z',
      to: '2026-07-01T23:59:59.999Z',
    });
  });

  it('normalizes existing ISO values through the shared events helper', () => {
    expect(parseReportDateRange('from=2026-07-01T09%3A00%3A00%2B03%3A00')).toEqual({
      from: '2026-07-01T06:00:00.000Z',
    });
  });

  it('accepts URLSearchParams input', () => {
    const params = new URLSearchParams('from=2026-07-01');

    expect(parseReportDateRange(params)).toEqual({ from: '2026-07-01T00:00:00.000Z' });
  });

  it('discards malformed dates', () => {
    expect(parseReportDateRange('from=2026-13-45&to=not-a-date')).toEqual({});
  });

  it('rejects a reversed range in full', () => {
    expect(parseReportDateRange('from=2026-07-10&to=2026-07-05')).toEqual({});
  });
});

describe('serializeReportDateRange', () => {
  it('round-trips normalized boundaries through the URL', () => {
    const parsed = parseReportDateRange('from=2026-07-01&to=2026-07-05');
    const query = buildQueryParams(serializeReportDateRange(parsed));

    expect(parseReportDateRange(query.slice(1))).toEqual(parsed);
  });

  it('drops invalid ISO values', () => {
    expect(serializeReportDateRange({ from: '07/01/2026', to: '2026-07-05T23:59:59.999Z' })).toEqual(
      { to: '2026-07-05T23:59:59.999Z' }
    );
  });

  it('drops a reversed range', () => {
    expect(
      serializeReportDateRange({
        from: '2026-07-10T00:00:00.000Z',
        to: '2026-07-05T23:59:59.999Z',
      })
    ).toEqual({});
  });
});

describe('parseAttendeeFilters', () => {
  it('uses default pagination when nothing is supplied', () => {
    expect(parseAttendeeFilters('')).toEqual({ page: 1, limit: 20 });
  });

  it('parses trimmed search, status and pagination', () => {
    expect(parseAttendeeFilters('search=%20Jane%20Doe%20&status=USED&page=2&limit=50')).toEqual({
      search: 'Jane Doe',
      status: 'USED',
      page: 2,
      limit: 50,
    });
  });

  it('exposes only VALID and USED statuses', () => {
    expect(parseAttendeeFilters('status=CANCELLED').status).toBeUndefined();
    expect(parseAttendeeFilters('status=UNKNOWN').status).toBeUndefined();
    expect(parseAttendeeFilters('status=VALID').status).toBe('VALID');
  });

  it('drops searches longer than the backend limit', () => {
    const longSearch = 'a'.repeat(101);

    expect(parseAttendeeFilters(`search=${longSearch}`).search).toBeUndefined();
  });

  it('clamps pagination to supported bounds', () => {
    expect(parseAttendeeFilters('page=0&limit=500')).toMatchObject({ page: 1, limit: 100 });
  });

  it('accepts URLSearchParams input', () => {
    const params = new URLSearchParams('status=USED&page=3');

    expect(parseAttendeeFilters(params)).toMatchObject({ status: 'USED', page: 3 });
  });
});

describe('serializeAttendeeFilters', () => {
  it('writes all supported filters as query values', () => {
    expect(
      serializeAttendeeFilters({ search: 'Jane', status: 'VALID', page: 2, limit: 50 })
    ).toEqual({ search: 'Jane', status: 'VALID', page: '2', limit: '50' });
  });

  it('omits unsupported statuses', () => {
    const filters = {
      status: 'CANCELLED' as AttendeeStatusFilter,
      page: 1,
      limit: 20,
    };

    expect(serializeAttendeeFilters(filters)).toEqual({ page: '1', limit: '20' });
  });

  it('round-trips through the URL parser', () => {
    const parsed = parseAttendeeFilters('search=Jane&status=USED&page=2&limit=50');
    const query = buildQueryParams(serializeAttendeeFilters(parsed));

    expect(parseAttendeeFilters(query.slice(1))).toEqual(parsed);
  });
});
