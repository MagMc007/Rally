import { describe, it, expect, beforeEach, vi } from 'vitest';
import crypto from 'node:crypto';
import { processEmailJob } from '../src/jobs/email.job.js';
import * as resendModule from '../src/integrations/resend/client.js';
import * as notificationRepo from '../src/modules/notifications/repository.js';
import { NOTIFICATION_TEMPLATES, NOTIFICATION_STATUS } from '../src/modules/notifications/constants.js';

describe('Email Job Background Worker', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should render template, dispatch email, and mark notification log as SENT', async () => {
    const logId = crypto.randomUUID();
    const mockLog = { id: logId, attempts: 0 };

    vi.spyOn(notificationRepo, 'findById').mockResolvedValue(mockLog);
    const updateSpy = vi.spyOn(notificationRepo, 'updateStatus').mockResolvedValue({});
    const sendSpy = vi.spyOn(resendModule, 'sendMail').mockResolvedValue({ id: 'msg-success-789' });

    const job = {
      id: 'job-101',
      data: {
        notificationLogId: logId,
        template: NOTIFICATION_TEMPLATES.ORGANIZER_APPROVED,
        to: 'approved@example.com',
        data: { userName: 'Sarah', dashboardUrl: 'https://rally.events/dashboard' },
      },
    };

    const result = await processEmailJob(job);

    expect(result).toEqual({ success: true, messageId: 'msg-success-789' });
    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'approved@example.com',
        subject: 'Your Rally Organizer Application Has Been Approved!',
      })
    );
    expect(updateSpy).toHaveBeenCalledWith(logId, expect.objectContaining({ attempts: 1 }));
    expect(updateSpy).toHaveBeenCalledWith(
      logId,
      expect.objectContaining({
        status: NOTIFICATION_STATUS.SENT,
        error: null,
      })
    );
  });

  it('should update log with sanitized error and throw on transient failure to trigger queue retry', async () => {
    const logId = crypto.randomUUID();
    const mockLog = { id: logId, attempts: 1 };

    vi.spyOn(notificationRepo, 'findById').mockResolvedValue(mockLog);
    const updateSpy = vi.spyOn(notificationRepo, 'updateStatus').mockResolvedValue({});
    vi.spyOn(resendModule, 'sendMail').mockRejectedValue(
      new Error('Temporary provider timeout with key re_test_secret123')
    );

    const job = {
      id: 'job-102',
      data: {
        notificationLogId: logId,
        template: NOTIFICATION_TEMPLATES.EVENT_REMINDER,
        to: 'user@example.com',
        data: { eventTitle: 'Summit', attendeeName: 'Sam' },
      },
    };

    await expect(processEmailJob(job)).rejects.toThrow('Temporary provider timeout with key re_***');

    expect(updateSpy).toHaveBeenCalledWith(
      logId,
      expect.objectContaining({
        status: NOTIFICATION_STATUS.PENDING,
        attempts: 2,
        error: 'Temporary provider timeout with key re_***',
      })
    );
  });

  it('should mark notification log as FAILED when maximum attempts are exhausted', async () => {
    const logId = crypto.randomUUID();
    const mockLog = { id: logId, attempts: 4 }; // 4th attempt previously; this makes it 5th attempt

    vi.spyOn(notificationRepo, 'findById').mockResolvedValue(mockLog);
    const updateSpy = vi.spyOn(notificationRepo, 'updateStatus').mockResolvedValue({});
    vi.spyOn(resendModule, 'sendMail').mockRejectedValue(new Error('Recipient domain permanently rejected'));

    const job = {
      id: 'job-103',
      data: {
        notificationLogId: logId,
        template: NOTIFICATION_TEMPLATES.ORDER_CONFIRMATION,
        to: 'invalid@nonexistent.domain',
        data: { customerName: 'Bad', orderNumber: '1' },
      },
    };

    await expect(processEmailJob(job)).rejects.toThrow('Recipient domain permanently rejected');

    expect(updateSpy).toHaveBeenCalledWith(
      logId,
      expect.objectContaining({
        status: NOTIFICATION_STATUS.FAILED,
        attempts: 5,
        error: 'Recipient domain permanently rejected',
      })
    );
  });
});
