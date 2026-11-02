import { describe, it, expect } from 'vitest';
import {
  generateTicketCode,
  signQrToken,
  verifyQrToken,
  renderQrDataUrl,
  renderQrBuffer,
  renderQrSvg,
} from '../src/modules/tickets/qr.js';
import { QR_CONFIG } from '../src/modules/tickets/constants.js';

describe('Tickets Cryptographic QR Module Unit Tests', () => {
  const sampleTicketId = 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d';
  const sampleEventId = 'f9e8d7c6-b5a4-3210-fedc-ba9876543210';
  const sampleSecret = 'test-signing-secret-key-32-chars-long';

  describe('generateTicketCode', () => {
    it('should generate code with correct prefix and valid alphabet characters', () => {
      const code = generateTicketCode();
      expect(code).toMatch(/^RLY-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{8}$/);
      expect(code.length).toBe(QR_CONFIG.TICKET_CODE_PREFIX.length + QR_CONFIG.TICKET_CODE_LENGTH);
    });

    it('should generate unique values across consecutive calls', () => {
      const codes = new Set();
      const count = 100;
      for (let i = 0; i < count; i++) {
        codes.add(generateTicketCode());
      }
      expect(codes.size).toBe(count);
    });
  });

  describe('signQrToken and verifyQrToken', () => {
    it('should sign and successfully verify a valid QR token', () => {
      const token = signQrToken({
        ticketId: sampleTicketId,
        eventId: sampleEventId,
        secret: sampleSecret,
      });

      expect(typeof token).toBe('string');
      expect(token).toContain('.');

      const result = verifyQrToken(token, sampleSecret);
      expect(result.valid).toBe(true);
      expect(result.payload.tid).toBe(sampleTicketId);
      expect(result.payload.eid).toBe(sampleEventId);
      expect(result.payload.v).toBe(QR_CONFIG.CURRENT_VERSION);
      expect(typeof result.payload.iat).toBe('number');
    });

    it('should reject a token when payload is tampered with', () => {
      const token = signQrToken({
        ticketId: sampleTicketId,
        eventId: sampleEventId,
        secret: sampleSecret,
      });

      const [payload, signature] = token.split('.');
      const tamperedPayload = Buffer.from(
        JSON.stringify({
          tid: '00000000-0000-0000-0000-000000000000',
          eid: sampleEventId,
          v: 1,
        })
      ).toString('base64url');

      const tamperedToken = `${tamperedPayload}.${signature}`;
      const result = verifyQrToken(tamperedToken, sampleSecret);
      expect(result.valid).toBe(false);
      expect(result.error).toBe('INVALID_SIGNATURE');
    });

    it('should reject a token when signature is altered', () => {
      const token = signQrToken({
        ticketId: sampleTicketId,
        eventId: sampleEventId,
        secret: sampleSecret,
      });

      const [payload, signature] = token.split('.');
      const invalidSignature = signature.slice(0, -4) + 'AAAA';
      const tamperedToken = `${payload}.${invalidSignature}`;

      const result = verifyQrToken(tamperedToken, sampleSecret);
      expect(result.valid).toBe(false);
      expect(result.error).toBe('INVALID_SIGNATURE');
    });

    it('should reject a token signed with a different secret', () => {
      const token = signQrToken({
        ticketId: sampleTicketId,
        eventId: sampleEventId,
        secret: 'secret-a-32-chars-long-example-1',
      });

      const result = verifyQrToken(token, 'secret-b-32-chars-long-example-2');
      expect(result.valid).toBe(false);
      expect(result.error).toBe('INVALID_SIGNATURE');
    });

    it('should gracefully reject malformed tokens without throwing', () => {
      expect(verifyQrToken(null).valid).toBe(false);
      expect(verifyQrToken('').valid).toBe(false);
      expect(verifyQrToken('invalid-token-no-dot').valid).toBe(false);
      expect(verifyQrToken('too.many.dots.here').valid).toBe(false);
      expect(verifyQrToken('badbase64.badsig').valid).toBe(false);
    });

    it('should throw an error during signing if ticketId or eventId is missing', () => {
      expect(() => signQrToken({ eventId: sampleEventId })).toThrow(
        'Both ticketId and eventId are required'
      );
      expect(() => signQrToken({ ticketId: sampleTicketId })).toThrow(
        'Both ticketId and eventId are required'
      );
    });
  });

  describe('QR Rendering', () => {
    const testToken = 'sample.signed.qr.token';

    it('renderQrDataUrl should return a valid base64 data URI', async () => {
      const dataUrl = await renderQrDataUrl(testToken);
      expect(dataUrl).toMatch(/^data:image\/png;base64,/);
    });

    it('renderQrBuffer should return a valid PNG buffer', async () => {
      const buffer = await renderQrBuffer(testToken);
      expect(Buffer.isBuffer(buffer)).toBe(true);
      // Verify PNG magic number bytes: 0x89 0x50 0x4E 0x47
      expect(buffer[0]).toBe(0x89);
      expect(buffer[1]).toBe(0x50);
      expect(buffer[2]).toBe(0x4e);
      expect(buffer[3]).toBe(0x47);
    });

    it('renderQrSvg should return a valid SVG markup string', async () => {
      const svg = await renderQrSvg(testToken);
      expect(typeof svg).toBe('string');
      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
    });
  });
});
