import { ROUTES } from '@/lib/constants/routes';
import type { UserRole } from '@/types/common';
import { getSafeRedirectUrl } from './url';

/**
 * Resolves the post-authentication destination. Elevated portal roles go
 * straight to their workspace; other accounts honour a safe `next` parameter.
 *
 * @param {UserRole | null | undefined} role Authenticated user's role
 * @param {string | null | undefined} nextParam Raw `next` query parameter
 * @returns {string} Same-origin route to navigate to after sign-in
 */
export function resolvePostLoginRedirect(
  role?: UserRole | null,
  nextParam?: string | null
): string {
  if (role === 'ORGANIZER') {
    return ROUTES.ORGANIZER.DASHBOARD;
  }
  if (role === 'ADMIN') {
    return ROUTES.ADMIN.DASHBOARD;
  }

  if (!nextParam || nextParam === ROUTES.HOME) {
    return ROUTES.EXPLORE;
  }

  return getSafeRedirectUrl(nextParam, ROUTES.EXPLORE);
}
