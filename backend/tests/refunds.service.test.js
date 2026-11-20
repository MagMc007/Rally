import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Prisma } from '@prisma/client';
import {
  formatRefundResponse,
  requestRefund,
  approveRefund,
  rejectRefund,
  directRefund,
  listRefunds,
  handleEventCancellationRefunds,
} from '../src/modules/payments/service.js';
import { formatOrderResponse } from '../src/modules/orders/service.js';
import * as paymentRepository from '../src/modules/payments/repository.js';
import * as orderRepository from '../src/modules/orders/repository.js';
import * as inventory from '../src/modules/orders/inventory.js';
import * as chapaClient from '../src/integrations/chapa/client.js';
import * as auditService from '../src/modules/audit/service.js';
import { notify } from '../src/modules/notifications/service.js';
import * as databaseClient from '../src/database/client.js';
import {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  AppError,
} from '../src/utils/errors.js';
import {
  PAYMENT_STATUS,
  REFUND_STATUS,
  REFUND_ERROR_CODES,
} from '../src/modules/payments/constants.js';

vi.mock('../src/modules/payments/repository.js');
vi.mock('../src/modules/orders/repository.js');
vi.mock('../src/modules/orders/inventory.js');
vi.mock('../src/integrations/chapa/client.js');
vi.mock('../src/modules/audit/service.js');
vi.mock('../src/modules/notifications/service.js');

describe('Refunds Domain Service', () => {
  const mockUser = {
    id: '11111111-1111-1111-1111-111111111111',
    role: 'USER',
    name: 'Jane Doe',
    email: 'jane@example.com',
  };

  const mockAdmin = {
    id: '99999999-9999-9999-9999-999999999999',
    role: 'ADMIN',
    name: 'Admin User',
    email: 'admin@example.com',
  };

  const mockPayment = {
    id: 'pay-1234-uuid',
    orderId: 'ord-1234-uuid',
    transactionId: 'rly_tx_12345',
    amount: new Prisma.Decimal('250.00'),
    status: PAYMENT_STATUS.SUCCESS,
    order: {
      id: 'ord-1234-uuid',
      userId: mockUser.id,
      ticketTypeId: 'tier-1234-uuid',
      quantity: 2,
      totalAmount: new Prisma.Decimal('250.00'),
      status: 'PAID',
      ticketType: {
        id: 'tier-1234-uuid',
        name: 'VIP Admission',
        event: {
          id: 'evt-1234-uuid',
          title: 'Addis Music Fest',
          location: 'Millennium Hall',
          startAt: new Date(Date.now() + 86400000 * 5), // 5 days in future
        },
      },
      tickets: [
        { id: 't1', ticketCode: 'TC-1', status: 'VALID', checkedInAt: null },
        { id: 't2', ticketCode: 'TC-2', status: 'VALID', checkedInAt: null },
      ],
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // Default mock for withTransaction to immediately execute callback with mock tx
    vi.spyOn(databaseClient, 'withTransaction').mockImplementation(async (callback) => {
      const mockTx = {
        order: { update: vi.fn().mockResolvedValue({}) },
        ticket: {
          findFirst: vi.fn().mockResolvedValue(null),
          updateMany: vi.fn().mockResolvedValue({ count: 2 }),
        },
      };
      return callback(mockTx);
    });
  });

  describe('requestRefund', () => {
    it('should throw NotFoundError if payment is not found', async () => {
      paymentRepository.findById.mockResolvedValue(null);

      await expect(
        requestRefund({
          paymentId: 'non-existent',
          callerUser: mockUser,
          reason: 'Cannot attend',
        })
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw ForbiddenError if caller does not own the order', async () => {
      paymentRepository.findById.mockResolvedValue(mockPayment);

      await expect(
        requestRefund({
          paymentId: mockPayment.id,
          callerUser: { id: 'different-user-id', role: 'USER' },
          reason: 'Cannot attend',
        })
      ).rejects.toThrow(ForbiddenError);
    });

    it('should throw ConflictError if payment is not in SUCCESS status', async () => {
      paymentRepository.findById.mockResolvedValue({
        ...mockPayment,
        status: PAYMENT_STATUS.PENDING,
      });

      await expect(
        requestRefund({
          paymentId: mockPayment.id,
          callerUser: mockUser,
          reason: 'Cannot attend',
        })
      ).rejects.toThrow(ConflictError);
    });

    it('should throw ConflictError if any ticket has been checked in', async () => {
      paymentRepository.findById.mockResolvedValue({
        ...mockPayment,
        order: {
          ...mockPayment.order,
          tickets: [
            { id: 't1', ticketCode: 'TC-1', status: 'USED', checkedInAt: new Date() },
          ],
        },
      });

      await expect(
        requestRefund({
          paymentId: mockPayment.id,
          callerUser: mockUser,
          reason: 'Event started',
        })
      ).rejects.toThrow(ConflictError);
    });

    it('should throw ConflictError if an open refund already exists', async () => {
      paymentRepository.findById.mockResolvedValue(mockPayment);
      paymentRepository.findOpenRefundByPaymentId.mockResolvedValue({
        id: 'existing-ref',
        status: REFUND_STATUS.REQUESTED,
      });

      await expect(
        requestRefund({
          paymentId: mockPayment.id,
          callerUser: mockUser,
          reason: 'Duplicate request',
        })
      ).rejects.toThrow(ConflictError);
    });

    it('should create refund with REQUESTED status and audit trail', async () => {
      paymentRepository.findById.mockResolvedValue(mockPayment);
      paymentRepository.findOpenRefundByPaymentId.mockResolvedValue(null);

      const createdRecord = {
        id: 'new-refund-id',
        orderId: mockPayment.orderId,
        paymentId: mockPayment.id,
        requestedBy: mockUser.id,
        amount: mockPayment.amount,
        reason: 'Family emergency',
        status: REFUND_STATUS.REQUESTED,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      paymentRepository.createRefund.mockResolvedValue(createdRecord);

      const response = await requestRefund({
        paymentId: mockPayment.id,
        callerUser: mockUser,
        reason: 'Family emergency',
      });

      expect(response.id).toBe('new-refund-id');
      expect(response.status).toBe(REFUND_STATUS.REQUESTED);
      expect(response.amount).toBe('250.00');
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'REFUND_REQUESTED',
          entityId: 'new-refund-id',
        }),
        expect.anything()
      );
    });
  });

  describe('approveRefund (3-Phase Gateway Execution)', () => {
    it('should reject approval if refund is not in REQUESTED or FAILED status', async () => {
      paymentRepository.lockRefundById.mockResolvedValue({
        id: 'ref-already-done',
        status: REFUND_STATUS.PROCESSED,
        paymentId: mockPayment.id,
        orderId: mockPayment.orderId,
      });

      await expect(
        approveRefund({
          refundId: 'ref-already-done',
          adminUser: mockAdmin,
        })
      ).rejects.toThrow(ConflictError);
    });

    it('should complete Phase 1, Phase 2, and Phase 3 on successful gateway response', async () => {
      const mockRefund = {
        id: 'ref-approve-1',
        orderId: mockPayment.orderId,
        paymentId: mockPayment.id,
        requestedBy: mockUser.id,
        amount: new Prisma.Decimal('250.00'),
        reason: 'Valid customer request',
        status: REFUND_STATUS.REQUESTED,
      };

      paymentRepository.lockRefundById.mockResolvedValue(mockRefund);
      paymentRepository.lockPaymentById.mockResolvedValue(mockPayment);
      orderRepository.lockOrder.mockResolvedValue(mockPayment.order);
      orderRepository.lockTicketType.mockResolvedValue({});

      paymentRepository.updateRefund.mockImplementation(async (id, data) => ({
        ...mockRefund,
        ...data,
      }));

      chapaClient.refundPayment.mockResolvedValue({
        reference: 'chapa_ref_success_99',
        status: 'success',
      });

      const response = await approveRefund({
        refundId: 'ref-approve-1',
        adminUser: mockAdmin,
      });

      expect(response.status).toBe(REFUND_STATUS.PROCESSED);
      expect(response.chapaRefundRef).toBe('chapa_ref_success_99');
      expect(chapaClient.refundPayment).toHaveBeenCalledWith(
        expect.objectContaining({
          txRef: mockPayment.transactionId,
        })
      );
      expect(inventory.release).toHaveBeenCalledWith(
        expect.anything(),
        mockPayment.order.ticketTypeId,
        mockPayment.order.quantity
      );
    });

    it('should transition refund to FAILED and preserve orders when gateway fails', async () => {
      const mockRefund = {
        id: 'ref-fail-1',
        orderId: mockPayment.orderId,
        paymentId: mockPayment.id,
        requestedBy: mockUser.id,
        amount: new Prisma.Decimal('250.00'),
        reason: 'Valid customer request',
        status: REFUND_STATUS.REQUESTED,
      };

      paymentRepository.lockRefundById.mockResolvedValue(mockRefund);
      paymentRepository.lockPaymentById.mockResolvedValue(mockPayment);
      orderRepository.lockOrder.mockResolvedValue(mockPayment.order);

      paymentRepository.updateRefund.mockImplementation(async (id, data) => ({
        ...mockRefund,
        ...data,
      }));

      chapaClient.refundPayment.mockRejectedValue(new Error('Gateway timeout from Chapa'));

      await expect(
        approveRefund({
          refundId: 'ref-fail-1',
          adminUser: mockAdmin,
        })
      ).rejects.toThrow(AppError);

      expect(paymentRepository.updateRefund).toHaveBeenCalledWith(
        'ref-fail-1',
        expect.objectContaining({
          status: REFUND_STATUS.FAILED,
        }),
        expect.anything()
      );
    });
  });

  describe('rejectRefund', () => {
    it('should transition refund to REJECTED with mandatory rejection reason', async () => {
      const mockRefund = {
        id: 'ref-to-reject',
        orderId: mockPayment.orderId,
        paymentId: mockPayment.id,
        requestedBy: mockUser.id,
        amount: new Prisma.Decimal('250.00'),
        reason: 'No reason provided',
        status: REFUND_STATUS.REQUESTED,
      };

      paymentRepository.lockRefundById.mockResolvedValue(mockRefund);
      paymentRepository.updateRefund.mockResolvedValue({
        ...mockRefund,
        status: REFUND_STATUS.REJECTED,
        rejectionReason: 'Event policy does not permit refunds 24 hours prior',
        reviewedBy: mockAdmin.id,
        reviewedAt: new Date(),
      });

      const response = await rejectRefund({
        refundId: 'ref-to-reject',
        adminUser: mockAdmin,
        rejectionReason: 'Event policy does not permit refunds 24 hours prior',
      });

      expect(response.status).toBe(REFUND_STATUS.REJECTED);
      expect(response.rejectionReason).toBe(
        'Event policy does not permit refunds 24 hours prior'
      );
    });
  });

  describe('directRefund', () => {
    it('should create and approve refund in one atomic administrative invocation', async () => {
      paymentRepository.findById.mockResolvedValue(mockPayment);
      paymentRepository.findOpenRefundByPaymentId.mockResolvedValue(null);

      const createdRecord = {
        id: 'direct-ref-id',
        orderId: mockPayment.orderId,
        paymentId: mockPayment.id,
        requestedBy: mockAdmin.id,
        amount: mockPayment.amount,
        reason: 'Administrative courtesy refund',
        status: REFUND_STATUS.REQUESTED,
      };

      paymentRepository.createRefund.mockResolvedValue(createdRecord);
      paymentRepository.lockRefundById.mockResolvedValue(createdRecord);
      paymentRepository.lockPaymentById.mockResolvedValue(mockPayment);
      orderRepository.lockOrder.mockResolvedValue(mockPayment.order);
      orderRepository.lockTicketType.mockResolvedValue({});

      paymentRepository.updateRefund.mockImplementation(async (id, data) => ({
        ...createdRecord,
        ...data,
      }));

      chapaClient.refundPayment.mockResolvedValue({
        reference: 'chapa_direct_123',
      });

      const response = await directRefund({
        paymentId: mockPayment.id,
        adminUser: mockAdmin,
        reason: 'Administrative courtesy refund',
      });

      expect(response.status).toBe(REFUND_STATUS.PROCESSED);
      expect(response.chapaRefundRef).toBe('chapa_direct_123');
    });
  });

  describe('listRefunds', () => {
    it('should return paginated refunds with response envelope metadata', async () => {
      paymentRepository.findRefundsPaginated.mockResolvedValue({
        refunds: [
          {
            id: 'r1',
            orderId: 'o1',
            paymentId: 'p1',
            amount: new Prisma.Decimal('100.00'),
            reason: 'Test refund',
            status: REFUND_STATUS.REQUESTED,
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
      });

      const result = await listRefunds({ page: 1, limit: 20 });
      expect(result.refunds).toHaveLength(1);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
    });
  });

  describe('formatOrderResponse refund projection', () => {
    it('should include refund object when order has an associated refund', () => {
      const orderWithRefund = {
        id: 'o-ref-1',
        userId: mockUser.id,
        ticketTypeId: 'tt-1',
        quantity: 1,
        totalAmount: new Prisma.Decimal('100.00'),
        status: 'REFUNDED',
        createdAt: new Date(),
        updatedAt: new Date(),
        refunds: [
          {
            id: 'r-1',
            status: 'PROCESSED',
            amount: new Prisma.Decimal('100.00'),
            reason: 'Customer request',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      };

      const formatted = formatOrderResponse(orderWithRefund);
      expect(formatted.refund).toBeDefined();
      expect(formatted.refund.id).toBe('r-1');
      expect(formatted.refund.status).toBe('PROCESSED');
      expect(formatted.refund.amount).toBe('100.00');
    });

    it('should set refund to null when order has no refunds', () => {
      const orderWithoutRefund = {
        id: 'o-noref-1',
        userId: mockUser.id,
        ticketTypeId: 'tt-1',
        quantity: 1,
        totalAmount: new Prisma.Decimal('100.00'),
        status: 'PAID',
        createdAt: new Date(),
        updatedAt: new Date(),
        refunds: [],
      };

      const formatted = formatOrderResponse(orderWithoutRefund);
      expect(formatted.refund).toBeNull();
    });

    it('should project payment and tickets when present on PAID order', () => {
      const orderWithPaymentAndTickets = {
        id: 'o-paid-1',
        userId: mockUser.id,
        ticketTypeId: 'tt-1',
        quantity: 2,
        totalAmount: new Prisma.Decimal('200.00'),
        status: 'PAID',
        createdAt: new Date(),
        updatedAt: new Date(),
        refunds: [],
        payments: [
          {
            id: 'pay-1',
            transactionId: 'tx-12345',
            amount: new Prisma.Decimal('200.00'),
            status: 'SUCCESS',
            paymentMethod: 'telebirr',
            paidAt: new Date('2026-11-20T10:00:00.000Z'),
            createdAt: new Date('2026-11-20T09:55:00.000Z'),
            updatedAt: new Date('2026-11-20T10:00:00.000Z'),
          },
        ],
        tickets: [
          {
            id: 'tkt-1',
            ticketCode: 'RLY-CODE-1',
            status: 'VALID',
            checkedInAt: null,
            createdAt: new Date('2026-11-20T10:00:00.000Z'),
          },
          {
            id: 'tkt-2',
            ticketCode: 'RLY-CODE-2',
            status: 'VALID',
            checkedInAt: null,
            createdAt: new Date('2026-11-20T10:00:00.000Z'),
          },
        ],
      };

      const formatted = formatOrderResponse(orderWithPaymentAndTickets);
      expect(formatted.payment).toEqual({
        id: 'pay-1',
        transactionId: 'tx-12345',
        amount: '200.00',
        status: 'SUCCESS',
        paymentMethod: 'telebirr',
        paidAt: '2026-11-20T10:00:00.000Z',
        createdAt: '2026-11-20T09:55:00.000Z',
        updatedAt: '2026-11-20T10:00:00.000Z',
      });
      expect(formatted.tickets).toHaveLength(2);
      expect(formatted.tickets[0].ticketCode).toBe('RLY-CODE-1');
      expect(formatted.tickets[1].ticketCode).toBe('RLY-CODE-2');
    });

    it('should set tickets to null when order status is not PAID', () => {
      const pendingOrder = {
        id: 'o-pending-1',
        userId: mockUser.id,
        ticketTypeId: 'tt-1',
        quantity: 1,
        totalAmount: new Prisma.Decimal('100.00'),
        status: 'PENDING',
        createdAt: new Date(),
        updatedAt: new Date(),
        refunds: [],
        payments: [
          {
            id: 'pay-pend',
            transactionId: 'tx-pend',
            amount: new Prisma.Decimal('100.00'),
            status: 'PENDING',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
        tickets: [
          {
            id: 'tkt-unissued',
            ticketCode: 'RLY-PENDING',
            status: 'VALID',
            createdAt: new Date(),
          },
        ],
      };

      const formatted = formatOrderResponse(pendingOrder);
      expect(formatted.payment).toBeDefined();
      expect(formatted.payment.id).toBe('pay-pend');
      expect(formatted.payment.status).toBe('PENDING');
      expect(formatted.tickets).toBeNull();
    });
  });

  describe('handleEventCancellationRefunds', () => {
    it('should auto-create APPROVED refund records and invalidate tickets', async () => {
      const mockTx = {
        ticket: {
          updateMany: vi.fn().mockResolvedValue({ count: 5 }),
        },
        order: {
          updateMany: vi.fn().mockResolvedValue({ count: 2 }),
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'ord-cancel-1',
              payments: [
                {
                  id: 'pay-cancel-1',
                  amount: new Prisma.Decimal('500.00'),
                  status: PAYMENT_STATUS.SUCCESS,
                },
              ],
              refunds: [],
            },
          ]),
        },
        refund: {
          create: vi.fn().mockResolvedValue({ id: 'ref-created-cancel' }),
        },
      };

      await handleEventCancellationRefunds({
        eventId: 'evt-cancelled-id',
        tx: mockTx,
        cancellationReason: 'Artist unavailable',
        actorId: mockAdmin.id,
      });

      expect(mockTx.ticket.updateMany).toHaveBeenCalledWith({
        where: { eventId: 'evt-cancelled-id' },
        data: { status: 'CANCELLED' },
      });

      expect(mockTx.order.updateMany).toHaveBeenCalledWith({
        where: {
          status: 'PENDING',
          ticketType: { eventId: 'evt-cancelled-id' },
        },
        data: { status: 'CANCELLED' },
      });

      expect(mockTx.refund.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'ord-cancel-1',
          paymentId: 'pay-cancel-1',
          status: REFUND_STATUS.APPROVED,
        }),
      });
    });
  });
});


