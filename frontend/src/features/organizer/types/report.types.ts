import type { PaginationMeta } from '@/types/api';
import type { EventStatus } from '@/types/common';

/**
 * Ticket statuses exposed as attendee report filters.
 * Cancelled tickets are intentionally absent from the product surface.
 */
export type AttendeeStatusFilter = 'VALID' | 'USED';

/**
 * Date boundaries accepted by the report endpoints as ISO 8601 datetimes.
 */
export interface ReportDateRange {
  from?: string;
  to?: string;
}

/**
 * Cross-event financial totals returned by the organizer dashboard.
 * Money values remain decimal strings and are never recomputed in the browser.
 */
export interface OrganizerFinancials {
  grossRevenue: string;
  platformFees: string;
  netRevenue: string;
  successfulPaymentsCount: number;
}

/**
 * Aggregate dashboard payload for the authenticated organizer.
 */
export interface OrganizerDashboardData {
  totalEvents: number;
  upcomingEventsCount: number;
  eventsByStatus: Record<string, number>;
  totalTicketsSold: number;
  financials: OrganizerFinancials;
}

/**
 * Minimal event context attached to the per-event sales report.
 */
export interface EventSalesEvent {
  id: string;
  title: string;
  status: EventStatus;
  startAt: string;
  endAt: string;
}

/**
 * Backend-computed revenue figures for one event.
 */
export interface EventSalesRevenue {
  grossRevenue: string;
  platformFees: string;
  netRevenue: string;
  successfulPaymentsCount: number;
}

/**
 * Per-tier capacity and sales figures in the event sales report.
 */
export interface EventSalesTier {
  id: string;
  name: string;
  price: string;
  capacity: number;
  soldQuantity: number;
  remainingQuantity: number;
}

/**
 * Per-event sales report payload.
 */
export interface EventSalesData {
  event: EventSalesEvent;
  revenue: EventSalesRevenue;
  ticketTiers: EventSalesTier[];
  timeFilter: { from: string | null; to: string | null };
}

/**
 * Identity projection of the ticket holder. Email is nullable because the
 * backend only includes it when its privacy policy permits the caller to see it.
 */
export interface ReportAttendeeIdentity {
  id: string;
  name: string;
  username: string | null;
  email: string | null;
}

/**
 * Ticket tier projection attached to an attendee row.
 */
export interface ReportAttendeeTier {
  id: string;
  name: string;
  price: string;
}

/**
 * One issued ticket in the event attendee roster.
 * Status is kept as a string so an unknown or leaked backend value can degrade
 * through the shared neutral status badge instead of breaking the table.
 */
export interface ReportAttendee {
  ticketId: string;
  ticketCode: string;
  status: string;
  checkedIn: boolean;
  checkedInAt: string | null;
  purchasedAt: string;
  attendee: ReportAttendeeIdentity | null;
  ticketTier: ReportAttendeeTier | null;
  orderId: string | null;
}

/**
 * Paginated attendee roster after the response envelope is unwrapped.
 */
export interface EventAttendeesData {
  items: ReportAttendee[];
  meta: PaginationMeta;
}

/**
 * Event context attached to the analytics payload.
 */
export interface EventAnalyticsEvent {
  id: string;
  title: string;
  status: EventStatus;
}

/**
 * Backend-computed check-in metrics.
 */
export interface AnalyticsCheckInStats {
  totalTickets: number;
  validTickets: number;
  checkedInTickets: number;
  checkInRatePercentage: number;
}

/**
 * Backend-computed capacity utilisation metrics.
 */
export interface AnalyticsCapacityStats {
  totalCapacity: number;
  totalSoldQuantity: number;
  sellThroughRatePercentage: number;
}

/**
 * One daily sales bucket used by the chart.
 */
export interface DailySalesBucket {
  date: string | null;
  ticketsSold: number;
  grossRevenue: string;
  platformFees: string;
  netRevenue: string;
}

/**
 * Per-event analytics payload.
 */
export interface EventAnalyticsData {
  event: EventAnalyticsEvent;
  checkInStats: AnalyticsCheckInStats;
  capacityStats: AnalyticsCapacityStats;
  dailySales: DailySalesBucket[];
}

/**
 * Result of a successful CSV download triggered by the export button.
 */
export interface AttendeeExportResult {
  blob: Blob;
  filename: string;
}

/**
 * Query arguments shared by the sales and analytics endpoints.
 */
export interface EventReportQuery extends ReportDateRange {
  eventId: string;
}

/**
 * Normalized attendee table filters owned by the URL.
 */
export interface AttendeeFilters {
  search?: string;
  status?: AttendeeStatusFilter;
  page: number;
  limit: number;
}

/**
 * Query arguments for the paginated attendee endpoint.
 */
export interface EventAttendeesQuery extends AttendeeFilters {
  eventId: string;
}

/**
 * Query arguments for the CSV export endpoint. Pagination is intentionally
 * absent because the backend streams the full filtered roster.
 */
export interface AttendeeExportQuery {
  eventId: string;
  search?: string;
  status?: AttendeeStatusFilter;
}
