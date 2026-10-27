import { describe, it, expect, beforeEach, vi } from 'vitest';
import crypto from 'node:crypto';
import { notify, enqueueNotification } from '../src/modules/notifications/service.js';
import * as notificationRepo from '../src/modules/notifications/repository.js';
import * as queueModule from '../src/jobs/queue.js';
import { NOTIFICATION_TEMPLATES, NOTIFICATION_TYPES } from '../src/modules/notifications/constants.js';

describe('Notification Service & Dispatchers', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('enqueueNotification', () => {
    it('should create a PENDING log, enqueue the job, and return instantly', async () => {
      const mockLog = { id: crypto.randomUUID() };
      const createLogSpy = vi.spyOn(notificationRepo, 'createLog').mockResolvedValue(mockLog);
      const enqueueSpy = vi.spyOn(queueModule, 'enqueueJob').mockResolvedValue('job-12345');

      const result = await enqueueNotification({
        to: 'user@example.com',
        template: NOTIFICATION_TEMPLATES.ORDER_CONFIRMATION,
        data: {
          customerName: 'Sam',
          orderNumber: 'ORD-1',
          eventTitle: 'Concert',
          totalAmount: 500,
        },
        userId: crypto.randomUUID(),
        entityId: crypto.randomUUID(),
        type: NOTIFICATION_TYPES.ORDER_CONFIRMATION,
      });

      expect(result).toEqual({
        enqueued: true,
        jobId: 'job-12345',
        notificationLogId: mockLog.id,
      });
      expect(createLogSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          recipient: 'user@example.com',
          template: NOTIFICATION_TEMPLATES.ORDER_CONFIRMATION,
          status: 'PENDING',
        })
      );
      expect(enqueueSpy).toHaveBeenCalled();
    });

    it('should enforce G12 deduplication and skip duplicate reminders', async () => {
      const userId = crypto.randomUUID();
      const eventId = crypto.randomUUID();
      const existingLog = { id: crypto.randomUUID(), userId, entityId: eventId, type: NOTIFICATION_TYPES.EVENT_REMINDER };

      vi.spyOn(notificationRepo, 'findExistingLog').mockResolvedValue(existingLog);
      const createLogSpy = vi.spyOn(notificationRepo, 'createLog');
      const enqueueSpy = vi.spyOn(queueModule, 'enqueueJob');

      const result = await notify.eventReminder({
        to: 'attendee@example.com',
        userId,
        eventId,
        attendeeName: 'Alex',
        eventTitle: 'Summit',
      });

      expect(result).toEqual({
        enqueued: false,
        skipped: true,
        reason: 'Duplicate notification suppressed',
        notificationLogId: existingLog.id,
      });
      expect(createLogSpy).not.toHaveBeenCalled();
      expect(enqueueSpy).not.toHaveBeenCalled();
    });
  });

  describe('Domain Notify Dispatchers', () => {
    it('should dispatch organizerApplicationReceivedAdmin to ADMIN_NOTIFICATION_EMAIL', async () => {
      const mockLog = { id: crypto.randomUUID() };
      vi.spyOn(notificationRepo, 'createLog').mockResolvedValue(mockLog);
      vi.spyOn(queueModule, 'enqueueJob').mockResolvedValue('job-admin-01');

      const result = await notify.organizerApplicationReceivedAdmin({
        applicantName: 'Sarah Connor',
        applicantEmail: 'sarah@example.com',
        businessName: 'Sky Events',
      });

      expect(result.enqueued).toBe(true);
      expect(result.jobId).toBe('job-admin-01');
    });

    it('should dispatch organizerApproved with correct template and user ID', async () => {
      const mockLog = { id: crypto.randomUUID() };
      const createSpy = vi.spyOn(notificationRepo, 'createLog').mockResolvedValue(mockLog);
      vi.spyOn(queueModule, 'enqueueJob').mockResolvedValue('job-approved-01');

      const userId = crypto.randomUUID();
      const result = await notify.organizerApproved({
        to: 'organizer@example.com',
        userId,
        userName: 'David',
        dashboardUrl: 'https://rally.events/dashboard',
      });

      expect(result.enqueued).toBe(true);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId,
          recipient: 'organizer@example.com',
          template: NOTIFICATION_TEMPLATES.ORGANIZER_APPROVED,
        })
      );
    });

    it('should dispatch ticketEmail with attachments and ticket ID', async () => {
      const mockLog = { id: crypto.randomUUID() };
      const createSpy = vi.spyOn(notificationRepo, 'createLog').mockResolvedValue(mockLog);
      const enqueueSpy = vi.spyOn(queueModule, 'enqueueJob').mockResolvedValue('job-ticket-01');

      const ticketId = crypto.randomUUID();
      const attachments = [{ filename: 'ticket.pdf', content: 'base64' }];

      const result = await notify.ticketEmail({
        to: 'guest@example.com',
        ticketId,
        attendeeName: 'Guest',
        eventTitle: 'Music Night',
        attachments,
      });

      expect(result.enqueued).toBe(true);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          entityId: ticketId,
          type: NOTIFICATION_TYPES.TICKET_DELIVERY,
        })
      );
      expect(enqueueSpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          attachments,
        })
      );
    });
  });
});
