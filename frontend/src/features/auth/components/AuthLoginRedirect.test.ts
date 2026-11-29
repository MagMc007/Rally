import { describe, it, expect } from 'vitest';
import { resolvePostLoginRedirect } from '@/lib/utils/authRedirect';

describe('Auth Login Post-Authentication Routing Logic', () => {
  it('routes directly to organizer dashboard when user role is ORGANIZER', () => {
    expect(resolvePostLoginRedirect('ORGANIZER')).toBe('/organizer/dashboard');
  });

  it('routes directly to organizer dashboard for ORGANIZER even if next query param was present', () => {
    expect(resolvePostLoginRedirect('ORGANIZER', '/events')).toBe('/organizer/dashboard');
  });

  it('routes directly to admin dashboard when user role is ADMIN', () => {
    expect(resolvePostLoginRedirect('ADMIN')).toBe('/admin/dashboard');
  });

  it('routes directly to admin dashboard for ADMIN even if next query param was present', () => {
    expect(resolvePostLoginRedirect('ADMIN', '/events')).toBe('/admin/dashboard');
  });

  it('routes standard USER without next param to attendee discover page', () => {
    expect(resolvePostLoginRedirect('USER', null)).toBe('/events');
  });

  it('routes standard USER with next param to requested destination', () => {
    expect(resolvePostLoginRedirect('USER', '/my-tickets')).toBe('/my-tickets');
  });

  it('routes safely when next param is relative root', () => {
    expect(resolvePostLoginRedirect('USER', '/')).toBe('/events');
  });

  it('rejects an unsafe next parameter for any role without a workspace', () => {
    expect(resolvePostLoginRedirect(undefined, 'https://evil.example')).toBe('/events');
  });
});
