import { describe, expect, it } from 'vitest';
import { buildQueryParams } from '@/lib/utils/url';
import {
  parseAdminUserFilters,
  parseApplicationFilters,
  parseAuditFilters,
  parseModerationFilters,
  parseSettlementFilters,
  parseTransactionFilters,
  resolveModerationStatus,
  serializeAdminUserFilters,
  serializeSettlementFilters,
  serializeApplicationFilters,
  serializeModerationFilters,
  serializeTransactionFilters,
  toTransactionQuery,
  withFilterChange,
} from './adminFilters';

const ORGANIZER_ID = '550e8400-e29b-41d4-a716-446655440000';

describe('parseAdminUserFilters', () => {
  it('uses default pagination when the URL is empty', () => {
    expect(parseAdminUserFilters('')).toEqual({ page: 1, limit: 20 });
  });

  it('parses a valid role and trimmed search term', () => {
    expect(parseAdminUserFilters('role=ORGANIZER&search=%20Jane%20&page=3&limit=50')).toEqual({
      role: 'ORGANIZER',
      search: 'Jane',
      page: 3,
      limit: 50,
    });
  });

  it('discards unknown roles and clamps an oversized limit', () => {
    expect(parseAdminUserFilters('role=SUPERUSER&limit=500')).toEqual({ page: 1, limit: 100 });
  });

  it('round-trips serialized filters through the URL', () => {
    const filters = parseAdminUserFilters('role=ADMIN&search=alex&page=2');
    const query = buildQueryParams(serializeAdminUserFilters(filters));

    expect(parseAdminUserFilters(query.slice(1))).toEqual(filters);
  });
});

describe('parseApplicationFilters', () => {
  it('defaults to pagination only', () => {
    expect(parseApplicationFilters('')).toEqual({ page: 1, limit: 20 });
  });

  it('keeps a valid verification status and drops unknown values', () => {
    expect(parseApplicationFilters('status=PENDING')).toEqual({
      status: 'PENDING',
      page: 1,
      limit: 20,
    });
    expect(parseApplicationFilters('status=FLAGGED')).toEqual({ page: 1, limit: 20 });
  });

  it('serializes the selected status', () => {
    const filters = parseApplicationFilters('status=REJECTED&page=4');

    expect(serializeApplicationFilters(filters)).toEqual({
      status: 'REJECTED',
      page: '4',
      limit: '20',
    });
  });
});

describe('moderation filters', () => {
  it('falls back to the review queue for an unknown tab', () => {
    expect(parseModerationFilters('tab=archived&page=2')).toEqual({
      tab: 'queue',
      page: 2,
      limit: 20,
    });
  });

  it('resolves only the approved tab to a moderation status', () => {
    expect(resolveModerationStatus('queue')).toBeUndefined();
    expect(resolveModerationStatus('approved')).toBe('APPROVED');
  });

  it('round-trips the active tab through the URL', () => {
    const filters = parseModerationFilters('tab=approved&page=3');
    const query = buildQueryParams(serializeModerationFilters(filters));

    expect(parseModerationFilters(query.slice(1))).toEqual(filters);
  });
});

describe('transaction filters', () => {
  it('normalizes date-only URL values to UTC day boundaries', () => {
    expect(parseTransactionFilters('from=2026-07-01&to=2026-07-05')).toEqual({
      from: '2026-07-01T00:00:00.000Z',
      to: '2026-07-05T23:59:59.999Z',
      page: 1,
      limit: 20,
    });
  });

  it('maps canonical from/to values onto endpoint-specific query keys', () => {
    const filters = parseTransactionFilters(
      `status=SUCCESS&organizerId=${ORGANIZER_ID}&from=2026-07-01&to=2026-07-05&page=2`
    );

    expect(toTransactionQuery(filters)).toEqual({
      status: 'SUCCESS',
      organizerId: ORGANIZER_ID,
      startDate: '2026-07-01T00:00:00.000Z',
      endDate: '2026-07-05T23:59:59.999Z',
      page: 2,
      limit: 20,
    });
  });

  it('discards invalid statuses, identifiers and reversed ranges', () => {
    const filters = parseTransactionFilters(
      'status=UNKNOWN&organizerId=not-a-uuid&from=2026-07-10&to=2026-07-05'
    );

    expect(filters).toEqual({ page: 1, limit: 20 });
    expect(toTransactionQuery(filters)).toEqual({ page: 1, limit: 20 });
  });

  it('round-trips serialized filters through canonical URL keys', () => {
    const filters = parseTransactionFilters(`search=%20Jane%20&organizerId=${ORGANIZER_ID}`);
    const query = buildQueryParams(serializeTransactionFilters(filters));

    expect(parseTransactionFilters(query.slice(1))).toEqual(filters);
    expect(query).not.toContain('startDate');
  });
});

describe('settlement filters', () => {
  it('parses and serializes the from/to range', () => {
    const filters = parseSettlementFilters('search=Harmonic&from=2026-07-01&to=2026-07-31');
    const query = buildQueryParams(serializeSettlementFilters(filters));

    expect(filters.from).toBe('2026-07-01T00:00:00.000Z');
    expect(filters.to).toBe('2026-07-31T23:59:59.999Z');
    expect(parseSettlementFilters(query.slice(1))).toEqual(filters);
  });

  it('drops a malformed date boundary', () => {
    expect(parseSettlementFilters('from=not-a-date&to=2026-07-31')).toEqual({
      to: '2026-07-31T23:59:59.999Z',
      page: 1,
      limit: 20,
    });
  });
});

describe('parseAuditFilters', () => {
  it('accepts valid actor and entity identifiers plus free-text filters', () => {
    expect(
      parseAuditFilters(`userId=${ORGANIZER_ID}&entityId=${ORGANIZER_ID}&action=EVENT_PUBLISHED`)
    ).toEqual({
      userId: ORGANIZER_ID,
      entityId: ORGANIZER_ID,
      action: 'EVENT_PUBLISHED',
      page: 1,
      limit: 20,
    });
  });

  it('discards malformed identifiers and empty text filters', () => {
    expect(parseAuditFilters('userId=bad&entityId=bad&action=%20%20&entityType=%20')).toEqual({
      page: 1,
      limit: 20,
    });
  });
});

describe('withFilterChange', () => {
  it('resets pagination when a non-page filter changes', () => {
    const current: { status?: 'SUCCESS' | 'FAILED'; page: number; limit: number } = {
      status: 'SUCCESS',
      page: 4,
      limit: 20,
    };

    expect(withFilterChange(current, { status: 'FAILED' })).toEqual({
      status: 'FAILED',
      page: 1,
      limit: 20,
    });
  });

  it('preserves an explicitly changed page', () => {
    const current = { search: 'Jane', page: 1, limit: 20 };

    expect(withFilterChange(current, { page: 3 })).toEqual({ search: 'Jane', page: 3, limit: 20 });
  });
});
