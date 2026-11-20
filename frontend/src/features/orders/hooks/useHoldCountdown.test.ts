import { describe, it, expect } from 'vitest';
import { computeRemainingSeconds, deriveHoldOffset } from './useHoldCountdown';

const CLIENT_NOW = Date.parse('2026-11-20T14:00:00.000Z');
const EXPIRES_AT = '2026-11-20T14:10:00.000Z';

describe('deriveHoldOffset', () => {
  it('returns zero when the client clock matches the backend snapshot', () => {
    expect(deriveHoldOffset(EXPIRES_AT, 600, CLIENT_NOW)).toBe(0);
  });

  it('compensates for a client clock running ahead', () => {
    expect(deriveHoldOffset(EXPIRES_AT, 600, CLIENT_NOW + 5000)).toBe(-5000);
  });

  it('compensates for a client clock running behind', () => {
    expect(deriveHoldOffset(EXPIRES_AT, 600, CLIENT_NOW - 3000)).toBe(3000);
  });

  it('returns zero when no expiry timestamp is available', () => {
    expect(deriveHoldOffset(null, 600, CLIENT_NOW)).toBe(0);
  });
});

describe('computeRemainingSeconds', () => {
  it('matches the backend snapshot at receipt time', () => {
    expect(computeRemainingSeconds(EXPIRES_AT, 0, CLIENT_NOW)).toBe(600);
  });

  it('counts down with the derived offset', () => {
    expect(computeRemainingSeconds(EXPIRES_AT, -5000, CLIENT_NOW + 590000)).toBe(15);
  });

  it('clamps at zero after the expiry instant', () => {
    expect(computeRemainingSeconds(EXPIRES_AT, 0, CLIENT_NOW + 700000)).toBe(0);
  });

  it('returns zero for missing or invalid expiry values', () => {
    expect(computeRemainingSeconds(null, 0, CLIENT_NOW)).toBe(0);
    expect(computeRemainingSeconds('not-a-date', 0, CLIENT_NOW)).toBe(0);
  });
});
