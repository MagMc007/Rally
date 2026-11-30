import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeStore } from '@/store';
import { adminApi } from './adminApi';

/**
 * Builds a JSON response for the mocked Express API.
 */
function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('adminApi', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('exposes every platform oversight endpoint', () => {
    expect(adminApi.endpoints.getAdminDashboard).toBeDefined();
    expect(adminApi.endpoints.listAdminTransactions).toBeDefined();
    expect(adminApi.endpoints.getAdminTransactionDetail).toBeDefined();
    expect(adminApi.endpoints.listAdminSettlements).toBeDefined();
    expect(adminApi.endpoints.getAdminSettlementDetail).toBeDefined();
    expect(adminApi.endpoints.getPlatformFees).toBeDefined();
    expect(adminApi.endpoints.updatePlatformFee).toBeDefined();
    expect(adminApi.endpoints.listAuditLogs).toBeDefined();
    expect(adminApi.endpoints.getAuditLogDetail).toBeDefined();
  });

  it('unwraps the dashboard envelope and omits refund-derived fields', async () => {
    const dashboard = {
      users: { total: 10, byRole: { USER: 7, ORGANIZER: 2, ADMIN: 1 } },
      organizers: { totalApproved: 2, pendingApplications: 1 },
      events: {
        total: 4,
        byStatus: { DRAFT: 1, PUBLISHED: 2, CLOSED: 0, CANCELLED: 0, COMPLETED: 1 },
        flaggedForModeration: 0,
      },
      financials: {
        grossMerchandiseValue: '1000.00',
        platformFeesCollected: '50.00',
        netOrganizerRevenue: '950.00',
        successfulPaymentsCount: 4,
      },
      actionablePending: { pendingOrganizerApplications: 1, flaggedEvents: 0 },
    };

    global.fetch = vi.fn().mockResolvedValue(jsonResponse({ success: true, data: dashboard }));

    const store = makeStore();
    const result = await store.dispatch(adminApi.endpoints.getAdminDashboard.initiate());

    expect(result.data).toEqual(dashboard);
    expect(JSON.stringify(result.data)).not.toContain('refund');
  });

  it('maps canonical transaction dates to startDate and endDate query keys', async () => {
    let capturedUrl = '';
    global.fetch = vi.fn().mockImplementation((input) => {
      capturedUrl = input instanceof Request ? input.url : String(input);
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: [],
          meta: { page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
        })
      );
    });

    const store = makeStore();
    await store.dispatch(
      adminApi.endpoints.listAdminTransactions.initiate({
        status: 'SUCCESS',
        from: '2026-07-01T00:00:00.000Z',
        to: '2026-07-31T23:59:59.999Z',
        page: 2,
        limit: 10,
      })
    );

    expect(capturedUrl).toContain('/api/admin/transactions');
    expect(capturedUrl).toContain('startDate=2026-07-01T00%3A00%3A00.000Z');
    expect(capturedUrl).toContain('endDate=2026-07-31T23%3A59%3A59.999Z');
    expect(capturedUrl).not.toContain('from=');
  });

  it('uses the organizer UUID as the settlement detail resource id', async () => {
    let capturedUrl = '';
    global.fetch = vi.fn().mockImplementation((input) => {
      capturedUrl = input instanceof Request ? input.url : String(input);
      return Promise.resolve(jsonResponse({ success: true, data: { events: [], totals: {} } }));
    });

    const store = makeStore();
    await store.dispatch(
      adminApi.endpoints.getAdminSettlementDetail.initiate({
        id: 'organizer-uuid-1',
        from: '2026-07-01T00:00:00.000Z',
      })
    );

    expect(capturedUrl).toContain('/api/admin/settlements/organizer-uuid-1');
    expect(capturedUrl).toContain('from=2026-07-01T00%3A00%3A00.000Z');
  });

  it('passes audit filters through with their endpoint-specific names', async () => {
    let capturedUrl = '';
    global.fetch = vi.fn().mockImplementation((input) => {
      capturedUrl = input instanceof Request ? input.url : String(input);
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: [],
          meta: { page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
        })
      );
    });

    const store = makeStore();
    await store.dispatch(
      adminApi.endpoints.listAuditLogs.initiate({
        action: 'EVENT_PUBLISHED',
        entityType: 'EVENT',
        page: 1,
        limit: 20,
      })
    );

    expect(capturedUrl).toContain('/api/admin/audit-logs');
    expect(capturedUrl).toContain('action=EVENT_PUBLISHED');
    expect(capturedUrl).toContain('entityType=EVENT');
  });

  it('applies a fee update and refetches the new history entry', async () => {
    let getCalls = 0;
    let patchUrl = '';
    let patchBody = '';

    global.fetch = vi.fn().mockImplementation(async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      const method = input instanceof Request ? input.method : init?.method || 'GET';
      const body = input instanceof Request ? await input.text() : String(init?.body || '');

      if (method === 'PATCH') {
        patchUrl = url;
        patchBody = body;
        return jsonResponse({
          success: true,
          data: {
            currentRate: '6.50',
            updatedAt: '2026-11-29T12:00:00.000Z',
            historyEntry: {
              id: 'history-uuid-1',
              feePercent: '6.50',
              effectiveFrom: '2026-11-29T12:00:00.000Z',
              reason: 'Quarterly review',
              changedBy: { id: 'admin-uuid-1', name: 'Admin', username: 'admin' },
              createdAt: '2026-11-29T12:00:00.000Z',
            },
          },
        });
      }

      getCalls += 1;
      const rate = getCalls === 1 ? '5.00' : '6.50';
      return jsonResponse({
        success: true,
        data: {
          currentRate: rate,
          totalCollected: '100.00',
          history:
            getCalls === 1
              ? []
              : [
                  {
                    id: 'history-uuid-1',
                    feePercent: rate,
                    effectiveFrom: '2026-11-29T12:00:00.000Z',
                    reason: 'Quarterly review',
                    changedBy: { id: 'admin-uuid-1', name: 'Admin', username: 'admin' },
                    createdAt: '2026-11-29T12:00:00.000Z',
                  },
                ],
        },
      });
    });

    const store = makeStore();
    const before = await store.dispatch(adminApi.endpoints.getPlatformFees.initiate());
    expect(before.data?.currentRate).toBe('5.00');
    expect(before.data?.history).toHaveLength(0);

    const updated = await store.dispatch(
      adminApi.endpoints.updatePlatformFee.initiate({ feePercent: 6.5, reason: 'Quarterly review' })
    );

    expect(patchUrl).toContain('/api/admin/platform-fees');
    expect(JSON.parse(patchBody)).toEqual({ feePercent: 6.5, reason: 'Quarterly review' });
    expect(updated.data?.historyEntry.feePercent).toBe('6.50');

    const after = await store.dispatch(
      adminApi.endpoints.getPlatformFees.initiate(undefined, { forceRefetch: true })
    );

    expect(after.data?.currentRate).toBe('6.50');
    expect(after.data?.history).toHaveLength(1);
  });
});
