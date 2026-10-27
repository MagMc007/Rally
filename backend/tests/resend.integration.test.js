import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  sendMail,
  getResendClient,
  setResendClient,
} from '../src/integrations/resend/client.js';

describe('Resend Integration Wrapper', () => {
  beforeEach(() => {
    // Reset client to clean state before each test
    setResendClient(null);
    vi.restoreAllMocks();
  });

  it('should initialize a singleton Resend client', () => {
    const client1 = getResendClient();
    const client2 = getResendClient();
    expect(client1).toBeDefined();
    expect(client1).toBe(client2);
  });

  it('should allow setting a custom or mocked Resend client', () => {
    const mockClient = { emails: { send: vi.fn() } };
    setResendClient(mockClient);
    expect(getResendClient()).toBe(mockClient);
  });

  it('should dispatch an email and return the generated message ID', async () => {
    const mockSend = vi.fn().mockResolvedValue({
      data: { id: 'msg_test_123456' },
      error: null,
    });
    setResendClient({ emails: { send: mockSend } });

    const result = await sendMail({
      to: 'attendee@example.com',
      subject: 'Welcome to Rally',
      html: '<h1>Welcome</h1>',
      text: 'Welcome',
    });

    expect(result).toEqual({ id: 'msg_test_123456' });
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['attendee@example.com'],
        subject: 'Welcome to Rally',
        html: '<h1>Welcome</h1>',
        text: 'Welcome',
      })
    );
  });

  it('should handle array of recipients and optional attachments', async () => {
    const mockSend = vi.fn().mockResolvedValue({
      data: { id: 'msg_bulk_001' },
      error: null,
    });
    setResendClient({ emails: { send: mockSend } });

    const attachments = [{ filename: 'ticket.pdf', content: 'base64...' }];
    await sendMail({
      to: ['user1@example.com', 'user2@example.com'],
      subject: 'Bulk Notification',
      html: '<p>Update</p>',
      attachments,
    });

    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['user1@example.com', 'user2@example.com'],
        attachments,
      })
    );
  });

  it('should throw and sanitize error when Resend API returns an error response', async () => {
    const mockSend = vi.fn().mockResolvedValue({
      data: null,
      error: {
        message: 'Invalid key re_live_secretkey123456789 or unauthorized domain',
      },
    });
    setResendClient({ emails: { send: mockSend } });

    await expect(
      sendMail({
        to: 'user@example.com',
        subject: 'Test',
        html: '<p>Test</p>',
      })
    ).rejects.toThrow('Email dispatch failed: Invalid key re_*** or unauthorized domain');
  });

  it('should sanitize credentials when the client throws an unhandled exception', async () => {
    const mockSend = vi.fn().mockRejectedValue(
      new Error('Connection failed with bearer token re_live_abcdef123456')
    );
    setResendClient({ emails: { send: mockSend } });

    await expect(
      sendMail({
        to: 'user@example.com',
        subject: 'Test',
        html: '<p>Test</p>',
      })
    ).rejects.toThrow('Email dispatch failed: Connection failed with bearer token re_***');
  });
});
