import { describe, it, expect } from 'vitest';
import {
  ERROR_CODE_MAP,
  getErrorBehavior,
  getErrorMessage,
  resolveErrorDisplay,
} from './error-codes';

describe('error code definitions', () => {
  it('defines the codes emitted by the orders and payments endpoints', () => {
    const expectedCodes = [
      'INSUFFICIENT_STOCK',
      'PURCHASE_LIMIT_EXCEEDED',
      'INVALID_ORDER_STATUS',
      'ORDER_EXPIRED',
      'INVALID_PAYMENT_AMOUNT',
      'CONFLICT',
    ];

    for (const code of expectedCodes) {
      expect(ERROR_CODE_MAP[code]).toBeDefined();
    }
  });

  it('keeps forward-compatible aliases for codes not yet emitted', () => {
    expect(ERROR_CODE_MAP.SOLD_OUT.behavior).toBe('refetch-tiers');
    expect(ERROR_CODE_MAP.EVENT_CLOSED.behavior).toBe('closed-state');
    expect(ERROR_CODE_MAP.PENDING_ORDER_EXISTS.behavior).toBe('link-to-order');
  });
});

describe('resolveErrorDisplay', () => {
  it('uses the mapped copy and behaviour for a known code', () => {
    const resolved = resolveErrorDisplay({
      code: 'INSUFFICIENT_STOCK',
      message: 'Raw backend message',
    });

    expect(resolved.behavior).toBe('refetch-tiers');
    expect(resolved.message).toBe(ERROR_CODE_MAP.INSUFFICIENT_STOCK.message);
  });

  it('uses the server message for generic conflicts', () => {
    const resolved = resolveErrorDisplay({
      code: 'CONFLICT',
      message: 'Event is not open for ticket reservations',
    });

    expect(resolved.behavior).toBe('inline');
    expect(resolved.message).toBe('Event is not open for ticket reservations');
  });

  it('falls back to the default message when a generic conflict has no message', () => {
    const resolved = resolveErrorDisplay({ code: 'CONFLICT' });

    expect(resolved.message).toBe('Something went wrong. Please try again.');
  });

  it('treats an unmapped code as a toast with the server message', () => {
    const resolved = resolveErrorDisplay({
      code: 'NEW_BACKEND_CODE',
      message: 'A message added by a newer backend',
    });

    expect(resolved.behavior).toBe('toast');
    expect(resolved.message).toBe('A message added by a newer backend');
  });

  it('handles error-like values without a string code', () => {
    const resolved = resolveErrorDisplay({ code: 409, message: 'Conflict details' });

    expect(resolved.behavior).toBe('toast');
    expect(resolved.message).toBe('Conflict details');
  });

  it('handles non-object rejection values', () => {
    const resolved = resolveErrorDisplay('network failure');

    expect(resolved.behavior).toBe('toast');
    expect(resolved.message).toBe('Something went wrong. Please try again.');
  });
});

describe('error display helpers', () => {
  it('extracts the message and behaviour independently', () => {
    const error = { code: 'PURCHASE_LIMIT_EXCEEDED', message: 'Backend detail' };

    expect(getErrorMessage(error)).toBe(ERROR_CODE_MAP.PURCHASE_LIMIT_EXCEEDED.message);
    expect(getErrorBehavior(error)).toBe('inline');
  });
});
