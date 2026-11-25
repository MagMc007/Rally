import { describe, it, expect } from 'vitest';
import type { ApiError } from '@/types/api';
import type { CheckInResult } from '../types/checkIn.types';
import { resolveCheckInOutcome } from './checkInResult';

const CHECKED_IN_AT = '2026-11-24T16:30:00.000Z';

function buildResult(overrides: Partial<CheckInResult> = {}): CheckInResult {
  return {
    ticketId: 'ticket-uuid-1',
    ticketCode: 'RLY-A3X9K7M2',
    status: 'USED',
    checkedInAt: CHECKED_IN_AT,
    attendeeName: 'Abebe Bikila',
    ticketTypeName: 'VIP Pass',
    eventTitle: 'Addis Tech Summit 2026',
    ...overrides,
  };
}

function buildError(
  code: string,
  status: number,
  message = 'Backend message',
  details: unknown = undefined
): ApiError {
  return { status, code, message, details } as unknown as ApiError;
}

describe('resolveCheckInOutcome', () => {
  it('returns success with the backend payload when a result is present', () => {
    const result = buildResult();

    expect(resolveCheckInOutcome(result)).toEqual({ kind: 'success', result });
  });

  it('returns idle when neither a result nor an error is supplied', () => {
    expect(resolveCheckInOutcome(null)).toEqual({ kind: 'idle' });
    expect(resolveCheckInOutcome(undefined, null)).toEqual({ kind: 'idle' });
  });

  it('extracts checkedInAt from already-used error details', () => {
    const error = buildError('ALREADY_USED', 409, 'Ticket was already checked in', [
      { checkedInAt: CHECKED_IN_AT },
    ]);

    expect(resolveCheckInOutcome(undefined, error)).toMatchObject({
      kind: 'already-used',
      checkedInAt: CHECKED_IN_AT,
    });
  });

  it('treats malformed already-used details as an absent timestamp without throwing', () => {
    const bareString = buildError('ALREADY_USED', 409, 'Already used', 'checkedInAt');
    const wrongShape = buildError('ALREADY_USED', 409, 'Already used', [
      { checkedInAt: 42 },
      'unexpected',
    ]);

    expect(resolveCheckInOutcome(undefined, bareString)).toMatchObject({
      kind: 'already-used',
      checkedInAt: null,
    });
    expect(resolveCheckInOutcome(undefined, wrongShape)).toMatchObject({
      kind: 'already-used',
      checkedInAt: null,
    });
  });

  it('maps invalid QR codes to the invalid-qr outcome', () => {
    expect(resolveCheckInOutcome(undefined, buildError('INVALID_QR', 400))).toMatchObject({
      kind: 'invalid-qr',
    });
  });

  it('maps wrong-event codes to the wrong-event outcome', () => {
    expect(resolveCheckInOutcome(undefined, buildError('WRONG_EVENT', 400))).toMatchObject({
      kind: 'wrong-event',
    });
  });

  it('maps not-found codes and generic 404 responses to the not-found outcome', () => {
    expect(
      resolveCheckInOutcome(undefined, buildError('TICKET_NOT_FOUND', 404))
    ).toMatchObject({ kind: 'not-found' });
    expect(resolveCheckInOutcome(undefined, buildError('NOT_FOUND', 404))).toMatchObject({
      kind: 'not-found',
    });
  });

  it('maps forbidden codes and generic 403 responses to the forbidden outcome', () => {
    expect(
      resolveCheckInOutcome(undefined, buildError('UNAUTHORIZED_CHECK_IN', 403))
    ).toMatchObject({ kind: 'forbidden' });
    expect(resolveCheckInOutcome(undefined, buildError('FORBIDDEN', 403))).toMatchObject({
      kind: 'forbidden',
    });
  });

  it('maps cancelled tickets to the cancelled outcome', () => {
    expect(
      resolveCheckInOutcome(undefined, buildError('TICKET_CANCELLED', 409))
    ).toMatchObject({ kind: 'cancelled' });
  });

  it('maps rate-limited responses to the rate-limited outcome', () => {
    expect(
      resolveCheckInOutcome(undefined, buildError('RATE_LIMIT_EXCEEDED', 429))
    ).toMatchObject({ kind: 'rate-limited' });
  });

  it('defers to the server message for unknown codes', () => {
    const outcome = resolveCheckInOutcome(
      undefined,
      buildError('NEW_BACKEND_CODE', 409, 'Specific server explanation')
    );

    expect(outcome).toEqual({
      kind: 'error',
      message: 'Specific server explanation',
    });
  });

  it('normalizes unexpected rejection values into a generic error outcome', () => {
    expect(resolveCheckInOutcome(undefined, new Error('Network down'))).toMatchObject({
      kind: 'error',
    });
  });
});
