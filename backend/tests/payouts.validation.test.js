import { describe, it, expect } from 'vitest';
import {
  orderPayoutSchema,
  listPayoutsQuerySchema,
  payoutIdParamSchema,
} from '../src/modules/organizer/validation.js';
import {
  listAdminPayoutsQuerySchema,
  adminPayoutIdParamSchema,
  updatePlatformSettingsSchema,
} from '../src/modules/admin/validation.js';

describe('Payout Validation Schemas', () => {
  describe('orderPayoutSchema', () => {
    const validPayload = {
      amount: '1500.50',
      bankCode: 'cbe',
      bankName: 'Commercial Bank of Ethiopia',
      accountNumber: '100012345678',
      accountName: 'Abebe Bikila',
    };

    it('should validate and parse a valid payout order request', () => {
      const parsed = orderPayoutSchema.parse(validPayload);
      expect(parsed.amount).toBe(1500.50);
      expect(parsed.bankName).toBe('Commercial Bank of Ethiopia');
      expect(parsed.accountNumber).toBe('100012345678');
      expect(parsed.accountName).toBe('Abebe Bikila');
      expect(parsed.bankCode).toBe('cbe');
    });

    it('should allow optional bankCode or bankSlug to be supplied, omitted or null', () => {
      const { bankCode, ...withoutCode } = validPayload;
      const parsedWithout = orderPayoutSchema.parse(withoutCode);
      expect(parsedWithout.bankCode).toBeUndefined();

      const parsedNull = orderPayoutSchema.parse({ ...validPayload, bankCode: null, bankSlug: 'telebirr' });
      expect(parsedNull.bankCode).toBeNull();
      expect(parsedNull.bankSlug).toBe('telebirr');
    });

    it('should reject non-positive amounts', () => {
      expect(() => orderPayoutSchema.parse({ ...validPayload, amount: 0 })).toThrow();
      expect(() => orderPayoutSchema.parse({ ...validPayload, amount: -100 })).toThrow();
    });

    it('should reject missing required fields', () => {
      expect(() => orderPayoutSchema.parse({ ...validPayload, bankName: '' })).toThrow();
      expect(() => orderPayoutSchema.parse({ ...validPayload, accountNumber: '' })).toThrow();
      expect(() => orderPayoutSchema.parse({ ...validPayload, accountName: '' })).toThrow();
    });

    it('should trim string inputs', () => {
      const parsed = orderPayoutSchema.parse({
        ...validPayload,
        bankName: '   Awash Bank   ',
        accountName: '   Tola Megersa   ',
        accountNumber: '   0123456789   ',
      });
      expect(parsed.bankName).toBe('Awash Bank');
      expect(parsed.accountName).toBe('Tola Megersa');
      expect(parsed.accountNumber).toBe('0123456789');
    });
  });

  describe('listPayoutsQuerySchema', () => {
    it('should apply defaults for page and limit', () => {
      const parsed = listPayoutsQuerySchema.parse({});
      expect(parsed.page).toBe(1);
      expect(parsed.limit).toBe(20);
    });

    it('should accept valid status values and datetime strings', () => {
      const parsed = listPayoutsQuerySchema.parse({
        status: 'PROCESSING',
        from: '2026-01-01T00:00:00.000Z',
        to: '2026-01-02T00:00:00.000Z',
        page: '2',
        limit: '50',
      });
      expect(parsed.status).toBe('PROCESSING');
      expect(parsed.page).toBe(2);
      expect(parsed.limit).toBe(50);
    });

    it('should reject unknown status', () => {
      expect(() => listPayoutsQuerySchema.parse({ status: 'INVALID_STATUS' })).toThrow();
    });

    it('should reject when "to" date is earlier than "from" date', () => {
      expect(() =>
        listPayoutsQuerySchema.parse({
          from: '2026-05-10T00:00:00.000Z',
          to: '2026-05-01T00:00:00.000Z',
        })
      ).toThrow(/To date must be on or after from date/);
    });
  });

  describe('payoutIdParamSchema', () => {
    it('should accept valid UUID or reference string', () => {
      expect(payoutIdParamSchema.parse({ id: 'PO-20261109-123456' })).toEqual({
        id: 'PO-20261109-123456',
      });
    });

    it('should reject empty identifier', () => {
      expect(() => payoutIdParamSchema.parse({ id: '' })).toThrow();
    });
  });

  describe('listAdminPayoutsQuerySchema', () => {
    it('should validate query filters for admin surveillance', () => {
      const parsed = listAdminPayoutsQuerySchema.parse({
        status: 'COMPLETED',
        organizerId: '11111111-1111-1111-1111-111111111111',
        search: 'CBE',
        startDate: '2026-01-01T00:00:00.000Z',
        endDate: '2026-06-01T00:00:00.000Z',
        page: '3',
        limit: '15',
      });
      expect(parsed.status).toBe('COMPLETED');
      expect(parsed.organizerId).toBe('11111111-1111-1111-1111-111111111111');
      expect(parsed.search).toBe('CBE');
      expect(parsed.page).toBe(3);
      expect(parsed.limit).toBe(15);
    });

    it('should reject invalid organizer UUID', () => {
      expect(() => listAdminPayoutsQuerySchema.parse({ organizerId: 'not-a-uuid' })).toThrow();
    });

    it('should reject when endDate is earlier than startDate', () => {
      expect(() =>
        listAdminPayoutsQuerySchema.parse({
          startDate: '2026-10-10T00:00:00.000Z',
          endDate: '2026-10-01T00:00:00.000Z',
        })
      ).toThrow(/endDate must be on or after startDate/);
    });
  });

  describe('adminPayoutIdParamSchema', () => {
    it('should accept non-empty payout identifier', () => {
      expect(adminPayoutIdParamSchema.parse({ id: 'PO-TEST' })).toEqual({ id: 'PO-TEST' });
    });

    it('should reject missing or empty payout identifier', () => {
      expect(() => adminPayoutIdParamSchema.parse({ id: '' })).toThrow();
      expect(() => adminPayoutIdParamSchema.parse({})).toThrow();
    });
  });

  describe('updatePlatformSettingsSchema', () => {
    it('should parse valid minimum payout threshold', () => {
      const parsed = updatePlatformSettingsSchema.parse({ minPayoutAmount: '1000' });
      expect(parsed.minPayoutAmount).toBe(1000);
    });

    it('should allow zero for no minimum threshold', () => {
      const parsed = updatePlatformSettingsSchema.parse({ minPayoutAmount: 0 });
      expect(parsed.minPayoutAmount).toBe(0);
    });

    it('should reject negative minimum threshold', () => {
      expect(() => updatePlatformSettingsSchema.parse({ minPayoutAmount: -50 })).toThrow(
        /Minimum payout amount must be greater than or equal to 0/
      );
    });
  });
});

