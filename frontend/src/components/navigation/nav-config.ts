import type { LucideIcon } from 'lucide-react';
import {
  Compass,
  Ticket,
  ShoppingBag,
  User,
  LayoutDashboard,
  Calendar,
  PlusCircle,
  QrCode,
  BarChart3,
  ShieldCheck,
  Settings,
  Users,
  UserCheck,
  ShieldAlert,
  CreditCard,
  Receipt,
  FileText,
  Shield,
} from 'lucide-react';
import { ROUTES } from '@/lib/constants/routes';
import type { UserRole } from '@/types/common';

/**
 * Navigation item specification describing route metadata and access controls.
 */
export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  allowedRoles?: UserRole[];
  exact?: boolean;
  badgeKey?: 'pendingApplications' | 'flaggedEvents';
}

/**
 * Portal navigation descriptor enabling quick transitions between application spaces.
 */
export interface PortalLink {
  id: string;
  label: string;
  href: string;
  icon?: LucideIcon;
  allowedRoles: UserRole[];
}

/**
 * Navigation link item rendered inside the user profile dropdown.
 */
export interface UserMenuItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  allowedRoles?: UserRole[];
  dividerBefore?: boolean;
}

/**
 * Public marketing and event exploration navigation configuration.
 */
export const PUBLIC_NAV_ITEMS: NavItem[] = [
  {
    id: 'attendees',
    label: 'For Attendees',
    href: '/#attendees',
    icon: Ticket,
  },
  {
    id: 'organizers',
    label: 'For Organizers',
    href: '/#organizers',
    icon: Calendar,
  },
  {
    id: 'faq',
    label: 'FAQ',
    href: '/#faq',
    icon: Compass,
  },
  {
    id: 'explore',
    label: 'Explore Events',
    href: ROUTES.EXPLORE,
    icon: Compass,
  },
];

/**
 * Attendee shell navigation links.
 */
export const ATTENDEE_NAV_ITEMS: NavItem[] = [
  {
    id: 'discover',
    label: 'DISCOVER',
    href: ROUTES.EXPLORE,
    icon: Compass,
    allowedRoles: ['USER', 'ORGANIZER', 'ADMIN'],
  },
  {
    id: 'my-tickets',
    label: 'MY TICKETS',
    href: ROUTES.ATTENDEE.MY_TICKETS,
    icon: Ticket,
    allowedRoles: ['USER', 'ORGANIZER', 'ADMIN'],
  },
  {
    id: 'orders',
    label: 'ORDERS',
    href: ROUTES.ATTENDEE.ORDERS,
    icon: ShoppingBag,
    allowedRoles: ['USER', 'ORGANIZER', 'ADMIN'],
  },
  {
    id: 'profile',
    label: 'PROFILE',
    href: ROUTES.ATTENDEE.PROFILE,
    icon: User,
    allowedRoles: ['USER', 'ORGANIZER', 'ADMIN'],
  },
];

/**
 * Organizer shell sidebar navigation items.
 */
export const ORGANIZER_NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'DASHBOARD',
    href: ROUTES.ORGANIZER.DASHBOARD,
    icon: LayoutDashboard,
    allowedRoles: ['ORGANIZER', 'ADMIN'],
    exact: true,
  },
  {
    id: 'events',
    label: 'MY EVENTS',
    href: ROUTES.ORGANIZER.EVENTS,
    icon: Calendar,
    allowedRoles: ['ORGANIZER', 'ADMIN'],
    exact: true,
  },
  {
    id: 'create-event',
    label: 'CREATE EVENT',
    href: ROUTES.ORGANIZER.CREATE_EVENT,
    icon: PlusCircle,
    allowedRoles: ['ORGANIZER', 'ADMIN'],
  },
  {
    id: 'check-in',
    label: 'EVENTS & CHECK-IN',
    href: ROUTES.ORGANIZER.EVENTS,
    icon: QrCode,
    allowedRoles: ['ORGANIZER', 'ADMIN'],
    exact: true,
  },
  {
    id: 'analytics',
    label: 'SALES & ANALYTICS',
    href: ROUTES.ORGANIZER.ANALYTICS,
    icon: BarChart3,
    allowedRoles: ['ORGANIZER', 'ADMIN'],
  },
  {
    id: 'verification',
    label: 'VERIFICATION',
    href: ROUTES.ORGANIZER.VERIFICATION,
    icon: ShieldCheck,
    allowedRoles: ['ORGANIZER', 'ADMIN'],
  },
  {
    id: 'settings',
    label: 'SETTINGS',
    href: ROUTES.ORGANIZER.SETTINGS,
    icon: Settings,
    allowedRoles: ['ORGANIZER', 'ADMIN'],
  },
];

/**
 * Admin shell sidebar navigation items with notification badge associations.
 */
export const ADMIN_NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'DASHBOARD',
    href: ROUTES.ADMIN.DASHBOARD,
    icon: LayoutDashboard,
    allowedRoles: ['ADMIN'],
    exact: true,
  },
  {
    id: 'users',
    label: 'USERS',
    href: ROUTES.ADMIN.USERS,
    icon: Users,
    allowedRoles: ['ADMIN'],
  },
  {
    id: 'applications',
    label: 'APPLICATIONS',
    href: ROUTES.ADMIN.ORGANIZERS,
    icon: UserCheck,
    allowedRoles: ['ADMIN'],
    badgeKey: 'pendingApplications',
  },
  {
    id: 'moderation',
    label: 'MODERATION',
    href: ROUTES.ADMIN.MODERATION,
    icon: ShieldAlert,
    allowedRoles: ['ADMIN'],
    badgeKey: 'flaggedEvents',
  },
  {
    id: 'transactions',
    label: 'TRANSACTIONS',
    href: ROUTES.ADMIN.TRANSACTIONS,
    icon: CreditCard,
    allowedRoles: ['ADMIN'],
  },
  {
    id: 'settlements',
    label: 'SETTLEMENTS & FEES',
    href: ROUTES.ADMIN.SETTLEMENTS,
    icon: Receipt,
    allowedRoles: ['ADMIN'],
  },
  {
    id: 'audit-logs',
    label: 'AUDIT LOGS',
    href: ROUTES.ADMIN.AUDIT_LOGS,
    icon: FileText,
    allowedRoles: ['ADMIN'],
  },
];

/**
 * Portal switchers available for multi-privileged personas.
 */
export const PORTAL_LINKS: PortalLink[] = [
  {
    id: 'admin',
    label: 'SUPER ADMIN',
    href: ROUTES.ADMIN.DASHBOARD,
    icon: Shield,
    allowedRoles: ['ADMIN'],
  },
  {
    id: 'organizer',
    label: 'ORGANIZER',
    href: ROUTES.ORGANIZER.DASHBOARD,
    icon: Calendar,
    allowedRoles: ['ORGANIZER', 'ADMIN'],
  },
  {
    id: 'attendee',
    label: 'ATTENDEE',
    href: ROUTES.EXPLORE,
    icon: Compass,
    allowedRoles: ['ORGANIZER', 'ADMIN'],
  },
];

/**
 * Filters navigation items according to the caller's role.
 *
 * @param {NavItem[]} items Array of navigation configurations
 * @param {UserRole | null} role Active user role
 * @returns {NavItem[]} Filtered navigation items permitted for the role
 */
export function getNavItemsForRole(items: NavItem[], role: UserRole | null): NavItem[] {
  return items.filter((item) => {
    if (!item.allowedRoles || item.allowedRoles.length === 0) {
      return true;
    }
    if (!role) {
      return false;
    }
    return item.allowedRoles.includes(role);
  });
}

/**
 * Retrieves permitted portal links for a user, omitting the active portal context.
 *
 * @param {UserRole | null} role Active user role
 * @param {'admin' | 'organizer' | 'attendee'} [currentContext] Currently active portal context
 * @returns {PortalLink[]} Permitted destination portal links
 */
export function getPortalLinksForRole(
  role: UserRole | null,
  currentContext?: 'admin' | 'organizer' | 'attendee'
): PortalLink[] {
  if (!role) {
    return [];
  }

  return PORTAL_LINKS.filter((portal) => {
    if (currentContext && portal.id === currentContext) {
      return false;
    }
    return portal.allowedRoles.includes(role);
  });
}

/**
 * Evaluates whether a target route matches the current active pathname.
 * Supports exact path matches and prefix matches for nested resources.
 *
 * @param {string} currentPath Current browser pathname
 * @param {string} targetHref Target navigation path
 * @param {boolean} [exact=false] Whether matching requires an exact path match
 * @returns {boolean} True if the route is considered active
 */
export function isRouteActive(
  currentPath: string,
  targetHref: string,
  exact: boolean = false
): boolean {
  if (!currentPath || !targetHref) {
    return false;
  }

  // Strip query strings or trailing slashes for clean comparison
  const sanitizedCurrent = currentPath.split('?')[0].replace(/\/+$/, '') || '/';
  const sanitizedTarget = targetHref.split('?')[0].replace(/\/+$/, '') || '/';

  if (exact || sanitizedTarget === '/') {
    return sanitizedCurrent === sanitizedTarget;
  }

  return (
    sanitizedCurrent === sanitizedTarget ||
    sanitizedCurrent.startsWith(`${sanitizedTarget}/`)
  );
}

/**
 * Generates user dropdown menu links based on the active role.
 *
 * @param {UserRole | null} role Active user role
 * @returns {UserMenuItem[]} Contextual menu links
 */
export function getUserMenuLinks(role: UserRole | null): UserMenuItem[] {
  const links: UserMenuItem[] = [
    {
      id: 'my-tickets',
      label: 'My Tickets',
      href: ROUTES.ATTENDEE.MY_TICKETS,
      icon: Ticket,
      allowedRoles: ['USER', 'ORGANIZER', 'ADMIN'],
    },
    {
      id: 'orders',
      label: 'My Orders',
      href: ROUTES.ATTENDEE.ORDERS,
      icon: ShoppingBag,
      allowedRoles: ['USER', 'ORGANIZER', 'ADMIN'],
    },
    {
      id: 'profile',
      label: 'Profile',
      href: ROUTES.ATTENDEE.PROFILE,
      icon: User,
      allowedRoles: ['USER', 'ORGANIZER', 'ADMIN'],
    },
  ];

  // Attendee-only link to apply for organizer permissions
  if (role === 'USER') {
    links.push({
      id: 'become-organizer',
      label: 'Become an Organizer',
      href: ROUTES.ATTENDEE.BECOME_ORGANIZER,
      icon: Calendar,
      allowedRoles: ['USER'],
      dividerBefore: true,
    });
  }

  // Multi-role portal jumpers
  if (role === 'ORGANIZER' || role === 'ADMIN') {
    links.push({
      id: 'organizer-portal',
      label: 'Organizer Dashboard',
      href: ROUTES.ORGANIZER.DASHBOARD,
      icon: LayoutDashboard,
      allowedRoles: ['ORGANIZER', 'ADMIN'],
      dividerBefore: true,
    });
  }

  if (role === 'ADMIN') {
    links.push({
      id: 'admin-portal',
      label: 'Super Admin',
      href: ROUTES.ADMIN.DASHBOARD,
      icon: ShieldAlert,
      allowedRoles: ['ADMIN'],
    });
  }

  return links;
}
