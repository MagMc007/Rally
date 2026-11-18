import { describe, it, expect } from 'vitest';
import { ROUTES } from '@/lib/constants/routes';
import { getSafeRedirectUrl } from '@/lib/utils/url';
import type { UserRole } from '@/types/common';

describe('Auth Login Post-Authentication Routing Logic', () => {
  /**
   * Resolves the navigation destination following successful sign-in.
   *
   * @param {UserRole | undefined} role Authenticated user's platform role
   * @param {string | null} nextParam Optional query string redirect target
   * @returns {string} Target route URL
   */
  const resolveLoginRedirect = (role?: UserRole, nextParam?: string | null): string => {
    if (role === 'ORGANIZER') {
      return ROUTES.ORGANIZER.DASHBOARD;
    }

    if (!nextParam || nextParam === ROUTES.HOME) {
      return ROUTES.EXPLORE;
    }

    return getSafeRedirectUrl(nextParam, ROUTES.EXPLORE);
  };

  it('routes directly to organizer dashboard when user role is ORGANIZER', () => {
    const destination = resolveLoginRedirect('ORGANIZER');
    expect(destination).toBe('/organizer/dashboard');
  });

  it('routes directly to organizer dashboard for ORGANIZER even if next query param was present', () => {
    const destination = resolveLoginRedirect('ORGANIZER', '/events');
    expect(destination).toBe('/organizer/dashboard');
  });

  it('routes standard USER without next param to attendee discover page', () => {
    const destination = resolveLoginRedirect('USER', null);
    expect(destination).toBe('/events');
  });

  it('routes standard USER with next param to requested destination', () => {
    const destination = resolveLoginRedirect('USER', '/my-tickets');
    expect(destination).toBe('/my-tickets');
  });

  it('routes safely when next param is relative root', () => {
    const destination = resolveLoginRedirect('USER', '/');
    expect(destination).toBe('/events');
  });
});

