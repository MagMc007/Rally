/**
 * Centralized RTK Query cache tag definitions.
 */
export const TAG_TYPES = [
  'Auth',
  'Me',
  'Event',
  'EventList',
  'MyEvents',
  'TicketType',
  'Order',
  'OrderList',
  'Ticket',
  'Application',
  'User',
  'OrganizerDashboard',
  'EventSales',
  'Attendee',
  'EventAnalytics',
  'AdminDashboard',
  'Transaction',
  'Settlement',
  'PlatformFee',
  'AuditLog',
  'Moderation',
] as const;

export type TagType = (typeof TAG_TYPES)[number];

