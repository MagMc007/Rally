import { describe, it, expect } from 'vitest';
import {
  PUBLIC_NAV_ITEMS,
  ATTENDEE_NAV_ITEMS,
  ORGANIZER_NAV_ITEMS,
  ADMIN_NAV_ITEMS,
  getNavItemsForRole,
  getPortalLinksForRole,
  isRouteActive,
  getUserMenuLinks,
} from './nav-config';

describe('Navigation Configuration', () => {
  describe('getNavItemsForRole', () => {
    it('returns all public navigation items regardless of authentication role', () => {
      const unauthenticated = getNavItemsForRole(PUBLIC_NAV_ITEMS, null);
      const attendee = getNavItemsForRole(PUBLIC_NAV_ITEMS, 'USER');
      const admin = getNavItemsForRole(PUBLIC_NAV_ITEMS, 'ADMIN');

      expect(unauthenticated.length).toBe(PUBLIC_NAV_ITEMS.length);
      expect(attendee.length).toBe(PUBLIC_NAV_ITEMS.length);
      expect(admin.length).toBe(PUBLIC_NAV_ITEMS.length);
    });

    it('permits attendee items for USER, ORGANIZER, and ADMIN roles', () => {
      const userItems = getNavItemsForRole(ATTENDEE_NAV_ITEMS, 'USER');
      const organizerItems = getNavItemsForRole(ATTENDEE_NAV_ITEMS, 'ORGANIZER');
      const adminItems = getNavItemsForRole(ATTENDEE_NAV_ITEMS, 'ADMIN');
      const guestItems = getNavItemsForRole(ATTENDEE_NAV_ITEMS, null);

      expect(userItems.length).toBe(ATTENDEE_NAV_ITEMS.length);
      expect(organizerItems.length).toBe(ATTENDEE_NAV_ITEMS.length);
      expect(adminItems.length).toBe(ATTENDEE_NAV_ITEMS.length);
      expect(guestItems.length).toBe(0);
    });

    it('permits organizer items only for ORGANIZER and ADMIN roles', () => {
      const userItems = getNavItemsForRole(ORGANIZER_NAV_ITEMS, 'USER');
      const organizerItems = getNavItemsForRole(ORGANIZER_NAV_ITEMS, 'ORGANIZER');
      const adminItems = getNavItemsForRole(ORGANIZER_NAV_ITEMS, 'ADMIN');

      expect(userItems.length).toBe(0);
      expect(organizerItems.length).toBe(ORGANIZER_NAV_ITEMS.length);
      expect(adminItems.length).toBe(ORGANIZER_NAV_ITEMS.length);
    });

    it('strictly isolates admin navigation items to ADMIN role only', () => {
      const userItems = getNavItemsForRole(ADMIN_NAV_ITEMS, 'USER');
      const organizerItems = getNavItemsForRole(ADMIN_NAV_ITEMS, 'ORGANIZER');
      const adminItems = getNavItemsForRole(ADMIN_NAV_ITEMS, 'ADMIN');

      expect(userItems.length).toBe(0);
      expect(organizerItems.length).toBe(0);
      expect(adminItems.length).toBe(ADMIN_NAV_ITEMS.length);
      expect(adminItems.some((item) => item.id === 'moderation')).toBe(true);
      expect(adminItems.some((item) => item.id === 'settlements')).toBe(true);
    });
  });

  describe('getPortalLinksForRole', () => {
    it('returns empty portal links for unauthenticated visitors and standard users', () => {
      expect(getPortalLinksForRole(null)).toEqual([]);
      expect(getPortalLinksForRole('USER')).toEqual([]);
    });

    it('allows ORGANIZER to view organizer and attendee portals', () => {
      const portals = getPortalLinksForRole('ORGANIZER');
      const portalIds = portals.map((p) => p.id);

      expect(portalIds).toContain('organizer');
      expect(portalIds).toContain('attendee');
      expect(portalIds).not.toContain('admin');
    });

    it('allows ADMIN to access all portals and filters out the active context', () => {
      const allAdminPortals = getPortalLinksForRole('ADMIN');
      expect(allAdminPortals.length).toBe(3);

      const fromAdminShell = getPortalLinksForRole('ADMIN', 'admin');
      const fromAdminIds = fromAdminShell.map((p) => p.id);
      expect(fromAdminIds).not.toContain('admin');
      expect(fromAdminIds).toContain('organizer');
      expect(fromAdminIds).toContain('attendee');
    });
  });

  describe('isRouteActive', () => {
    it('correctly matches exact routes', () => {
      expect(isRouteActive('/organizer/dashboard', '/organizer/dashboard', true)).toBe(true);
      expect(isRouteActive('/organizer/dashboard/events', '/organizer/dashboard', true)).toBe(false);
    });

    it('correctly matches prefix routes when exact is false', () => {
      expect(isRouteActive('/admin/users/123', '/admin/users', false)).toBe(true);
      expect(isRouteActive('/admin/users', '/admin/users', false)).toBe(true);
      expect(isRouteActive('/admin/moderation', '/admin/users', false)).toBe(false);
    });

    it('ignores query strings during active route evaluation', () => {
      expect(isRouteActive('/events?category=CONCERT&sort=date', '/events')).toBe(true);
      expect(isRouteActive('/events?category=CONCERT', '/events', true)).toBe(true);
    });

    it('handles trailing slashes defensively', () => {
      expect(isRouteActive('/profile/', '/profile')).toBe(true);
      expect(isRouteActive('/profile', '/profile/')).toBe(true);
    });
  });

  describe('getUserMenuLinks', () => {
    it('provides standard attendee links and become-organizer application link to USER', () => {
      const links = getUserMenuLinks('USER');
      const linkIds = links.map((l) => l.id);

      expect(linkIds).toContain('my-tickets');
      expect(linkIds).toContain('orders');
      expect(linkIds).toContain('profile');
      expect(linkIds).toContain('become-organizer');
      expect(linkIds).not.toContain('organizer-portal');
      expect(linkIds).not.toContain('admin-portal');
    });

    it('includes organizer dashboard portal for ORGANIZER and excludes become-organizer', () => {
      const links = getUserMenuLinks('ORGANIZER');
      const linkIds = links.map((l) => l.id);

      expect(linkIds).toContain('organizer-portal');
      expect(linkIds).not.toContain('become-organizer');
      expect(linkIds).not.toContain('admin-portal');
    });

    it('includes both organizer and admin portal links for ADMIN', () => {
      const links = getUserMenuLinks('ADMIN');
      const linkIds = links.map((l) => l.id);

      expect(linkIds).toContain('organizer-portal');
      expect(linkIds).toContain('admin-portal');
      expect(linkIds).not.toContain('become-organizer');
    });
  });
});
