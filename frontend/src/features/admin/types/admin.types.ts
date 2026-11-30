import type { PaginationMeta } from '@/types/api';
import type { EventStatus, PaymentStatus, UserRole } from '@/types/common';
import type { OrganizerVerificationStatus } from '@/features/organizer';

/**
 * Platform-wide counts returned by the administrative overview endpoint.
 * Refund-derived counters are intentionally absent from the frontend contract.
 */
export interface AdminDashboardData {
  users: {
    total: number;
    byRole: Record<UserRole, number>;
  };
  organizers: {
    totalApproved: number;
    pendingApplications: number;
  };
  events: {
    total: number;
    byStatus: Record<EventStatus, number>;
    flaggedForModeration: number;
  };
  financials: {
    grossMerchandiseValue: string;
    platformFeesCollected: string;
    netOrganizerRevenue: string;
    successfulPaymentsCount: number;
  };
  actionablePending: {
    pendingOrganizerApplications: number;
    flaggedEvents: number;
  };
}

/**
 * Public organizer projection embedded in transaction and settlement records.
 */
export interface AdminOrganizerSummary {
  id: string;
  name: string;
  username: string | null;
  businessName?: string | null;
  email?: string | null;
  phone?: string | null;
}

/**
 * Buyer projection embedded in the transaction ledger and detail views.
 */
export interface AdminTransactionUser {
  id: string;
  name: string;
  username: string | null;
  role?: UserRole;
  email?: string | null;
  createdAt?: string;
}

/**
 * Event projection attached to a transaction's ticket tier.
 */
export interface AdminTransactionEvent {
  id: string;
  title: string;
  organizerId?: string;
  organizer?: AdminOrganizerSummary | null;
  description?: string | null;
  venue?: string;
  city?: string;
  location?: string | null;
  startAt?: string;
  endAt?: string;
  status?: EventStatus;
}

/**
 * Ticket tier projection attached to a transaction's order.
 */
export interface AdminTransactionTicketType {
  id: string;
  name: string;
  price: string;
  event?: AdminTransactionEvent | null;
}

/**
 * Order projection attached to a transaction.
 */
export interface AdminTransactionOrder {
  id: string;
  quantity: number;
  totalAmount: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
  expiresAt?: string | null;
  user?: AdminTransactionUser | null;
  ticketType?: AdminTransactionTicketType | null;
}

/**
 * Issued ticket projection returned with a transaction detail record.
 */
export interface AdminIssuedTicket {
  id: string;
  ticketCode: string;
  status: string;
  checkedInAt: string | null;
  createdAt?: string;
}

/**
 * A single payment ledger row from the administrative transaction list.
 */
export interface AdminTransaction {
  id: string;
  transactionId: string;
  amount: string;
  status: PaymentStatus;
  paymentMethod: string | null;
  platformFee: string;
  organizerAmount: string;
  paidAt: string | null;
  createdAt: string;
  order: AdminTransactionOrder | null;
}

/**
 * Deep-inspection projection for one payment, its order, tickets, event and buyer.
 */
export interface AdminTransactionDetail extends AdminTransaction {
  updatedAt?: string;
  buyer: AdminTransactionUser | null;
  event: AdminTransactionEvent | null;
  ticketType: Pick<AdminTransactionTicketType, 'id' | 'name' | 'price'> | null;
  tickets: AdminIssuedTicket[];
}

/**
 * Paginated transaction ledger after envelope unwrapping.
 */
export interface AdminTransactionList {
  items: AdminTransaction[];
  meta: PaginationMeta;
}

/**
 * Aggregated settlement figures for one organizer.
 */
export interface AdminSettlementSummary {
  organizer: AdminOrganizerSummary;
  completedEventsCount: number;
  successfulPaymentsCount: number;
  grossSales: string;
  platformFees: string;
  netSales: string;
  netPayableBalance: string;
}

/**
 * Paginated organizer settlement ledger after envelope unwrapping.
 */
export interface AdminSettlementList {
  items: AdminSettlementSummary[];
  meta: PaginationMeta;
}

/**
 * Ticket tier capacity snapshot embedded in an event settlement row.
 */
export interface AdminSettlementTicketType {
  id: string;
  name: string;
  price: string;
  quantity: number;
  soldQuantity: number;
}

/**
 * Event-level settlement row for a single organizer.
 */
export interface AdminSettlementEvent {
  id: string;
  title: string;
  status: EventStatus;
  startAt: string;
  endAt: string;
  isSettlementEligible: boolean;
  grossSales: string;
  platformFees: string;
  netSales: string;
  payableBalance: string;
  ticketTypes: AdminSettlementTicketType[];
}

/**
 * Organizer-level totals spanning all eligible events in the detail view.
 */
export interface AdminSettlementTotals {
  grossSales: string;
  platformFees: string;
  netSales: string;
  netPayableBalance: string;
}

/**
 * Detailed settlement breakdown keyed by organizer identifier.
 */
export interface AdminSettlementDetail {
  organizer: AdminOrganizerSummary;
  events: AdminSettlementEvent[];
  totals: AdminSettlementTotals;
}

/**
 * One platform fee rate adjustment in the configuration history.
 */
export interface PlatformFeeHistoryEntry {
  id: string;
  feePercent: string;
  effectiveFrom: string;
  reason: string | null;
  changedBy: { id: string; name: string; username: string | null } | null;
  createdAt: string;
}

/**
 * Current commission rate, collected totals and adjustment history.
 */
export interface PlatformFeeData {
  currentRate: string;
  totalCollected: string;
  history: PlatformFeeHistoryEntry[];
}

/**
 * Request body for changing the global commission rate.
 */
export interface PlatformFeeUpdateRequest {
  feePercent: number;
  reason?: string;
}

/**
 * Response returned after a commission rate adjustment.
 */
export interface PlatformFeeUpdateResult {
  currentRate: string;
  updatedAt: string;
  historyEntry: PlatformFeeHistoryEntry;
}

/**
 * Actor projection embedded in an audit log entry.
 */
export interface AuditLogActor {
  id: string;
  name: string;
  username: string | null;
  role: UserRole;
}

/**
 * A single immutable audit trail entry. Metadata is rendered as text by consumers.
 */
export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  user: AuditLogActor | null;
}

/**
 * Paginated audit trail after envelope unwrapping.
 */
export interface AuditLogList {
  items: AuditLogEntry[];
  meta: PaginationMeta;
}

/**
 * Canonical URL-backed filters for the administrative user list.
 */
export interface AdminUserFilters {
  role?: UserRole;
  search?: string;
  page: number;
  limit: number;
}

/**
 * Canonical URL-backed filters for the organizer application list.
 */
export interface AdminApplicationFilters {
  status?: OrganizerVerificationStatus;
  page: number;
  limit: number;
}

/**
 * Active moderation tab. "queue" maps to the default flagged/removed listing,
 * while "approved" maps to the approved moderation status.
 */
export type ModerationTab = 'queue' | 'approved';

/**
 * Canonical URL-backed filters for the moderation queue.
 */
export interface ModerationFilters {
  tab: ModerationTab;
  page: number;
  limit: number;
}

/**
 * Canonical URL-backed filters for the transaction ledger.
 */
export interface TransactionFilters {
  status?: PaymentStatus;
  search?: string;
  organizerId?: string;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}

/**
 * Canonical URL-backed filters for organizer settlements.
 */
export interface SettlementFilters {
  search?: string;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}

/**
 * Canonical URL-backed filters for the audit trail.
 */
export interface AuditFilters {
  userId?: string;
  action?: string;
  entityType?: string;
  entityId?: string;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}
