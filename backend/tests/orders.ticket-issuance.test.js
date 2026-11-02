import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Prisma } from '@prisma/client';
import { createOrder, onOrderPaid } from '../src/modules/orders/service.js';
import * as orderRepository from '../src/modules/orders/repository.js';
import * as eventRepository from '../src/modules/events/repository.js';
import * as inventory from '../src/modules/orders/inventory.js';
import * as ticketService from '../src/modules/tickets/service.js';
import * as auditService from '../src/modules/audit/service.js';

vi.mock('../src/modules/orders/repository.js');
vi.mock('../src/modules/events/repository.js');
vi.mock('../src/modules/orders/inventory.js');
vi.mock('../src/modules/tickets/service.js');
vi.mock('../src/modules/audit/service.js');
vi.mock('../src/database/client.js', () => ({
  prisma: {},
  withTransaction: vi.fn(async (cb) => {
    const mockTx = {};
    return cb(mockTx);
  }),
}));

describe('Orders & Ticket Issuance Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('onOrderPaid', () => {
    it('should delegate ticket issuance to ticketService.issueTickets', async () => {
      const mockOrder = { id: 'order-1', userId: 'user-1' };
      const mockTickets = [{ id: 'tk-1', ticketCode: 'RAL-ABC' }];
      ticketService.issueTickets.mockResolvedValueOnce(mockTickets);

      const result = await onOrderPaid({}, mockOrder);

      expect(ticketService.issueTickets).toHaveBeenCalledWith({}, mockOrder);
      expect(result).toBe(mockTickets);
    });
  });

  describe('createOrder with Free Tickets', () => {
    it('should create order as PAID, issue tickets, and dispatch a single consolidated email post-commit', async () => {
      const userId = 'user-uuid-1';
      const ticketTypeId = 'tier-free-1';
      const quantity = 2;
      const userEmail = 'attendee@example.com';
      const userName = 'Abebe Bikila';

      orderRepository.findUnexpiredPendingOrder.mockResolvedValueOnce(null);
      orderRepository.lockTicketType.mockResolvedValueOnce({
        id: ticketTypeId,
        eventId: 'event-uuid-1',
        price: '0.00',
        quantity: 100,
        soldQuantity: 10,
        purchaseLimit: 5,
      });

      eventRepository.findById.mockResolvedValueOnce({
        id: 'event-uuid-1',
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
        endAt: new Date(Date.now() + 86400000).toISOString(),
      });

      orderRepository.getUserPurchasedAndHeldQuantity.mockResolvedValueOnce(0);
      inventory.reserve.mockResolvedValueOnce(undefined);

      const createdOrder = {
        id: 'order-free-1',
        userId,
        ticketTypeId,
        quantity,
        totalAmount: new Prisma.Decimal('0.00'),
        status: 'PAID',
        expiresAt: null,
      };

      orderRepository.create.mockResolvedValueOnce(createdOrder);

      const mockIssuedTickets = [
        { id: 'tk-1', ticketCode: 'RAL-1' },
        { id: 'tk-2', ticketCode: 'RAL-2' },
      ];
      ticketService.issueTickets.mockResolvedValueOnce(mockIssuedTickets);
      ticketService.dispatchOrderTicketEmail.mockResolvedValueOnce({ success: true });
      auditService.log.mockResolvedValueOnce({});

      const orderResponse = await createOrder({
        userId,
        ticketTypeId,
        quantity,
        userEmail,
        userName,
        auditContext: { ip: '127.0.0.1' },
      });

      expect(orderResponse.status).toBe('PAID');
      expect(orderResponse.totalAmount).toBe('0.00');
      expect(ticketService.issueTickets).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          id: 'order-free-1',
          eventId: 'event-uuid-1',
        })
      );

      expect(ticketService.dispatchOrderTicketEmail).toHaveBeenCalledTimes(1);
      expect(ticketService.dispatchOrderTicketEmail).toHaveBeenCalledWith({
        orderId: 'order-free-1',
        userEmail: 'attendee@example.com',
        userName: 'Abebe Bikila',
        tickets: mockIssuedTickets,
      });
    });
  });
});
