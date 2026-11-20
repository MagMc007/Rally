import { describe, it, expect, afterEach, vi } from 'vitest';
import { assertSafeCheckoutUrl } from './url';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('assertSafeCheckoutUrl', () => {
  it('accepts an https URL on the configured host', () => {
    vi.stubEnv('NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS', 'checkout.chapa.co');

    const result = assertSafeCheckoutUrl(
      'https://checkout.chapa.co/checkout/payment/mock-checkout-hash'
    );

    expect(result).toBe('https://checkout.chapa.co/checkout/payment/mock-checkout-hash');
  });

  it('falls back to the default host when the allowlist is empty', () => {
    vi.stubEnv('NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS', '');

    expect(() => assertSafeCheckoutUrl('https://checkout.chapa.co/pay')).not.toThrow();
  });

  it('accepts any host listed in a comma-separated allowlist', () => {
    vi.stubEnv(
      'NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS',
      'checkout.chapa.co, sandbox.chapa.co'
    );

    expect(() => assertSafeCheckoutUrl('https://sandbox.chapa.co/checkout')).not.toThrow();
  });

  it('rejects non-https URLs', () => {
    vi.stubEnv('NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS', 'checkout.chapa.co');

    expect(() => assertSafeCheckoutUrl('http://checkout.chapa.co/pay')).toThrow(/https/i);
  });

  it('rejects hosts outside the allowlist', () => {
    vi.stubEnv('NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS', 'checkout.chapa.co');

    expect(() => assertSafeCheckoutUrl('https://malicious.example/pay')).toThrow(/host/i);
  });

  it('rejects look-alike hosts that merely end with an allowed hostname', () => {
    vi.stubEnv('NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS', 'checkout.chapa.co');

    expect(() =>
      assertSafeCheckoutUrl('https://checkout.chapa.co.evil.example/pay')
    ).toThrow(/host/i);
  });

  it('rejects embedded credentials', () => {
    vi.stubEnv('NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS', 'checkout.chapa.co');

    expect(() =>
      assertSafeCheckoutUrl('https://user:pass@checkout.chapa.co/pay')
    ).toThrow(/credentials/i);
  });

  it('rejects unsafe protocols, malformed and empty inputs', () => {
    vi.stubEnv('NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS', 'checkout.chapa.co');

    expect(() => assertSafeCheckoutUrl('javascript:alert(1)')).toThrow();
    expect(() => assertSafeCheckoutUrl('not a url')).toThrow();
    expect(() => assertSafeCheckoutUrl('')).toThrow(/valid checkout url/i);
    expect(() => assertSafeCheckoutUrl(null)).toThrow(/valid checkout url/i);
  });
});
