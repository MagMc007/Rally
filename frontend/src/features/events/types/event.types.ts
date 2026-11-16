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
  startAt: string;
  endAt: string;
  status: EventStatus;
  moderationStatus: ModerationStatus;
  moderationReason?: string | null;
  createdAt: string;
  updatedAt?: string;
  organizer?: EventOrganizer;
  ticketTypesSummary: TicketTypeSummary[];
}

/**
 * Comprehensive event detail record including full organizer projection and tiers summary.
 */
export interface EventDetail extends EventSummary {
  ticketTypesSummary: TicketTypeSummary[];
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
  purchaseLimit: number | null;
  createdAt: string;
  updatedAt: string;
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

