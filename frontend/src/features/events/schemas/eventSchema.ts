import { z } from 'zod';

/**
 * Supported event categories matching the canonical backend enum.
 */
export const EVENT_CATEGORIES = [
  'CONFERENCE',
  'WORKSHOP',
  'CONCERT',
  'MUSIC',
  'TECHNOLOGY',
  'BUSINESS',
  'ARTS',
  'EXHIBITION',
  'SPORTS',
  'NETWORKING',
  'COMMUNITY',
  'EDUCATION',
  'ENTERTAINMENT',
  'OTHER',
] as const;

export type EventCategoryOption = (typeof EVENT_CATEGORIES)[number];

/**
 * Validates event creation input payload.
 */
export const createEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title is required')
      .min(3, 'Title must be at least 3 characters')
      .max(150, 'Title must not exceed 150 characters'),
    description: z
      .string()
      .trim()
      .max(5000, 'Description must not exceed 5000 characters')
      .optional()
      .nullable()
      .or(z.literal('')),
    bannerUrl: z
      .string()
      .trim()
      .url('Banner URL must be a valid URL')
      .optional()
      .nullable()
      .or(z.literal('')),
    category: z.enum(EVENT_CATEGORIES, {
      message: `Category is required and must be one of: ${EVENT_CATEGORIES.join(', ')}`,
    }),
    venue: z
      .string()
      .trim()
      .min(1, 'Venue is required')
      .min(2, 'Venue must be at least 2 characters')
      .max(255, 'Venue must not exceed 255 characters'),
    city: z
      .string()
      .trim()
      .min(1, 'City is required')
      .min(2, 'City must be at least 2 characters')
      .max(100, 'City must not exceed 100 characters'),
    policies: z
      .string()
      .trim()
      .max(10000, 'Policies must not exceed 10000 characters')
      .optional()
      .nullable()
      .or(z.literal('')),
    latitude: z
      .number()
      .min(-90, 'Latitude must be between -90 and 90')
      .max(90, 'Latitude must be between -90 and 90')
      .optional()
      .nullable(),
    longitude: z
      .number()
      .min(-180, 'Longitude must be between -180 and 180')
      .max(180, 'Longitude must be between -180 and 180')
      .optional()
      .nullable(),
    startAt: z
      .string()
      .min(1, 'Start time is required')
      .datetime({ message: 'Start time must be a valid ISO 8601 datetime' }),
    endAt: z
      .string()
      .min(1, 'End time is required')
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
  )
  .refine(
    (data) => {
      const hasLat = data.latitude !== null && data.latitude !== undefined && !Number.isNaN(data.latitude);
      const hasLng = data.longitude !== null && data.longitude !== undefined && !Number.isNaN(data.longitude);
      return hasLat === hasLng;
    },
    {
      message: 'Latitude and longitude must both be provided or both be omitted',
      path: ['latitude'],
    }
  );

export type CreateEventFormValues = z.infer<typeof createEventSchema>;

/**
 * Normalizes an HTML `datetime-local` value into a full ISO 8601 datetime so it
 * satisfies the strict `.datetime()` checks in `createEventSchema`.
 *
 * `datetime-local` inputs expose values such as `2026-11-20T09:00` (rendered by
 * the browser as DD/MM/YYYY HH:MM AM/PM) which have no seconds and no timezone,
 * so they are rejected by the API schema before the form's submit handler can
 * convert them. Values that are already ISO 8601 are left untouched, and empty
 * or unparseable values are passed through so the schema can still surface its
 * own field-level ("required" / "valid ISO 8601") error messages.
 *
 * @param {string} value Raw datetime-local (or ISO) string from the form
 * @returns {string} ISO 8601 datetime string, or the original value if invalid
 */
export function normalizeDateTimeInput(value: string): string {
  if (!value) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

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
      .nullable()
      .or(z.literal('')),
    bannerUrl: z
      .string()
      .trim()
      .url('Banner URL must be a valid URL')
      .optional()
      .nullable()
      .or(z.literal('')),
    category: z.enum(EVENT_CATEGORIES).optional(),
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
      .nullable()
      .or(z.literal('')),
    latitude: z
      .number()
      .min(-90, 'Latitude must be between -90 and 90')
      .max(90, 'Latitude must be between -90 and 90')
      .optional()
      .nullable(),
    longitude: z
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
  )
  .refine(
    (data) => {
      const hasLat = data.latitude !== null && data.latitude !== undefined && !Number.isNaN(data.latitude);
      const hasLng = data.longitude !== null && data.longitude !== undefined && !Number.isNaN(data.longitude);
      return hasLat === hasLng;
    },
    {
      message: 'Latitude and longitude must both be provided or both be omitted',
      path: ['latitude'],
    }
  )
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: 'At least one field must be provided to update',
    }
  );

export type UpdateEventFormValues = z.infer<typeof updateEventSchema>;
