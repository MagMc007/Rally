import { baseApi } from '@/lib/api/baseApi';
import type { PlatformFeePayload } from '../schemas/adminSchemas';
import { toTransactionQuery } from '../utils/adminFilters';
import type {
  AdminDashboardData,
  AdminSettlementDetail,
  AdminSettlementList,
  AdminTransactionDetail,
  AdminTransactionList,
  AuditFilters,
  AuditLogEntry,
  AuditLogList,
  PlatformFeeData,
  PlatformFeeUpdateResult,
  SettlementFilters,
  TransactionFilters,
} from '../types/admin.types';

/**
 * Query parameters accepted by the organizer settlement detail endpoint.
 */
export interface AdminSettlementDetailQuery {
  id: string;
  from?: string;
  to?: string;
}

/**
 * Platform oversight endpoints injected into the central API slice.
 */
export const adminApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /**
     * Retrieves platform-wide counts and financial figures.
     *
     * @returns {Promise<AdminDashboardData>} Executive overview metrics
     */
    getAdminDashboard: builder.query<AdminDashboardData, void>({
      query: () => ({
        url: '/api/admin/dashboard',
        method: 'GET',
      }),
      providesTags: [{ type: 'AdminDashboard' as const, id: 'LIST' }],
    }),

    /**
     * Retrieves a filtered, paginated platform transaction ledger.
     *
     * @param {TransactionFilters} filters Canonical filters with from/to boundaries
     * @returns {Promise<AdminTransactionList>} Paginated transaction rows
     */
    listAdminTransactions: builder.query<AdminTransactionList, TransactionFilters>({
      query: (filters) => ({
        url: '/api/admin/transactions',
        method: 'GET',
        params: toTransactionQuery(filters),
      }),
      providesTags: (result) => [
        { type: 'Transaction' as const, id: 'LIST' },
        ...(result?.items.map((transaction) => ({
          type: 'Transaction' as const,
          id: transaction.id,
        })) ?? []),
      ],
    }),

    /**
     * Retrieves the full projection for one payment by UUID or reference.
     *
     * @param {string} id Transaction UUID or Chapa reference
     * @returns {Promise<AdminTransactionDetail>} Comprehensive transaction record
     */
    getAdminTransactionDetail: builder.query<AdminTransactionDetail, string>({
      query: (id) => ({
        url: `/api/admin/transactions/${id}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'Transaction' as const, id }],
    }),

    /**
     * Retrieves per-organizer settlement totals for completed events.
     *
     * @param {SettlementFilters} filters Search, date range and pagination
     * @returns {Promise<AdminSettlementList>} Paginated organizer settlements
     */
    listAdminSettlements: builder.query<AdminSettlementList, SettlementFilters>({
      query: (filters) => ({
        url: '/api/admin/settlements',
        method: 'GET',
        params: {
          ...(filters.search ? { search: filters.search } : {}),
          ...(filters.from ? { from: filters.from } : {}),
          ...(filters.to ? { to: filters.to } : {}),
          page: filters.page,
          limit: filters.limit,
        },
      }),
      providesTags: (result) => [
        { type: 'Settlement' as const, id: 'LIST' },
        ...(result?.items.map((settlement) => ({
          type: 'Settlement' as const,
          id: settlement.organizer.id,
        })) ?? []),
      ],
    }),

    /**
     * Retrieves the event-level settlement breakdown for one organizer.
     *
     * @param {AdminSettlementDetailQuery} params Organizer id and optional date range
     * @returns {Promise<AdminSettlementDetail>} Organizer settlement ledger
     */
    getAdminSettlementDetail: builder.query<
      AdminSettlementDetail,
      AdminSettlementDetailQuery
    >({
      query: ({ id, from, to }) => ({
        url: `/api/admin/settlements/${id}`,
        method: 'GET',
        params: {
          ...(from ? { from } : {}),
          ...(to ? { to } : {}),
        },
      }),
      providesTags: (_result, _error, { id }) => [{ type: 'Settlement' as const, id }],
    }),

    /**
     * Retrieves the active commission rate, collected total and history.
     *
     * @returns {Promise<PlatformFeeData>} Platform fee configuration
     */
    getPlatformFees: builder.query<PlatformFeeData, void>({
      query: () => ({
        url: '/api/admin/platform-fees',
        method: 'GET',
      }),
      providesTags: [{ type: 'PlatformFee' as const, id: 'LIST' }],
    }),

    /**
     * Updates the global commission rate. Backend records an audit and history row.
     *
     * @param {PlatformFeePayload} payload Numeric rate and optional reason
     * @returns {Promise<PlatformFeeUpdateResult>} New rate and history entry
     */
    updatePlatformFee: builder.mutation<PlatformFeeUpdateResult, PlatformFeePayload>({
      query: (body) => ({
        url: '/api/admin/platform-fees',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: [
        { type: 'PlatformFee' as const, id: 'LIST' },
        { type: 'AdminDashboard' as const, id: 'LIST' },
      ],
    }),

    /**
     * Retrieves a filtered, paginated immutable audit trail.
     *
     * @param {AuditFilters} filters Actor, action, entity and date filters
     * @returns {Promise<AuditLogList>} Paginated audit entries
     */
    listAuditLogs: builder.query<AuditLogList, AuditFilters>({
      query: (filters) => ({
        url: '/api/admin/audit-logs',
        method: 'GET',
        params: {
          ...(filters.userId ? { userId: filters.userId } : {}),
          ...(filters.action ? { action: filters.action } : {}),
          ...(filters.entityType ? { entityType: filters.entityType } : {}),
          ...(filters.entityId ? { entityId: filters.entityId } : {}),
          ...(filters.from ? { from: filters.from } : {}),
          ...(filters.to ? { to: filters.to } : {}),
          page: filters.page,
          limit: filters.limit,
        },
      }),
      providesTags: (result) => [
        { type: 'AuditLog' as const, id: 'LIST' },
        ...(result?.items.map((log) => ({ type: 'AuditLog' as const, id: log.id })) ?? []),
      ],
    }),

    /**
     * Retrieves one audit entry including its before/after metadata.
     *
     * @param {string} id Audit log UUID
     * @returns {Promise<AuditLogEntry>} Audit record
     */
    getAuditLogDetail: builder.query<AuditLogEntry, string>({
      query: (id) => ({
        url: `/api/admin/audit-logs/${id}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'AuditLog' as const, id }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAdminDashboardQuery,
  useLazyGetAdminDashboardQuery,
  useListAdminTransactionsQuery,
  useLazyListAdminTransactionsQuery,
  useGetAdminTransactionDetailQuery,
  useListAdminSettlementsQuery,
  useLazyListAdminSettlementsQuery,
  useGetAdminSettlementDetailQuery,
  useGetPlatformFeesQuery,
  useLazyGetPlatformFeesQuery,
  useUpdatePlatformFeeMutation,
  useListAuditLogsQuery,
  useLazyListAuditLogsQuery,
  useGetAuditLogDetailQuery,
  useLazyGetAuditLogDetailQuery,
} = adminApi;
