/**
 * Canonical lifecycle states for events.
 */
export const EVENT_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  CLOSED: 'CLOSED',
  CANCELLED: 'CANCELLED',
  COMPLETED: 'COMPLETED',
});

/**
 * Array of supported event status values.
 */
export const EVENT_STATUSES = Object.freeze(Object.values(EVENT_STATUS));

/**
 * Moderation review states for events.
 */
export const MODERATION_STATUS = Object.freeze({
  APPROVED: 'APPROVED',
  FLAGGED: 'FLAGGED',
  REMOVED: 'REMOVED',
});

/**
 * Array of supported moderation status values.
 */
export const MODERATION_STATUSES = Object.freeze(Object.values(MODERATION_STATUS));

/**
 * Administrative moderation actions.
 */
export const MODERATION_ACTIONS = Object.freeze({
  APPROVE: 'APPROVE',
  REMOVE: 'REMOVE',
  FLAG: 'FLAG',
});

/**
 * Canonical event categories.
 */
export const EVENT_CATEGORIES = Object.freeze({
  CONFERENCE: 'CONFERENCE',
  WORKSHOP: 'WORKSHOP',
  CONCERT: 'CONCERT',
  MUSIC: 'MUSIC',
  TECHNOLOGY: 'TECHNOLOGY',
  BUSINESS: 'BUSINESS',
  ARTS: 'ARTS',
  EXHIBITION: 'EXHIBITION',
  SPORTS: 'SPORTS',
  NETWORKING: 'NETWORKING',
  COMMUNITY: 'COMMUNITY',
  EDUCATION: 'EDUCATION',
  ENTERTAINMENT: 'ENTERTAINMENT',
  OTHER: 'OTHER',
});

/**
 * Array of all supported event category identifiers.
 */
export const EVENT_CATEGORY_LIST = Object.freeze(Object.values(EVENT_CATEGORIES));

/**
 * Default pagination and discovery query limits.
 */
export const DISCOVERY_DEFAULTS = Object.freeze({
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
  DEFAULT_SORT_FIELD: 'start_at',
  DEFAULT_SORT_ORDER: 'asc',
});

export default {
  EVENT_STATUS,
  EVENT_STATUSES,
  MODERATION_STATUS,
  MODERATION_STATUSES,
  MODERATION_ACTIONS,
  EVENT_CATEGORIES,
  EVENT_CATEGORY_LIST,
  DISCOVERY_DEFAULTS,
};
