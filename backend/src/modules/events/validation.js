import { z } from 'zod';
import {
  EVENT_STATUSES,
  EVENT_CATEGORY_LIST,
  MODERATION_STATUSES,
  MODERATION_ACTIONS,
  DISCOVERY_DEFAULTS,
} from './constants.js';

/**
 * Validates event creation input payload.
 */
export const createEventSchema = z
  .object({
    title: z
      .string({ required_error: 'Title is required' })
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(150, 'Title must not exceed 150 characters'),
    description: z
      .string()
      .trim()
      .max(5000, 'Description must not exceed 5000 characters')
      .optional()
      .nullable(),
    bannerUrl: z
      .string()
      .trim()
      .url('Banner URL must be a valid URL')
      .optional()
      .nullable()
      .or(z.literal('')),
    category: z.enum(EVENT_CATEGORY_LIST, {
      errorMap: (issue) => {
        if (issue.code === 'invalid_type') {
          return { message: 'Category is required' };
        }
        return { message: `Category must be one of: ${EVENT_CATEGORY_LIST.join(', ')}` };
      },
    }),
    venue: z
      .string({ required_error: 'Venue is required' })
      .trim()
      .min(2, 'Venue must be at least 2 characters')
      .max(255, 'Venue must not exceed 255 characters'),
    city: z
      .string({ required_error: 'City is required' })
      .trim()
      .min(2, 'City must be at least 2 characters')
      .max(100, 'City must not exceed 100 characters'),
    policies: z
      .string()
      .trim()
      .max(10000, 'Policies must not exceed 10000 characters')
      .optional()
      .nullable(),
    latitude: z
      .coerce
      .number()
      .min(-90, 'Latitude must be between -90 and 90')
      .max(90, 'Latitude must be between -90 and 90')
      .optional()
      .nullable(),
    longitude: z
      .coerce
      .number()
      .min(-180, 'Longitude must be between -180 and 180')
      .max(180, 'Longitude must be between -180 and 180')
      .optional()
      .nullable(),
    startAt: z
      .string({ required_error: 'Start time is required' })
      .datetime({ message: 'Start time must be a valid ISO 8601 datetime' }),
    endAt: z
      .string({ required_error: 'End time is required' })
      .datetime({ message: 'End time must be a valid ISO 8601 datetime' }),
  })
  .refine(
    (data) => new Date(data.startAt) > new Date(),
    {
      message: 'Event start time must be in the future',
      path: ['startAt'],
    }
  )
  .refine(
    (data) => new Date(data.endAt) > new Date(data.startAt),
    {
      message: 'Event end time must be after start time',
      path: ['endAt'],
    }
  );

/**
 * Validates event update input payload.
 */
export const updateEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(150, 'Title must not exceed 150 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(5000, 'Description must not exceed 5000 characters')
      .optional()
      .nullable(),
    bannerUrl: z
      .string()
      .trim()
      .url('Banner URL must be a valid URL')
      .optional()
      .nullable()
      .or(z.literal('')),
    category: z.enum(EVENT_CATEGORY_LIST).optional(),
    venue: z
      .string()
      .trim()
      .min(2, 'Venue must be at least 2 characters')
      .max(255, 'Venue must not exceed 255 characters')
      .optional(),
    city: z
      .string()
      .trim()
      .min(2, 'City must be at least 2 characters')
      .max(100, 'City must not exceed 100 characters')
      .optional(),
    policies: z
      .string()
      .trim()
      .max(10000, 'Policies must not exceed 10000 characters')
      .optional()
      .nullable(),
    latitude: z
      .coerce
      .number()
      .min(-90, 'Latitude must be between -90 and 90')
      .max(90, 'Latitude must be between -90 and 90')
      .optional()
      .nullable(),
    longitude: z
      .coerce
      .number()
      .min(-180, 'Longitude must be between -180 and 180')
      .max(180, 'Longitude must be between -180 and 180')
      .optional()
      .nullable(),
    startAt: z
      .string()
      .datetime({ message: 'Start time must be a valid ISO 8601 datetime' })
      .optional(),
    endAt: z
      .string()
      .datetime({ message: 'End time must be a valid ISO 8601 datetime' })
      .optional(),
  })
  .refine(
    (data) => {
      if (data.startAt && data.endAt) {
        return new Date(data.endAt) > new Date(data.startAt);
      }
      return true;
    },
    {
      message: 'Event end time must be after start time',
      path: ['endAt'],
    }
  );

/**
 * Validates cancellation payload.
 */
export const cancelEventSchema = z.object({
  cancellationReason: z
    .string()
    .trim()
    .max(1000, 'Cancellation reason must not exceed 1000 characters')
    .optional(),
});

/**
 * Validates administrative moderation action payload.
 */
export const moderateEventSchema = z
  .object({
    action: z.enum(Object.values(MODERATION_ACTIONS), {
      errorMap: (issue) => {
        if (issue.code === 'invalid_type') {
          return { message: 'Moderation action is required' };
        }
        return { message: `Action must be one of: ${Object.values(MODERATION_ACTIONS).join(', ')}` };
      },
    }),
    reason: z
      .string()
      .trim()
      .max(1000, 'Moderation reason must not exceed 1000 characters')
      .optional()
      .nullable(),
  })
  .refine(
    (data) => {
      if (data.action === MODERATION_ACTIONS.REMOVE || data.action === MODERATION_ACTIONS.FLAG) {
        return typeof data.reason === 'string' && data.reason.trim().length >= 5;
      }
      return true;
    },
    {
      message: 'A reason of at least 5 characters is required when flagging or removing an event',
      path: ['reason'],
    }
  );

/**
 * Validates public discovery and organizer event listing query parameters.
 */
export const listEventsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.enum(EVENT_CATEGORY_LIST).optional(),
  city: z.string().trim().max(100).optional(),
  venue: z.string().trim().max(255).optional(),
  location: z.string().trim().max(255).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  status: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .pipe(z.enum(EVENT_STATUSES))
    .optional(),
  mine: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((val) => val === true || val === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(DISCOVERY_DEFAULTS.DEFAULT_PAGE),
  limit: z.coerce.number().int().min(1).max(DISCOVERY_DEFAULTS.MAX_LIMIT).default(DISCOVERY_DEFAULTS.DEFAULT_LIMIT),
});

/**
 * Validates admin moderation list query parameters.
 */
export const listModerationQuerySchema = z.object({
  status: z.enum(MODERATION_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(DISCOVERY_DEFAULTS.DEFAULT_PAGE),
  limit: z.coerce.number().int().min(1).max(DISCOVERY_DEFAULTS.MAX_LIMIT).default(DISCOVERY_DEFAULTS.DEFAULT_LIMIT),
});

/**
 * Validates event UUID parameter.
 */
export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID format. Must be a valid UUID'),
});

export default {
  createEventSchema,
  updateEventSchema,
  cancelEventSchema,
  moderateEventSchema,
  listEventsQuerySchema,
  listModerationQuerySchema,
  eventIdParamSchema,
};
