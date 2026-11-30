import { describe, expect, it } from 'vitest';
import { resolveAdminMutationFailure, resolveAdminViewState } from './adminErrorState';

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

describe('resolveAdminViewState', () => {
  it('prefers loading while the initial query is in flight', () => {
    expect(
      resolveAdminViewState({
        isLoading: true,
        hasData: true,
        error: { status: 403, code: 'FORBIDDEN', message: 'No access' },
      })
    ).toBe('loading');
  });

  it('maps session, permission and rate-limit failures to dedicated states', () => {
    expect(
      resolveAdminViewState({ error: { status: 401, code: 'UNAUTHORIZED', message: 'Expired' } })
    ).toBe('session-expired');
    expect(
      resolveAdminViewState({ error: { status: 403, code: 'FORBIDDEN', message: 'No access' } })
    ).toBe('forbidden');
    expect(
      resolveAdminViewState({
        error: { status: 429, code: 'RATE_LIMIT_EXCEEDED', message: 'Slow down' },
      })
    ).toBe('rate-limited');
  });

  it('maps other failures to the generic error state', () => {
    expect(
      resolveAdminViewState({ error: { status: 500, code: 'INTERNAL_SERVER_ERROR', message: 'Oops' } })
    ).toBe('error');
    expect(
      resolveAdminViewState({ error: { status: 409, code: 'CONFLICT', message: 'Conflict' } })
    ).toBe('error');
  });

  it('distinguishes an empty result from a ready result', () => {
    expect(resolveAdminViewState({ hasData: false })).toBe('empty');
    expect(resolveAdminViewState({ hasData: true })).toBe('ready');
  });
});
