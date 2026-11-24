import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';
import * as ticketService from '../src/modules/tickets/service.js';
import * as ticketRepository from '../src/modules/tickets/repository.js';
import * as eventRepository from '../src/modules/events/repository.js';
import * as orderRepository from '../src/modules/orders/repository.js';
import * as auditService from '../src/modules/audit/service.js';
import {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  ValidationError,
} from '../src/utils/errors.js';
import { EVENT_STATUS, MODERATION_STATUS } from '../src/modules/events/constants.js';

describe('Ticket Types Service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('formatTicketTypeResponse maxPurchasable', () => {
    const makeTier = (overrides = {}) => ({
      id: 'tt-cap',
      eventId: 'e-1',
      name: 'General',
      description: null,
      price: new Prisma.Decimal(50),
      quantity: 100,
      soldQuantity: 50,
      purchaseLimit: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    });

    it('caps at 10 when stock is high and there is no purchase limit', () => {
      expect(ticketService.formatTicketTypeResponse(makeTier()).maxPurchasable).toBe(10);
    });

    it('limits to available stock when stock is low', () => {
      const tier = makeTier({ quantity: 3, soldQuantity: 0 });
      expect(ticketService.formatTicketTypeResponse(tier).maxPurchasable).toBe(3);
    });

    it('uses the tier purchase limit for a guest with no purchase history', () => {
      const tier = makeTier({ quantity: 20, soldQuantity: 0, purchaseLimit: 4 });
      expect(ticketService.formatTicketTypeResponse(tier).maxPurchasable).toBe(4);
    });

    it('subtracts paid/held quantity for an authenticated caller', () => {
      const tier = makeTier({ purchaseLimit: 4 });
      expect(
        ticketService.formatTicketTypeResponse(tier, { userPurchasedAndHeld: 3 }).maxPurchasable
      ).toBe(1);
    });

    it('returns 0 when an authenticated caller exhausted their purchase limit', () => {
      const tier = makeTier({ purchaseLimit: 4 });
      expect(
        ticketService.formatTicketTypeResponse(tier, { userPurchasedAndHeld: 4 }).maxPurchasable
      ).toBe(0);
    });

    it('lets the per-order cap win when the purchase limit is larger', () => {
      const tier = makeTier({ purchaseLimit: 20 });
      expect(ticketService.formatTicketTypeResponse(tier).maxPurchasable).toBe(10);
    });

    it('returns 0 for a sold out tier', () => {
      const tier = makeTier({ quantity: 10, soldQuantity: 10, purchaseLimit: 4 });
      expect(ticketService.formatTicketTypeResponse(tier).maxPurchasable).toBe(0);
    });

    it('honours an explicit maxPurchasable override when provided', () => {
      expect(
        ticketService.formatTicketTypeResponse(makeTier(), { maxPurchasable: 2 }).maxPurchasable
      ).toBe(2);
    });
  });

  describe('createTicketType', () => {
    const callerOrganizer = { id: 'u-org-1', role: 'ORGANIZER' };
    const mockEvent = {
      id: 'e-1',
      organizerId: 'u-org-1',
      status: EVENT_STATUS.DRAFT,
      moderationStatus: MODERATION_STATUS.APPROVED,
    };
    const inputData = {
      name: 'Early Bird',
      description: 'First 100 tickets',
      price: 100,
      quantity: 100,
      purchaseLimit: 5,
    };

    it('should create a ticket type, log audit, and return formatted response', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(ticketRepository, 'create').mockResolvedValueOnce({
        id: 'tt-1',
        eventId: 'e-1',
        ...inputData,
        price: new Prisma.Decimal(100),
        soldQuantity: 0,
        createdAt: new Date('2026-11-01T10:00:00Z'),
        updatedAt: new Date('2026-11-01T10:00:00Z'),
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const result = await ticketService.createTicketType({
        eventId: 'e-1',
        callerUser: callerOrganizer,
        data: inputData,
        auditContext: { ip: '127.0.0.1' },
      });

      expect(ticketRepository.create).toHaveBeenCalledWith({
        eventId: 'e-1',
        name: 'Early Bird',
        description: 'First 100 tickets',
        price: 100,
        quantity: 100,
        purchaseLimit: 5,
      });
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'TICKET_TYPE_CREATED',
          entityId: 'tt-1',
        })
      );
      expect(result).toMatchObject({
        id: 'tt-1',
        eventId: 'e-1',
        name: 'Early Bird',
        price: '100.00',
        quantity: 100,
        soldQuantity: 0,
        available: 100,
      });
    });

    it('should throw NotFoundError if target event does not exist', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(null);

      await expect(
        ticketService.createTicketType({
          eventId: 'e-unknown',
          callerUser: callerOrganizer,
          data: inputData,
        })
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw ForbiddenError if caller does not own the event', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        ...mockEvent,
        organizerId: 'u-different-org',
      });

      await expect(
        ticketService.createTicketType({
          eventId: 'e-1',
          callerUser: callerOrganizer,
          data: inputData,
        })
      ).rejects.toThrow(ForbiddenError);
    });

    it('should throw ConflictError if event is CANCELLED or COMPLETED', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        ...mockEvent,
        status: EVENT_STATUS.CANCELLED,
      });

      await expect(
        ticketService.createTicketType({
          eventId: 'e-1',
          callerUser: callerOrganizer,
          data: inputData,
        })
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('listTicketTypes', () => {
    it('should list ticket types for published event to public callers', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-pub',
        organizerId: 'u-org-1',
        status: EVENT_STATUS.PUBLISHED,
        moderationStatus: MODERATION_STATUS.APPROVED,
      });

      vi.spyOn(ticketRepository, 'findManyByEventId').mockResolvedValueOnce([
        {
          id: 'tt-1',
          eventId: 'e-pub',
          name: 'General',
          price: new Prisma.Decimal(50),
          quantity: 200,
          soldQuantity: 50,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const result = await ticketService.listTicketTypes({ eventId: 'e-pub' });

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        name: 'General',
        price: '50.00',
        available: 150,
        maxPurchasable: 10,
      });
    });

    it('should batch-count caller holdings once and apply per-tier purchase limits', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-pub',
        organizerId: 'u-org-1',
        status: EVENT_STATUS.PUBLISHED,
        moderationStatus: MODERATION_STATUS.APPROVED,
      });

      vi.spyOn(ticketRepository, 'findManyByEventId').mockResolvedValueOnce([
        {
          id: 'tt-1',
          eventId: 'e-pub',
          name: 'Limited',
          price: new Prisma.Decimal(50),
          quantity: 50,
          soldQuantity: 0,
          purchaseLimit: 4,
        },
        {
          id: 'tt-2',
          eventId: 'e-pub',
          name: 'Exhausted',
          price: new Prisma.Decimal(50),
          quantity: 50,
          soldQuantity: 0,
          purchaseLimit: 4,
        },
        {
          id: 'tt-3',
          eventId: 'e-pub',
          name: 'Low stock',
          price: new Prisma.Decimal(50),
          quantity: 5,
          soldQuantity: 2,
          purchaseLimit: null,
        },
      ]);

      const batchSpy = vi
        .spyOn(orderRepository, 'getUserPurchasedAndHeldQuantitiesByEvent')
        .mockResolvedValueOnce(
          new Map([
            ['tt-1', 3],
            ['tt-2', 4],
          ])
        );

      const result = await ticketService.listTicketTypes({
        eventId: 'e-pub',
        callerUser: { id: 'u-buyer', role: 'USER' },
      });

      expect(batchSpy).toHaveBeenCalledTimes(1);
      expect(batchSpy).toHaveBeenCalledWith('u-buyer', ['tt-1', 'tt-2', 'tt-3']);
      expect(result.map((tier) => tier.maxPurchasable)).toEqual([1, 0, 3]);
    });

    it('should hide draft event ticket types from unauthenticated public callers', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-draft',
        organizerId: 'u-org-1',
        status: EVENT_STATUS.DRAFT,
        moderationStatus: MODERATION_STATUS.APPROVED,
      });

      await expect(
        ticketService.listTicketTypes({ eventId: 'e-draft' })
      ).rejects.toThrow(NotFoundError);
    });

    it('should allow event owner to list ticket types for draft event', async () => {
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce({
        id: 'e-draft',
        organizerId: 'u-org-1',
        status: EVENT_STATUS.DRAFT,
        moderationStatus: MODERATION_STATUS.APPROVED,
      });

      vi.spyOn(ticketRepository, 'findManyByEventId').mockResolvedValueOnce([]);

      const result = await ticketService.listTicketTypes({
        eventId: 'e-draft',
        callerUser: { id: 'u-org-1', role: 'ORGANIZER' },
      });

      expect(result).toEqual([]);
    });
  });

  describe('updateTicketType', () => {
    const callerOrganizer = { id: 'u-org-1', role: 'ORGANIZER' };
    const mockExisting = {
      id: 'tt-1',
      eventId: 'e-1',
      name: 'Tier A',
      price: new Prisma.Decimal(100),
      quantity: 100,
      soldQuantity: 30,
      purchaseLimit: 4,
      event: {
        id: 'e-1',
        organizerId: 'u-org-1',
        status: EVENT_STATUS.PUBLISHED,
      },
    };

    it('should update non-quantity fields directly and record audit', async () => {
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce(mockExisting);
      vi.spyOn(ticketRepository, 'update').mockResolvedValueOnce({
        ...mockExisting,
        name: 'Tier A Plus',
        price: new Prisma.Decimal(120),
        updatedAt: new Date(),
      });
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const result = await ticketService.updateTicketType({
        id: 'tt-1',
        callerUser: callerOrganizer,
        data: { name: 'Tier A Plus', price: 120 },
      });

      expect(ticketRepository.update).toHaveBeenCalledWith('tt-1', {
        name: 'Tier A Plus',
        price: 120,
      });
      expect(result.name).toBe('Tier A Plus');
      expect(result.price).toBe('120.00');
    });

    it('should reject quantity reduction below sold_quantity', async () => {
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce(mockExisting);
      vi.spyOn(ticketRepository, 'findByIdWithLock').mockResolvedValueOnce(mockExisting);

      await expect(
        ticketService.updateTicketType({
          id: 'tt-1',
          callerUser: callerOrganizer,
          data: { quantity: 20 }, // sold is 30
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ForbiddenError if caller does not own the event', async () => {
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce({
        ...mockExisting,
        event: { ...mockExisting.event, organizerId: 'other-org' },
      });

      await expect(
        ticketService.updateTicketType({
          id: 'tt-1',
          callerUser: callerOrganizer,
          data: { name: 'New Name' },
        })
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe('deleteTicketType', () => {
    const callerOrganizer = { id: 'u-org-1', role: 'ORGANIZER' };
    const mockExisting = {
      id: 'tt-1',
      eventId: 'e-1',
      name: 'Unsold Tier',
      soldQuantity: 0,
      event: {
        id: 'e-1',
        organizerId: 'u-org-1',
        status: EVENT_STATUS.DRAFT,
      },
    };

    it('should delete unsold ticket type and record audit', async () => {
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce(mockExisting);
      vi.spyOn(ticketRepository, 'deleteById').mockResolvedValueOnce(mockExisting);
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      await ticketService.deleteTicketType({
        id: 'tt-1',
        callerUser: callerOrganizer,
      });

      expect(ticketRepository.deleteById).toHaveBeenCalledWith('tt-1');
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'TICKET_TYPE_DELETED',
          entityId: 'tt-1',
        })
      );
    });

    it('should reject deletion if tickets have been sold', async () => {
      vi.spyOn(ticketRepository, 'findById').mockResolvedValueOnce({
        ...mockExisting,
        soldQuantity: 5,
      });

      await expect(
        ticketService.deleteTicketType({
          id: 'tt-1',
          callerUser: callerOrganizer,
        })
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('issueTickets', () => {
    const mockTx = {
      ticketType: {
        findUnique: vi.fn(),
      },
    };

    it('should issue tickets matching requested quantity', async () => {
      const order = {
        id: 'o-1',
        eventId: 'e-1',
        quantity: 2,
        status: 'PAID',
      };

      vi.spyOn(ticketRepository, 'findTicketsByOrderId')
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          { id: 'tk-1', orderId: 'o-1', eventId: 'e-1', ticketCode: 'RLY-ABCDEF12' },
          { id: 'tk-2', orderId: 'o-1', eventId: 'e-1', ticketCode: 'RLY-ABCDEF34' },
        ]);
      vi.spyOn(ticketRepository, 'getDatabaseTime').mockResolvedValueOnce(new Date());
      vi.spyOn(ticketRepository, 'createManyTickets').mockResolvedValueOnce({ count: 2 });

      const issued = await ticketService.issueTickets(mockTx, order);

      expect(ticketRepository.createManyTickets).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            orderId: 'o-1',
            eventId: 'e-1',
            status: 'VALID',
          }),
        ]),
        mockTx
      );
      expect(issued).toHaveLength(2);
    });

    it('should be idempotent and return existing tickets if already issued', async () => {
      const existing = [{ id: 'tk-1', orderId: 'o-1' }];
      vi.spyOn(ticketRepository, 'findTicketsByOrderId').mockResolvedValueOnce(existing);
      const createManySpy = vi.spyOn(ticketRepository, 'createManyTickets');

      const result = await ticketService.issueTickets(mockTx, { id: 'o-1' });

      expect(result).toBe(existing);
      expect(createManySpy).not.toHaveBeenCalled();
    });
  });

  describe('listUserTickets', () => {
    it('should return paginated tickets for attendee', async () => {
      const mockTickets = [
        {
          id: 'tk-1',
          ticketCode: 'RLY-11112222',
          status: 'VALID',
          createdAt: new Date(),
          event: { id: 'e-1', title: 'Concert' },
          order: { id: 'o-1', ticketType: { name: 'VIP', price: new Prisma.Decimal(100) } },
        },
      ];

      vi.spyOn(ticketRepository, 'listUserTickets').mockResolvedValueOnce({
        total: 1,
        tickets: mockTickets,
      });

      const result = await ticketService.listUserTickets({
        userId: 'u-1',
        query: { page: 1, limit: 10 },
      });

      expect(result.tickets).toHaveLength(1);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(10);
      expect(result.meta.totalPages).toBe(1);
      expect(result.meta.hasNext).toBe(false);
      expect(result.meta.hasPrev).toBe(false);
    });
  });

  describe('getTicketById', () => {
    it('should return ticket details if requester is owner', async () => {
      const mockTicket = {
        id: 'tk-1',
        order: { userId: 'u-1' },
        event: { organizerId: 'org-1' },
      };

      vi.spyOn(ticketRepository, 'findTicketById').mockResolvedValueOnce(mockTicket);

      const result = await ticketService.getTicketById({
        userId: 'u-1',
        userRole: 'USER',
        ticketId: 'tk-1',
      });

      expect(result.id).toBe('tk-1');
    });

    it('should return 404 if requester is unauthorized attendee', async () => {
      const mockTicket = {
        id: 'tk-1',
        order: { userId: 'u-other' },
        event: { organizerId: 'org-1' },
      };

      vi.spyOn(ticketRepository, 'findTicketById').mockResolvedValueOnce(mockTicket);

      await expect(
        ticketService.getTicketById({
          userId: 'u-1',
          userRole: 'USER',
          ticketId: 'tk-1',
        })
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('getTicketQr', () => {
    it('should return data URL and QR token for ticket owner', async () => {
      const mockTicket = {
        id: 'tk-1',
        qrToken: 'test.qr.token',
        ticketCode: 'RLY-TEST1234',
        status: 'VALID',
        order: { userId: 'u-1' },
        event: { organizerId: 'org-1' },
      };

      vi.spyOn(ticketRepository, 'findTicketById').mockResolvedValueOnce(mockTicket);

      const result = await ticketService.getTicketQr({
        userId: 'u-1',
        userRole: 'USER',
        ticketId: 'tk-1',
      });

      expect(result.format).toBe('json');
      expect(result.qrDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(result.qrToken).toBe('test.qr.token');
    });

    it('should return raw PNG buffer when format=png requested', async () => {
      const mockTicket = {
        id: 'tk-1',
        qrToken: 'test.qr.token',
        ticketCode: 'RLY-TEST1234',
        status: 'VALID',
        order: { userId: 'u-1' },
        event: { organizerId: 'org-1' },
      };

      vi.spyOn(ticketRepository, 'findTicketById').mockResolvedValueOnce(mockTicket);

      const result = await ticketService.getTicketQr({
        userId: 'u-1',
        userRole: 'USER',
        ticketId: 'tk-1',
        format: 'png',
      });

      expect(result.format).toBe('png');
      expect(Buffer.isBuffer(result.buffer)).toBe(true);
      expect(result.contentType).toBe('image/png');
    });

    it('should reject QR view for cancelled ticket', async () => {
      const mockTicket = {
        id: 'tk-1',
        status: 'CANCELLED',
        order: { userId: 'u-1' },
      };

      vi.spyOn(ticketRepository, 'findTicketById').mockResolvedValueOnce(mockTicket);

      await expect(
        ticketService.getTicketQr({
          userId: 'u-1',
          userRole: 'USER',
          ticketId: 'tk-1',
        })
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('checkInTicket', () => {
    const organizer = { id: 'org-1', role: 'ORGANIZER' };
    const eventId = 'e-1';

    it('should reject invalid QR tokens with 400 INVALID_QR', async () => {
      await expect(
        ticketService.checkInTicket({
          scannerUser: organizer,
          qrToken: 'invalid.token',
          eventId,
        })
      ).rejects.toThrow(/Invalid or tampered ticket QR code/);
    });

    it('should reject ticket presented at wrong event with 400 WRONG_EVENT', async () => {
      const wrongEventToken = (await import('../src/modules/tickets/qr.js')).signQrToken({
        ticketId: 'tk-1',
        eventId: 'different-event-uuid',
      });

      await expect(
        ticketService.checkInTicket({
          scannerUser: organizer,
          qrToken: wrongEventToken,
          eventId,
        })
      ).rejects.toThrow(/Ticket belongs to a different event/);
    });

    it('should check in a valid ticket and record audit log', async () => {
      const validToken = (await import('../src/modules/tickets/qr.js')).signQrToken({
        ticketId: 'tk-1',
        eventId,
      });

      const mockEvent = { id: eventId, organizerId: 'org-1', title: 'Music Festival' };
      const mockTicket = {
        id: 'tk-1',
        eventId,
        ticketCode: 'RLY-12345678',
        status: 'VALID',
        order: {
          userId: 'u-attendee',
          user: { name: 'Jane Attendee' },
          ticketType: { name: 'VIP Pass' },
        },
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(ticketRepository, 'findTicketByQrToken').mockResolvedValueOnce(mockTicket);
      vi.spyOn(ticketRepository, 'getDatabaseTime').mockResolvedValueOnce(new Date('2026-11-02T16:00:00Z'));
      vi.spyOn(ticketRepository, 'atomicCheckIn').mockResolvedValueOnce(1);
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const result = await ticketService.checkInTicket({
        scannerUser: organizer,
        qrToken: validToken,
        eventId,
        auditContext: { ip: '127.0.0.1' },
      });

      expect(result.status).toBe('USED');
      expect(result.attendeeName).toBe('Jane Attendee');
      expect(result.ticketTypeName).toBe('VIP Pass');
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'TICKET_CHECKED_IN',
          entityId: 'tk-1',
        }),
        expect.anything()
      );
    });

    it('should reject already used ticket with 409 ALREADY_USED', async () => {
      const validToken = (await import('../src/modules/tickets/qr.js')).signQrToken({
        ticketId: 'tk-1',
        eventId,
      });

      const mockEvent = { id: eventId, organizerId: 'org-1', title: 'Music Festival' };
      const mockTicket = {
        id: 'tk-1',
        eventId,
        status: 'USED',
        checkedInAt: new Date('2026-11-02T15:00:00Z'),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(ticketRepository, 'findTicketByQrToken').mockResolvedValueOnce(mockTicket);

      await expect(
        ticketService.checkInTicket({
          scannerUser: organizer,
          qrToken: validToken,
          eventId,
        })
      ).rejects.toThrow(ConflictError);
    });

    it('should reject check-in by non-owner organizer with 403', async () => {
      const validToken = (await import('../src/modules/tickets/qr.js')).signQrToken({
        ticketId: 'tk-1',
        eventId,
      });

      const mockEvent = { id: eventId, organizerId: 'other-org', title: 'Music Festival' };
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);

      await expect(
        ticketService.checkInTicket({
          scannerUser: { id: 'org-intruder', role: 'ORGANIZER' },
          qrToken: validToken,
          eventId,
        })
      ).rejects.toThrow(ForbiddenError);
    });

    it('should check in a valid ticket using ticketCode fallback', async () => {
      const mockEvent = { id: eventId, organizerId: 'org-1', title: 'Music Festival' };
      const mockTicket = {
        id: 'tk-code-1',
        eventId,
        ticketCode: 'RLY-A3X9K7M2',
        status: 'VALID',
        order: {
          userId: 'u-attendee-2',
          user: { name: 'John Doe' },
          ticketType: { name: 'General Admission' },
        },
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(ticketRepository, 'findTicketByCode').mockResolvedValueOnce(mockTicket);
      vi.spyOn(ticketRepository, 'getDatabaseTime').mockResolvedValueOnce(new Date('2026-11-02T16:00:00Z'));
      vi.spyOn(ticketRepository, 'atomicCheckIn').mockResolvedValueOnce(1);
      vi.spyOn(auditService, 'log').mockResolvedValueOnce({});

      const result = await ticketService.checkInTicket({
        scannerUser: organizer,
        ticketCode: 'rly-a3x9k7m2', // case-insensitive test
        eventId,
        auditContext: { ip: '127.0.0.1' },
      });

      expect(result.status).toBe('USED');
      expect(result.ticketCode).toBe('RLY-A3X9K7M2');
      expect(result.attendeeName).toBe('John Doe');
      expect(result.ticketTypeName).toBe('General Admission');
      expect(ticketRepository.findTicketByCode).toHaveBeenCalledWith('RLY-A3X9K7M2', expect.anything());
    });

    it('should reject ticketCode when ticket is not found with 404', async () => {
      const mockEvent = { id: eventId, organizerId: 'org-1', title: 'Music Festival' };
      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(ticketRepository, 'findTicketByCode').mockResolvedValueOnce(null);

      await expect(
        ticketService.checkInTicket({
          scannerUser: organizer,
          ticketCode: 'RLY-NOTFOUND',
          eventId,
        })
      ).rejects.toThrow(NotFoundError);
    });

    it('should reject ticketCode when ticket belongs to different event with 400', async () => {
      const mockEvent = { id: eventId, organizerId: 'org-1', title: 'Music Festival' };
      const mockTicket = {
        id: 'tk-code-wrong',
        eventId: 'different-event-uuid',
        ticketCode: 'RLY-WRONG',
        status: 'VALID',
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(ticketRepository, 'findTicketByCode').mockResolvedValueOnce(mockTicket);

      await expect(
        ticketService.checkInTicket({
          scannerUser: organizer,
          ticketCode: 'RLY-WRONG',
          eventId,
        })
      ).rejects.toThrow(/Ticket belongs to a different event/);
    });

    it('should reject ticketCode when ticket is already used with 409', async () => {
      const mockEvent = { id: eventId, organizerId: 'org-1', title: 'Music Festival' };
      const mockTicket = {
        id: 'tk-code-used',
        eventId,
        ticketCode: 'RLY-ALREADY-USED',
        status: 'USED',
        checkedInAt: new Date('2026-11-02T14:00:00Z'),
      };

      vi.spyOn(eventRepository, 'findById').mockResolvedValueOnce(mockEvent);
      vi.spyOn(ticketRepository, 'findTicketByCode').mockResolvedValueOnce(mockTicket);

      await expect(
        ticketService.checkInTicket({
          scannerUser: organizer,
          ticketCode: 'RLY-ALREADY-USED',
          eventId,
        })
      ).rejects.toThrow(ConflictError);
    });
  });
});
