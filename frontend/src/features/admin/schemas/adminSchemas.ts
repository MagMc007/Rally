import { z } from 'zod';

/** Minimum reason length accepted by the backend for rejections and moderation. */
const REASON_MIN_LENGTH = 5;
/** Maximum reason length accepted by the backend for rejections and moderation. */
const REASON_MAX_LENGTH = 1000;
/** Maximum length of the administrative note attached to a fee adjustment. */
const FEE_REASON_MAX_LENGTH = 500;
/** Decimal string form accepted for a commission percentage. */
const DECIMAL_PERCENT_PATTERN = /^(0|[1-9]\d*)(\.\d{1,2})?$/;

const uuidString = z.string().trim().uuid('Must be a valid UUID');
const isoDateTime = z.string().trim().datetime();

/**
 * Validates the reason recorded when an organizer application is rejected.
 */
export const rejectApplicationSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(REASON_MIN_LENGTH, `Reason must be at least ${REASON_MIN_LENGTH} characters`)
    .max(REASON_MAX_LENGTH, `Reason cannot exceed ${REASON_MAX_LENGTH} characters`),
});

export type RejectApplicationFormData = z.infer<typeof rejectApplicationSchema>;

/**
 * Validates an administrative event moderation action and its conditional reason.
 * Approval does not require a reason; flagging and removal do.
 */
export const moderateEventSchema = z
  .object({
    action: z.enum(['APPROVE', 'REMOVE', 'FLAG']),
    reason: z
      .string()
      .trim()
      .max(REASON_MAX_LENGTH, `Reason cannot exceed ${REASON_MAX_LENGTH} characters`)
      .optional()
      .nullable(),
  })
  .refine(
    (value) =>
      value.action === 'APPROVE' ||
      (typeof value.reason === 'string' && value.reason.trim().length >= REASON_MIN_LENGTH),
    {
      message: `A reason of at least ${REASON_MIN_LENGTH} characters is required`,
      path: ['reason'],
    }
  );

export type ModerateEventFormData = z.infer<typeof moderateEventSchema>;

/**
 * Validates the commission form input and converts the decimal string to the
 * numeric payload accepted by the platform fee endpoint.
 */
export const platformFeeSchema = z
  .object({
    feePercent: z
      .string()
      .trim()
      .min(1, 'Enter a commission percentage')
      .refine((value) => DECIMAL_PERCENT_PATTERN.test(value), {
        message: 'Use a number with at most two decimal places',
      })
      .refine((value) => Number(value) <= 100, {
        message: 'Commission cannot exceed 100 percent',
      }),
    reason: z
      .string()
      .trim()
      .max(FEE_REASON_MAX_LENGTH, `Reason cannot exceed ${FEE_REASON_MAX_LENGTH} characters`)
      .optional(),
  })
  .transform((value) => ({
    feePercent: Number(value.feePercent),
    ...(value.reason ? { reason: value.reason } : {}),
  }));

export type PlatformFeeFormData = z.input<typeof platformFeeSchema>;
export type PlatformFeePayload = z.output<typeof platformFeeSchema>;

/**
 * Backstop validation for the administrative user directory filters.
 */
export const adminUserFilterSchema = z.object({
  role: z.enum(['USER', 'ORGANIZER', 'ADMIN']).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.number().int().min(1),
  limit: z.number().int().min(1).max(100),
});

/**
 * Backstop validation for organizer application list filters.
 */
export const applicationFilterSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
  page: z.number().int().min(1),
  limit: z.number().int().min(1).max(100),
});

/**
 * Backstop validation for the moderation queue filters.
 */
export const moderationFilterSchema = z.object({
  status: z.enum(['APPROVED', 'FLAGGED', 'REMOVED']).optional(),
  page: z.number().int().min(1),
  limit: z.number().int().min(1).max(100),
});

/**
 * Backstop validation for the transaction ledger filters. REFUNDED is accepted
 * so a leaked backend value cannot invalidate an otherwise valid query.
 */
export const transactionFilterSchema = z.object({
  status: z.enum(['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED']).optional(),
  search: z.string().trim().max(100).optional(),
  organizerId: uuidString.optional(),
  startDate: isoDateTime.optional(),
  endDate: isoDateTime.optional(),
  page: z.number().int().min(1),
  limit: z.number().int().min(1).max(100),
});

/**
 * Backstop validation for organizer settlement filters.
 */
export const settlementFilterSchema = z.object({
  search: z.string().trim().max(100).optional(),
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
  page: z.number().int().min(1),
  limit: z.number().int().min(1).max(100),
});

/**
 * Backstop validation for audit trail filters.
 */
export const auditFilterSchema = z.object({
  userId: uuidString.optional(),
  action: z.string().trim().max(100).optional(),
  entityType: z.string().trim().max(100).optional(),
  entityId: uuidString.optional(),
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
  page: z.number().int().min(1),
  limit: z.number().int().min(1).max(100),
});
