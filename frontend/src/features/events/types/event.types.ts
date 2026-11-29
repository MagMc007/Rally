import type { PaginationMeta } from '@/types/api';
import type { EventCategory, EventStatus, ModerationStatus } from '@/types/common';

/**
 * Public profile projection of an event organizer.
 */
export interface EventOrganizer {
  id: string;
  name: string;
  username: string | null;
}

/**
 * Condensed summary of a ticket tier embedded in event detail responses.
 */
export interface TicketTypeSummary {
  id: string;
  name: string;
  price: string;
  available: number;
}

/**
 * Standalone ticket tier model returned by the event ticket types sub-resource.
 */
export interface TicketTypeTier {
  id: string;
  eventId: string;
  name: string;
  description: string | null;
  price: string;
  quantity: number;
  soldQuantity: number;
  available: number;
  maxPurchasable: number;
  purchaseLimit: number | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Event entity representation returned by public discovery and listing endpoints.
 */
export interface EventSummary {
  id: string;
  organizerId: string;
  title: string;
  description: string | null;
  bannerUrl: string | null;
  category: EventCategory;
  venue: string;
  city: string;
  location: string;
  latitude: string | null;
  longitude: string | null;
  policies?: string | null;
  startAt: string;
  endAt: string;
  status: EventStatus;
  moderationStatus: ModerationStatus;
  moderationReason?: string | null;
  createdAt: string;
  updatedAt?: string;
  organizer?: EventOrganizer;
  ticketTypesSummary: TicketTypeSummary[];
  ticketTypes?: TicketTypeTier[];
  hasSales?: boolean;
  totalSold?: number;
  totalCapacity?: number;
  grossRevenue?: string;
}

/**
 * Comprehensive event detail record including full organizer projection and tiers summary.
 */
export interface EventDetail extends EventSummary {
  ticketTypesSummary: TicketTypeSummary[];
}

/**
 * Query parameters for public event search and discovery.
 */
export interface EventListQuery {
  search?: string;
  category?: EventCategory;
  venue?: string;
  city?: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  status?: EventStatus;
  mine?: boolean;
  page?: number;
  limit?: number;
  when?: string;
  price?: string;
  sort?: string;
}

/**
 * Paginated response structure unwrapped by the base query client.
 */
export interface EventListResponse {
  items: EventSummary[];
  meta: PaginationMeta;
}

/**
 * Request payload structure for creating a new event in draft status.
 */
export interface CreateEventRequest {
  title: string;
  description?: string | null;
  bannerUrl?: string | null;
  category: EventCategory;
  venue: string;
  city: string;
  policies?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  startAt: string;
  endAt: string;
}

/**
 * Request payload structure for modifying an existing event.
 */
export interface UpdateEventRequest {
  title?: string;
  description?: string | null;
  bannerUrl?: string | null;
  category?: EventCategory;
  venue?: string;
  city?: string;
  policies?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  startAt?: string;
  endAt?: string;
}

/**
 * Query parameters accepted by the administrative moderation listing.
 */
export interface ModerationEventQuery {
  status?: ModerationStatus;
  page?: number;
  limit?: number;
}

/**
 * Administrative moderation action applied to an event.
 */
export type ModerateEventAction = 'APPROVE' | 'REMOVE' | 'FLAG';

/**
 * Request payload accepted by the event moderation endpoint.
 */
export interface ModerateEventRequest {
  action: ModerateEventAction;
  reason?: string | null;
}

/**
 * Paginated moderation list after the API envelope has been unwrapped.
 */
export interface ModerationEventListResponse {
  items: EventSummary[];
  meta: PaginationMeta;
}
