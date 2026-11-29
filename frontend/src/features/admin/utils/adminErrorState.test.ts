import { describe, expect, it } from 'vitest';
import { resolveAdminMutationFailure } from './adminErrorState';

describe('resolveAdminMutationFailure', () => {
  it('classifies a forbidden response', () => {
    expect(
      resolveAdminMutationFailure({ status: 403, code: 'FORBIDDEN', message: 'No access' })
    ).toBe('forbidden');
  });

  it('classifies both last-admin and double-review conflicts as conflict state', () => {
    expect(
      resolveAdminMutationFailure({
        status: 409,
        code: 'CONFLICT',
        message: 'Cannot demote the last remaining administrator',
      })
    ).toBe('conflict');
    expect(
      resolveAdminMutationFailure({
        status: 409,
        code: 'CONFLICT',
        message: 'Application has already been reviewed or status has changed',
      })
    ).toBe('conflict');
  });

  it('classifies validation, rate-limit and not-found responses', () => {
    expect(
      resolveAdminMutationFailure({ status: 400, code: 'VALIDATION_ERROR', message: 'Invalid' })
    ).toBe('validation');
    expect(
      resolveAdminMutationFailure({ status: 429, code: 'RATE_LIMIT_EXCEEDED', message: 'Slow down' })
    ).toBe('rate-limited');
    expect(
      resolveAdminMutationFailure({ status: 404, code: 'NOT_FOUND', message: 'Missing' })
    ).toBe('not-found');
  });

  it('falls back to generic for server errors and non-API values', () => {
    expect(
      resolveAdminMutationFailure({ status: 500, code: 'INTERNAL_SERVER_ERROR', message: 'Oops' })
    ).toBe('generic');
    expect(resolveAdminMutationFailure(new Error('network down'))).toBe('generic');
    expect(resolveAdminMutationFailure(undefined)).toBe('generic');
  });
});
