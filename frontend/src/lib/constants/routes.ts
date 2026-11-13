/**
 * Central application route paths and role-based redirect destinations.
 */

export const ROUTES = {
  HOME: '/',
  EXPLORE: '/events',
  EVENT_DETAIL: (id: string) => `/events/${id}`,
  LOGIN: '/login',
  SIGNUP: '/signup',
  ATTENDEE: {
    ORDERS: '/orders',
    ORDER_DETAIL: (id: string) => `/orders/${id}`,
    CONFIRMATION: (id: string) => `/orders/${id}/confirmation`,
    TICKETS: '/tickets',
    TICKET_DETAIL: (id: string) => `/tickets/${id}`,
    PROFILE: '/profile',
    APPLY_ORGANIZER: '/profile/apply',
  },
  ORGANIZER: {
    DASHBOARD: '/organizer/dashboard',
    EVENTS: '/organizer/events',
    CREATE_EVENT: '/organizer/events/new',
    EDIT_EVENT: (id: string) => `/organizer/events/${id}/edit`,
    EVENT_OVERVIEW: (id: string) => `/organizer/events/${id}`,
    TICKET_TYPES: (id: string) => `/organizer/events/${id}/ticket-types`,
    CHECK_IN: (id: string) => `/organizer/events/${id}/check-in`,
    SALES: (id: string) => `/organizer/events/${id}/sales`,
    ATTENDEES: (id: string) => `/organizer/events/${id}/attendees`,
    ANALYTICS: (id: string) => `/organizer/events/${id}/analytics`,
  },
  ADMIN: {
    DASHBOARD: '/admin/dashboard',
    USERS: '/admin/users',
    ORGANIZERS: '/admin/organizers',
    MODERATION: '/admin/events',
    TRANSACTIONS: '/admin/transactions',
    SETTLEMENTS: '/admin/settlements',
    PLATFORM_FEES: '/admin/platform-fees',
    AUDIT_LOGS: '/admin/audit-logs',
  },
  DIAGNOSTICS: '/diagnostics',
} as const;

