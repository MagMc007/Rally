import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { supabase } from '../src/config/supabase.js';
import { usersRepository } from '../src/modules/users/repository.js';
import * as eventRepository from '../src/modules/events/repository.js';
import * as ticketRepository from '../src/modules/tickets/repository.js';
import * as ticketService from '../src/modules/tickets/service.js';
import { signQrToken } from '../src/modules/tickets/qr.js';
import { TICKET_STATUS, TICKET_ERROR_CODES } from '../src/modules/tickets/constants.js';

describe('Tickets API Endpoints Integration Tests', () => {
  const attendeeId = '11111111-1111-1111-1111-111111111111';
  const otherUserId = '22222222-2222-2222-2222-222222222222';
  const organizerId = '33333333-3333-3333-3333-333333333333';
  const eventId = '44444444-4444-4444-4444-444444444444';
  const ticketId = '55555555-5555-5555-5555-555555555555';

  const attendeeUser = {
    id: attendeeId,
    name: 'Attendee User',
    username: 'attendee',
    role: 'USER',
    email: 'attendee@rally.events',
  };

  const organizerUser = {
    id: organizerId,
    name: 'Event Organizer',
    username: 'organizer',
    role: 'ORGANIZER',
    email: 'organizer@rally.events',
  };

  const otherUser = {
    id: otherUserId,
    name: 'Other User',
    username: 'other',
    role: 'USER',
    email: 'other@rally.events',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function mockAuthAs(user) {
    vi.spyOn(supabase.auth, 'getUser').mockResolvedValue({
      data: {
        user: {
          id: user.id,
          email: user.email,
          user_metadata: { name: user.name },
        },
      },
      error: null,
    });

    vi.spyOn(usersRepository, 'findById').mockResolvedValue(user);
  }

  describe('GET /api/tickets', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/tickets');
      expect(res.status).toBe(401);
    });

    it('should return 200 with paginated tickets list for authenticated user', async () => {
      mockAuthAs(attendeeUser);

      const mockTickets = [
        {
          id: ticketId,
          ticketCode: 'RLY-A3X9K7M2',
          status: TICKET_STATUS.VALID,
          eventId,
          event: { title: 'Rally Launch Summit' },
        },
      ];

      vi.spyOn(ticketService, 'listUserTickets').mockResolvedValueOnce({
        tickets: mockTickets,
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });

      const res = await request(app)
        .get('/api/tickets?status=VALID&page=1&limit=20')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].ticketCode).toBe('RLY-A3X9K7M2');
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe('GET /api/tickets/:id', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app).get(`/api/tickets/${ticketId}`);
      expect(res.status).toBe(401);
    });

    it('should return 404 when ticket is not found or non-owner accesses ticket', async () => {
      mockAuthAs(otherUser);

      const { NotFoundError } = await import('../src/utils/errors.js');
      vi.spyOn(ticketService, 'getTicketById').mockRejectedValueOnce(
        new NotFoundError('Ticket not found')
      );

      const res = await request(app)
        .get(`/api/tickets/${ticketId}`)
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Ticket not found');
    });

    it('should return 200 when ticket is owned by the caller', async () => {
      mockAuthAs(attendeeUser);

      const mockTicket = {
        id: ticketId,
        ticketCode: 'RLY-A3X9K7M2',
        status: TICKET_STATUS.VALID,
        orderId: 'order-1',
        eventId,
      };

      vi.spyOn(ticketService, 'getTicketById').mockResolvedValueOnce(mockTicket);

      const res = await request(app)
        .get(`/api/tickets/${ticketId}`)
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(ticketId);
    });
  });

  describe('GET /api/tickets/:id/qr', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app).get(`/api/tickets/${ticketId}/qr`);
      expect(res.status).toBe(401);
    });

    it('should return 409 Conflict when ticket is cancelled', async () => {
      mockAuthAs(attendeeUser);

      const { ConflictError } = await import('../src/utils/errors.js');
      vi.spyOn(ticketService, 'getTicketQr').mockRejectedValueOnce(
        new ConflictError('Cannot view QR code for cancelled ticket', TICKET_ERROR_CODES.TICKET_CANCELLED)
      );

      const res = await request(app)
        .get(`/api/tickets/${ticketId}/qr`)
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe(TICKET_ERROR_CODES.TICKET_CANCELLED);
    });

    it('should return 409 Conflict when ticket is already used and allowUsed is omitted', async () => {
      mockAuthAs(attendeeUser);

      const { ConflictError } = await import('../src/utils/errors.js');
      vi.spyOn(ticketService, 'getTicketQr').mockRejectedValueOnce(
        new ConflictError('Ticket has already been used', TICKET_ERROR_CODES.ALREADY_USED)
      );

      const res = await request(app)
        .get(`/api/tickets/${ticketId}/qr`)
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe(TICKET_ERROR_CODES.ALREADY_USED);
    });

    it('should return 200 with JSON data-URL envelope by default', async () => {
      mockAuthAs(attendeeUser);

      vi.spyOn(ticketService, 'getTicketQr').mockResolvedValueOnce({
        ticketId,
        ticketCode: 'RLY-A3X9K7M2',
        status: TICKET_STATUS.VALID,
        qrDataUrl: 'data:image/png;base64,iVBORw0KGgo...',
        qrToken: 'signed-token',
        format: 'json',
      });

      const res = await request(app)
        .get(`/api/tickets/${ticketId}/qr`)
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.qrDataUrl).toContain('data:image/png;base64');
    });

    it('should return 200 with binary image/png content when format=png', async () => {
      mockAuthAs(attendeeUser);

      const mockBuffer = Buffer.from('png-binary-data');

      vi.spyOn(ticketService, 'getTicketQr').mockResolvedValueOnce({
        ticketId,
        ticketCode: 'RLY-A3X9K7M2',
        status: TICKET_STATUS.VALID,
        buffer: mockBuffer,
        format: 'png',
      });

      const res = await request(app)
        .get(`/api/tickets/${ticketId}/qr?format=png`)
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('image/png');
      expect(res.body).toEqual(mockBuffer);
    });
  });

  describe('POST /api/tickets/check-in', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app)
        .post('/api/tickets/check-in')
        .send({ qrToken: 'token', eventId });

      expect(res.status).toBe(401);
    });

    it('should return 403 when caller is not an organizer', async () => {
      mockAuthAs(attendeeUser); // USER role

      const res = await request(app)
        .post('/api/tickets/check-in')
        .set('Authorization', 'Bearer valid-token')
        .send({ qrToken: 'token', eventId });

      expect(res.status).toBe(403);
    });

    it('should return 400 when validation fails on missing fields', async () => {
      mockAuthAs(organizerUser);

      const res = await request(app)
        .post('/api/tickets/check-in')
        .set('Authorization', 'Bearer valid-token')
        .send({});

      expect(res.status).toBe(400);
    });

    it('should return 400 when QR signature is tampered or invalid', async () => {
      mockAuthAs(organizerUser);

      const { AppError } = await import('../src/utils/errors.js');
      vi.spyOn(ticketService, 'checkInTicket').mockRejectedValueOnce(
        new AppError(400, TICKET_ERROR_CODES.INVALID_QR, 'Ticket QR signature verification failed')
      );

      const res = await request(app)
        .post('/api/tickets/check-in')
        .set('Authorization', 'Bearer valid-token')
        .send({ qrToken: 'tampered.token.string', eventId });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(TICKET_ERROR_CODES.INVALID_QR);
    });

    it('should return 400 when ticket was issued for a different event', async () => {
      mockAuthAs(organizerUser);

      const { AppError } = await import('../src/utils/errors.js');
      vi.spyOn(ticketService, 'checkInTicket').mockRejectedValueOnce(
        new AppError(400, TICKET_ERROR_CODES.WRONG_EVENT, 'Ticket was issued for a different event')
      );

      const res = await request(app)
        .post('/api/tickets/check-in')
        .set('Authorization', 'Bearer valid-token')
        .send({ qrToken: 'valid-token-wrong-event', eventId });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(TICKET_ERROR_CODES.WRONG_EVENT);
    });

    it('should return 403 when organizer does not own event', async () => {
      mockAuthAs(organizerUser);

      const { ForbiddenError } = await import('../src/utils/errors.js');
      vi.spyOn(ticketService, 'checkInTicket').mockRejectedValueOnce(
        new ForbiddenError('You do not have permission to check in tickets for this event')
      );

      const res = await request(app)
        .post('/api/tickets/check-in')
        .set('Authorization', 'Bearer valid-token')
        .send({ qrToken: 'valid-token', eventId });

      expect(res.status).toBe(403);
    });

    it('should return 409 Conflict when ticket was already used (double-scan)', async () => {
      mockAuthAs(organizerUser);

      const { ConflictError } = await import('../src/utils/errors.js');
      vi.spyOn(ticketService, 'checkInTicket').mockRejectedValueOnce(
        new ConflictError('Ticket was already checked in', TICKET_ERROR_CODES.ALREADY_USED)
      );

      const res = await request(app)
        .post('/api/tickets/check-in')
        .set('Authorization', 'Bearer valid-token')
        .send({ qrToken: 'valid-token', eventId });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe(TICKET_ERROR_CODES.ALREADY_USED);
    });

    it('should return 200 and confirmation details on valid gate check-in', async () => {
      mockAuthAs(organizerUser);

      const validToken = signQrToken({
        ticketId,
        eventId,
        issuedAt: Date.now(),
      });

      vi.spyOn(ticketService, 'checkInTicket').mockResolvedValueOnce({
        ticketId,
        ticketCode: 'RLY-A3X9K7M2',
        status: 'USED',
        checkedInAt: new Date().toISOString(),
        attendeeName: 'Jane Attendee',
        ticketTypeName: 'VIP Pass',
        eventTitle: 'Rally Launch Summit',
      });

      const res = await request(app)
        .post('/api/tickets/check-in')
        .set('Authorization', 'Bearer valid-token')
        .send({ qrToken: validToken, eventId });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('USED');
      expect(res.body.data.attendeeName).toBe('Jane Attendee');
      expect(res.body.data.ticketTypeName).toBe('VIP Pass');
    });

    it('should return 200 and confirmation details on valid manual ticketCode check-in', async () => {
      mockAuthAs(organizerUser);

      vi.spyOn(ticketService, 'checkInTicket').mockResolvedValueOnce({
        ticketId,
        ticketCode: 'RLY-A3X9K7M2',
        status: 'USED',
        checkedInAt: new Date().toISOString(),
        attendeeName: 'John Attendee',
        ticketTypeName: 'Standard Tier',
        eventTitle: 'Rally Launch Summit',
      });

      const res = await request(app)
        .post('/api/tickets/check-in')
        .set('Authorization', 'Bearer valid-token')
        .send({ ticketCode: 'RLY-A3X9K7M2', eventId });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('USED');
      expect(res.body.data.ticketCode).toBe('RLY-A3X9K7M2');
      expect(res.body.data.attendeeName).toBe('John Attendee');
      expect(ticketService.checkInTicket).toHaveBeenCalledWith(
        expect.objectContaining({
          ticketCode: 'RLY-A3X9K7M2',
          eventId,
        })
      );
    });

    it('should return 400 when neither qrToken nor ticketCode is passed', async () => {
      mockAuthAs(organizerUser);

      const res = await request(app)
        .post('/api/tickets/check-in')
        .set('Authorization', 'Bearer valid-token')
        .send({ eventId });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
