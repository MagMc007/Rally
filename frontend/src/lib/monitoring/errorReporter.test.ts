import { describe, it, expect } from 'vitest';
import { sanitizeErrorMessage } from './errorReporter';

describe('sanitizeErrorMessage', () => {
  it('redacts token and secret parameters from diagnostic strings', () => {
    const input = 'Failed request with token=abc123secret and cookie=xyz';
    const sanitized = sanitizeErrorMessage(input);
    expect(sanitized).not.toContain('abc123secret');
    expect(sanitized).not.toContain('xyz');
    expect(sanitized).toContain('[REDACTED]');
  });
});

