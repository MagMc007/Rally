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
    DISCOVER: '/events',
    ORDERS: '/orders',
    ORDER_DETAIL: (id: string) => `/orders/${id}`,
    CONFIRMATION: (id: string) => `/orders/${id}/confirmation`,
    MY_TICKETS: '/my-tickets',
    TICKETS: '/my-tickets',
    TICKET_DETAIL: (id: string) => `/my-tickets/${id}`,
    PROFILE: '/profile',
    BECOME_ORGANIZER: '/become-organizer',
    APPLY_ORGANIZER: '/become-organizer',
  },
  ORGANIZER: {
    DASHBOARD: '/organizer/dashboard',
    EVENTS: '/organizer/events',
    CREATE_EVENT: '/organizer/events/new',
    EDIT_EVENT: (id: string) => `/organizer/events/${id}/edit`,
    EVENT_OVERVIEW: (id: string) => `/organizer/events/${id}`,
    TICKET_TYPES: (id: string) => `/organizer/events/${id}/ticket-types`,
    EVENT_CHECK_IN: (id: string) => `/organizer/events/${id}/check-in`,
    SALES: (id: string) => `/organizer/events/${id}/sales`,
    ATTENDEES: (id: string) => `/organizer/events/${id}/attendees`,
    ANALYTICS: '/organizer/analytics',
    EVENT_ANALYTICS: (id: string) => `/organizer/events/${id}/analytics`,
    VERIFICATION: '/organizer/verification',
    SETTINGS: '/organizer/settings',
  },
  ADMIN: {
    DASHBOARD: '/admin/dashboard',
    USERS: '/admin/users',
    ORGANIZERS: '/admin/organizers',
    APPLICATIONS: '/admin/organizers',
    APPLICATION_DETAIL: (id: string) => `/admin/organizers/${id}`,
    MODERATION: '/admin/events',
    TRANSACTIONS: '/admin/transactions',
    TRANSACTION_DETAIL: (id: string) => `/admin/transactions/${id}`,
    SETTLEMENTS: '/admin/settlements',
    SETTLEMENT_DETAIL: (organizerId: string) => `/admin/settlements/${organizerId}`,
    PLATFORM_FEES: '/admin/platform-fees',
    AUDIT_LOGS: '/admin/audit-logs',
  },
  DIAGNOSTICS: '/diagnostics',
} as const;

