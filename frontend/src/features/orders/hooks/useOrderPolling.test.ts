import { describe, it, expect } from 'vitest';
import { shouldContinuePolling } from './useOrderPolling';

describe('shouldContinuePolling', () => {
  it('continues while enabled and not terminal', () => {
    expect(
      shouldContinuePolling({ enabled: true, shouldStop: false, hasTimedOut: false })
    ).toBe(true);
  });

  it('stops on a terminal order state', () => {
    expect(
      shouldContinuePolling({ enabled: true, shouldStop: true, hasTimedOut: false })
    ).toBe(false);
  });

  it('stops after the timeout window', () => {
    expect(
      shouldContinuePolling({ enabled: true, shouldStop: false, hasTimedOut: true })
    ).toBe(false);
  });

  it('stops when not enabled', () => {
    expect(
      shouldContinuePolling({ enabled: false, shouldStop: false, hasTimedOut: false })
    ).toBe(false);
  });
});
