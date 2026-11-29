import { describe, expect, it } from 'vitest';
import {
  adminUserFilterSchema,
  applicationFilterSchema,
  auditFilterSchema,
  moderateEventSchema,
  platformFeeSchema,
  rejectApplicationSchema,
  settlementFilterSchema,
  transactionFilterSchema,
} from './adminSchemas';

describe('rejectApplicationSchema', () => {
  it('accepts a reason at the backend minimum length', () => {
    expect(rejectApplicationSchema.safeParse({ rejectionReason: 'Incomplete documents' }).success).toBe(
      true
    );
  });

  it('rejects a reason shorter than five characters', () => {
    const result = rejectApplicationSchema.safeParse({ rejectionReason: 'bad' });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(['rejectionReason']);
    }
  });

  it('trims surrounding whitespace before validating length', () => {
    expect(
      rejectApplicationSchema.safeParse({ rejectionReason: '   clear reason   ' }).success
    ).toBe(true);
  });

  it('rejects a reason longer than the backend maximum', () => {
    expect(
      rejectApplicationSchema.safeParse({ rejectionReason: 'x'.repeat(1001) }).success
    ).toBe(false);
  });
});

describe('moderateEventSchema', () => {
  it('allows approval without a reason', () => {
    expect(moderateEventSchema.safeParse({ action: 'APPROVE' }).success).toBe(true);
  });

  it('requires a reason of at least five characters when removing an event', () => {
    expect(moderateEventSchema.safeParse({ action: 'REMOVE', reason: 'bad' }).success).toBe(false);
    expect(moderateEventSchema.safeParse({ action: 'REMOVE', reason: 'Misleading listing' }).success).toBe(
      true
    );
  });

  it('requires a reason when flagging an event', () => {
    expect(moderateEventSchema.safeParse({ action: 'FLAG' }).success).toBe(false);
    expect(moderateEventSchema.safeParse({ action: 'FLAG', reason: 'Needs review' }).success).toBe(
      true
    );
  });

  it('rejects an unknown action', () => {
    expect(moderateEventSchema.safeParse({ action: 'SUSPEND', reason: 'Needs review' }).success).toBe(
      false
    );
  });
});

describe('platformFeeSchema', () => {
  it('converts a valid decimal string into a numeric payload', () => {
    expect(platformFeeSchema.parse({ feePercent: '6.5' })).toEqual({ feePercent: 6.5 });
    expect(platformFeeSchema.parse({ feePercent: '0' })).toEqual({ feePercent: 0 });
    expect(platformFeeSchema.parse({ feePercent: '100.00' })).toEqual({ feePercent: 100 });
  });

  it('keeps a trimmed reason in the payload', () => {
    expect(platformFeeSchema.parse({ feePercent: '7.25', reason: '  Quarterly review  ' })).toEqual({
      feePercent: 7.25,
      reason: 'Quarterly review',
    });
  });

  it('omits an empty reason', () => {
    expect(platformFeeSchema.parse({ feePercent: '5', reason: '   ' })).toEqual({ feePercent: 5 });
  });

  it('rejects values outside the allowed range or precision', () => {
    expect(platformFeeSchema.safeParse({ feePercent: '100.01' }).success).toBe(false);
    expect(platformFeeSchema.safeParse({ feePercent: '6.555' }).success).toBe(false);
    expect(platformFeeSchema.safeParse({ feePercent: '-1' }).success).toBe(false);
    expect(platformFeeSchema.safeParse({ feePercent: 'abc' }).success).toBe(false);
    expect(platformFeeSchema.safeParse({ feePercent: '' }).success).toBe(false);
  });

  it('rejects an excessively long reason', () => {
    expect(platformFeeSchema.safeParse({ feePercent: '5', reason: 'x'.repeat(501) }).success).toBe(
      false
    );
  });
});

describe('administrative filter schemas', () => {
  const pagination = { page: 1, limit: 20 };

  it('accepts a valid role filter and discards an unknown role', () => {
    expect(adminUserFilterSchema.safeParse({ ...pagination, role: 'ADMIN' }).success).toBe(true);
    expect(adminUserFilterSchema.safeParse({ ...pagination, role: 'OWNER' }).success).toBe(false);
  });

  it('accepts only known application statuses', () => {
    expect(applicationFilterSchema.safeParse({ ...pagination, status: 'PENDING' }).success).toBe(true);
    expect(applicationFilterSchema.safeParse({ ...pagination, status: 'FLAGGED' }).success).toBe(
      false
    );
  });

  it('bounds pagination at the backend maximum', () => {
    expect(settlementFilterSchema.safeParse({ page: 1, limit: 101 }).success).toBe(false);
  });

  it('validates transaction identifiers and ISO boundaries', () => {
    const transactionId = '550e8400-e29b-41d4-a716-446655440000';

    expect(
      transactionFilterSchema.safeParse({
        ...pagination,
        organizerId: transactionId,
        startDate: '2026-07-01T00:00:00.000Z',
      }).success
    ).toBe(true);
    expect(transactionFilterSchema.safeParse({ ...pagination, organizerId: 'not-a-uuid' }).success).toBe(
      false
    );
    expect(
      transactionFilterSchema.safeParse({ ...pagination, startDate: '07/01/2026' }).success
    ).toBe(false);
  });

  it('validates audit actor and entity identifiers', () => {
    const id = '550e8400-e29b-41d4-a716-446655440000';

    expect(auditFilterSchema.safeParse({ ...pagination, userId: id, entityId: id }).success).toBe(
      true
    );
    expect(auditFilterSchema.safeParse({ ...pagination, userId: 'invalid' }).success).toBe(false);
  });
});
