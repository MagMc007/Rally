import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Prisma } from '@prisma/client';
import {
  calculateFees,
  generateTransactionReference,
  buildChapaReturnUrl,
  formatPaymentResponse,
  initiatePayment,
  getPaymentById,
} from '../src/modules/payments/service.js';
import * as paymentRepository from '../src/modules/payments/repository.js';
import * as orderRepository from '../src/modules/orders/repository.js';
import * as chapaClient from '../src/integrations/chapa/client.js';
import { env } from '../src/config/env.js';
import { chapaConfig } from '../src/config/chapa.js';
import {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  AppError,
} from '../src/utils/errors.js';

vi.mock('../src/modules/payments/repository.js');
vi.mock('../src/modules/orders/repository.js');
vi.mock('../src/integrations/chapa/client.js');

describe('Payments Service & Fee Logic', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('calculateFees', () => {
    it('should calculate platform commission and organizer net with half-up rounding', () => {
      const { platformFee, organizerAmount } = calculateFees('100.00', 5.0);
      expect(platformFee.toString()).toBe('5');
      expect(organizerAmount.toString()).toBe('95');
    });

    it('should maintain exact penny balance on fractional divisions', () => {
      // 19.99 * 0.05 = 0.9995 -> rounds to 1.00; organizer gets 19.99 - 1.00 = 18.99
      const { platformFee, organizerAmount } = calculateFees('19.99', 5.0);
      expect(platformFee.toString()).toBe('1');
      expect(organizerAmount.toString()).toBe('18.99');
      expect(platformFee.add(organizerAmount).toString()).toBe('19.99');
    });

    it('should support custom platform fee percentages', () => {
      const { platformFee, organizerAmount } = calculateFees('200.00', 7.5);
      expect(platformFee.toString()).toBe('15');
      expect(organizerAmount.toString()).toBe('185');
    });
  });

  describe('buildChapaReturnUrl', () => {
    it('should strip trailing slashes from FRONTEND_URL and include the order id', () => {
      expect(buildChapaReturnUrl('order-abc', 'http://localhost:3000/')).toBe(
        'http://localhost:3000/orders/order-abc?checkout=returned'
      );
    });

    it('should fall back to CHAPA_RETURN_URL when FRONTEND_URL is blank', () => {
      expect(buildChapaReturnUrl('order-abc', '')).toBe(chapaConfig.returnUrl);
      expect(buildChapaReturnUrl('order-abc', '   ')).toBe(chapaConfig.returnUrl);
    });
  });

  describe('generateTransactionReference', () => {
    it('should produce prefixed unique alphanumeric references', () => {
      const orderId = '12345678-abcd-ef01-2345-6789abcdef01';
      const ref1 = generateTransactionReference(orderId);
      const ref2 = generateTransactionReference(orderId);

      expect(ref1).toMatch(/^rly_123456_[a-f0-9]{8}$/);
      expect(ref2).toMatch(/^rly_123456_[a-f0-9]{8}$/);
      expect(ref1.length).toBeLessThanOrEqual(20);
      expect(ref1).not.toBe(ref2);
    });
  });

  describe('formatPaymentResponse', () => {
    it('should return null for null input', () => {
      expect(formatPaymentResponse(null)).toBeNull();
    });

    it('should serialize decimal values to strings', () => {
      const mockPayment = {
        id: 'pay-uuid-1',
        orderId: 'order-uuid-1',
        transactionId: 'rally_ref_1',
        amount: new Prisma.Decimal('150.00'),
        status: 'PENDING',
        platformFee: new Prisma.Decimal('7.50'),
        organizerAmount: new Prisma.Decimal('142.50'),
        createdAt: new Date('2026-11-01T12:00:00Z'),
        updatedAt: new Date('2026-11-01T12:00:00Z'),
      };

      const formatted = formatPaymentResponse(mockPayment);
      expect(formatted.amount).toBe('150');
      expect(formatted.platformFee).toBe('7.5');
      expect(formatted.organizerAmount).toBe('142.5');
      expect(formatted.currency).toBe('ETB');
    });
  });

  describe('initiatePayment', () => {
    const mockUser = {
      id: 'user-uuid-1',
      email: 'buyer@example.com',
      name: 'Abebe Bikila',
    };

    const mockOrder = {
      id: 'order-uuid-1',
      userId: 'user-uuid-1',
      status: 'PENDING',
      totalAmount: new Prisma.Decimal('300.00'),
      quantity: 2,
      expiresAt: new Date(Date.now() + 600000), // 10 minutes in future
      ticketType: {
        id: 'tier-1',
        name: 'VIP Admission',
        event: {
          id: 'event-1',
          title: 'Addis Music Fest',
        },
      },
    };

    it('should validate order existence', async () => {
      orderRepository.findById.mockResolvedValue(null);

      await expect(
        initiatePayment({ userId: mockUser.id, orderId: 'non-existent' })
      ).rejects.toThrow(NotFoundError);
    });

    it('should enforce order ownership', async () => {
      orderRepository.findById.mockResolvedValue({
        ...mockOrder,
        userId: 'other-user-uuid',
      });

      await expect(
        initiatePayment({ userId: mockUser.id, orderId: mockOrder.id })
      ).rejects.toThrow(ForbiddenError);
    });

    it('should reject payment for non-pending orders', async () => {
      orderRepository.findById.mockResolvedValue({
        ...mockOrder,
        status: 'PAID',
      });

      await expect(
        initiatePayment({ userId: mockUser.id, orderId: mockOrder.id })
      ).rejects.toThrow(ConflictError);
    });

    it('should reject payment for free orders', async () => {
      orderRepository.findById.mockResolvedValue({
        ...mockOrder,
        totalAmount: new Prisma.Decimal('0.00'),
      });

      await expect(
        initiatePayment({ userId: mockUser.id, orderId: mockOrder.id })
      ).rejects.toThrow('Free orders do not require payment processing');
    });

    it('should reject payment if order checkout hold has expired', async () => {
      orderRepository.findById.mockResolvedValue({
        ...mockOrder,
        expiresAt: new Date(Date.now() - 5000), // expired 5 seconds ago
      });
      paymentRepository.getDatabaseTime.mockResolvedValue(new Date());

      await expect(
        initiatePayment({ userId: mockUser.id, orderId: mockOrder.id })
      ).rejects.toThrow(ConflictError);
    });

    it('should initialize payment and return checkout URL on valid order', async () => {
      orderRepository.findById.mockResolvedValue(mockOrder);
      paymentRepository.getDatabaseTime.mockResolvedValue(new Date());
      paymentRepository.getPlatformFeePercent.mockResolvedValue(5.0);
      paymentRepository.findPendingByOrderId.mockResolvedValue(null);

      const createdPayment = {
        id: 'pay-uuid-created',
        orderId: mockOrder.id,
        transactionId: 'rally_ref_123',
        amount: mockOrder.totalAmount,
        status: 'PENDING',
      };
      paymentRepository.createPayment.mockResolvedValue(createdPayment);

      chapaClient.initializePayment.mockResolvedValue({
        checkoutUrl: 'https://checkout.chapa.co/pay/12345',
        raw: {},
      });

      const response = await initiatePayment({
        userId: mockUser.id,
        email: mockUser.email,
        name: mockUser.name,
        orderId: mockOrder.id,
      });

      expect(response.paymentId).toBe('pay-uuid-created');
      expect(response.checkoutUrl).toBe('https://checkout.chapa.co/pay/12345');
      expect(response.amount).toBe('300');
      expect(response.currency).toBe('ETB');
      expect(response.status).toBe('PENDING');

      expect(chapaClient.initializePayment).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: '300',
          currency: 'ETB',
          email: 'buyer@example.com',
          firstName: 'Abebe',
          lastName: 'Bikila',
          returnUrl: `${env.FRONTEND_URL.replace(/\/+$/, '')}/orders/${mockOrder.id}?checkout=returned`,
        })
      );
    });

    it('should send a per-order return URL matching /orders/:id?checkout=returned', async () => {
      orderRepository.findById.mockResolvedValue(mockOrder);
      paymentRepository.getDatabaseTime.mockResolvedValue(new Date());
      paymentRepository.getPlatformFeePercent.mockResolvedValue(5.0);
      paymentRepository.findPendingByOrderId.mockResolvedValue(null);
      paymentRepository.createPayment.mockResolvedValue({
        id: 'pay-uuid-created',
        orderId: mockOrder.id,
        transactionId: 'rally_ref_123',
        amount: mockOrder.totalAmount,
        status: 'PENDING',
      });
      chapaClient.initializePayment.mockResolvedValue({
        checkoutUrl: 'https://checkout.chapa.co/pay/12345',
        raw: {},
      });

      await initiatePayment({
        userId: mockUser.id,
        email: mockUser.email,
        name: mockUser.name,
        orderId: mockOrder.id,
      });

      expect(chapaClient.initializePayment).toHaveBeenCalledWith(
        expect.objectContaining({
          returnUrl: expect.stringMatching(
            new RegExp(`/orders/${mockOrder.id}\\?checkout=returned$`)
          ),
        })
      );
    });

    it('should refresh transaction reference when existing pending payment is found', async () => {
      orderRepository.findById.mockResolvedValue(mockOrder);
      paymentRepository.getDatabaseTime.mockResolvedValue(new Date());
      paymentRepository.getPlatformFeePercent.mockResolvedValue(5.0);

      const existingPayment = {
        id: 'pay-uuid-existing',
        orderId: mockOrder.id,
        transactionId: 'rally_old_ref',
        amount: mockOrder.totalAmount,
        status: 'PENDING',
      };
      paymentRepository.findPendingByOrderId.mockResolvedValue(existingPayment);
      paymentRepository.updatePayment.mockResolvedValue({
        ...existingPayment,
        transactionId: 'rally_new_ref',
      });

      chapaClient.initializePayment.mockResolvedValue({
        checkoutUrl: 'https://checkout.chapa.co/pay/fresh_checkout',
        raw: {},
      });

      const response = await initiatePayment({
        userId: mockUser.id,
        email: mockUser.email,
        name: mockUser.name,
        orderId: mockOrder.id,
      });

      expect(response.paymentId).toBe('pay-uuid-existing');
      expect(response.checkoutUrl).toBe('https://checkout.chapa.co/pay/fresh_checkout');
      expect(paymentRepository.updatePayment).toHaveBeenCalledWith(
        'pay-uuid-existing',
        expect.objectContaining({
          transactionId: expect.stringMatching(/^rly_/),
        })
      );
    });
  });

  describe('getPaymentById', () => {
    const mockPayment = {
      id: 'pay-uuid-1',
      orderId: 'order-uuid-1',
      amount: new Prisma.Decimal('100.00'),
      status: 'SUCCESS',
      order: {
        id: 'order-uuid-1',
        userId: 'user-buyer-1',
        status: 'PAID',
      },
    };

    it('should throw NotFoundError if payment record is absent', async () => {
      paymentRepository.findById.mockResolvedValue(null);

      await expect(
        getPaymentById({ userId: 'user-buyer-1', userRole: 'USER', paymentId: 'not-found' })
      ).rejects.toThrow(NotFoundError);
    });

    it('should reject non-owner and non-admin access', async () => {
      paymentRepository.findById.mockResolvedValue(mockPayment);

      await expect(
        getPaymentById({ userId: 'other-user', userRole: 'USER', paymentId: mockPayment.id })
      ).rejects.toThrow(ForbiddenError);
    });

    it('should allow payment owner to view status', async () => {
      paymentRepository.findById.mockResolvedValue(mockPayment);

      const result = await getPaymentById({
        userId: 'user-buyer-1',
        userRole: 'USER',
        paymentId: mockPayment.id,
      });

      expect(result.id).toBe(mockPayment.id);
      expect(result.amount).toBe('100');
    });

    it('should allow administrator to view any payment status', async () => {
      paymentRepository.findById.mockResolvedValue(mockPayment);

      const result = await getPaymentById({
        userId: 'admin-user',
        userRole: 'ADMIN',
        paymentId: mockPayment.id,
      });

      expect(result.id).toBe(mockPayment.id);
    });
  });
});
