import { describe, it, expect } from 'vitest';
import {
  createEventSchema,
  updateEventSchema,
  cancelEventSchema,
  moderateEventSchema,
  listEventsQuerySchema,
  eventIdParamSchema,
} from '../src/modules/events/validation.js';
import {
  EVENT_STATUS,
  EVENT_CATEGORIES,
  MODERATION_ACTIONS,
} from '../src/modules/events/constants.js';

describe('Events Validation Schemas', () => {
  describe('createEventSchema', () => {
    const validFutureStart = new Date(Date.now() + 86400000).toISOString();
    const validFutureEnd = new Date(Date.now() + 172800000).toISOString();

    const validPayload = {
      title: 'Tech Summit 2026',
      description: 'Annual gathering of software architects and engineers.',
      bannerUrl: 'https://cdn.example.com/banners/summit2026.png',
      category: EVENT_CATEGORIES.TECHNOLOGY,
      venue: 'Addis Ababa Exhibition Center',
      city: 'Addis Ababa',
      policies: 'No outside food or drinks allowed.',
      latitude: 9.0108,
      longitude: 38.7618,
      startAt: validFutureStart,
      endAt: validFutureEnd,
    };

    it('should successfully validate a correct event payload', () => {
      const result = createEventSchema.safeParse(validPayload);
      expect(result.success).toBe(true);
    });

    it('should reject titles shorter than 3 characters', () => {
      const result = createEventSchema.safeParse({ ...validPayload, title: 'AI' });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('at least 3 characters');
    });

    it('should reject start time that is in the past', () => {
      const pastStart = new Date(Date.now() - 3600000).toISOString();
      const result = createEventSchema.safeParse({ ...validPayload, startAt: pastStart });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('must be in the future');
    });

    it('should reject end time that is before start time', () => {
      const invertedEnd = new Date(Date.now() + 43200000).toISOString();
      const result = createEventSchema.safeParse({
        ...validPayload,
        startAt: validFutureEnd,
        endAt: invertedEnd,
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('must be after start time');
    });

    it('should reject invalid categories', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        category: 'INVALID_CATEGORY',
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('Category must be one of');
    });

    it('should reject invalid coordinates', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        latitude: 105.5,
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('between -90 and 90');
    });
  });

  describe('updateEventSchema', () => {
    it('should allow partial updates without times', () => {
      const result = updateEventSchema.safeParse({
        title: 'Updated Conference Title',
        location: 'New Venue Hall B',
      });
      expect(result.success).toBe(true);
    });

    it('should validate endAt > startAt when both are provided', () => {
      const startAt = new Date(Date.now() + 86400000).toISOString();
      const endAt = new Date(Date.now() + 43200000).toISOString();

      const result = updateEventSchema.safeParse({
        startAt,
        endAt,
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('must be after start time');
    });
  });

  describe('cancelEventSchema', () => {
    it('should accept an optional cancellation reason', () => {
      const result = cancelEventSchema.safeParse({
        cancellationReason: 'Speaker unavailable due to illness.',
      });
      expect(result.success).toBe(true);
    });

    it('should accept an empty payload', () => {
      const result = cancelEventSchema.safeParse({});
      expect(result.success).toBe(true);
    });
  });

  describe('moderateEventSchema', () => {
    it('should accept APPROVE without a reason', () => {
      const result = moderateEventSchema.safeParse({
        action: MODERATION_ACTIONS.APPROVE,
      });
      expect(result.success).toBe(true);
    });

    it('should reject REMOVE without a reason', () => {
      const result = moderateEventSchema.safeParse({
        action: MODERATION_ACTIONS.REMOVE,
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('reason of at least 5 characters');
    });

    it('should accept REMOVE with a valid reason', () => {
      const result = moderateEventSchema.safeParse({
        action: MODERATION_ACTIONS.REMOVE,
        reason: 'Violation of community safety terms.',
      });
      expect(result.success).toBe(true);
    });
  });

  describe('listEventsQuerySchema', () => {
    it('should coerce query strings properly', () => {
      const result = listEventsQuerySchema.safeParse({
        page: '2',
        limit: '15',
        mine: 'true',
        category: EVENT_CATEGORIES.SPORTS,
        status: EVENT_STATUS.PUBLISHED,
      });

      expect(result.success).toBe(true);
      expect(result.data.page).toBe(2);
      expect(result.data.limit).toBe(15);
      expect(result.data.mine).toBe(true);
    });

    it('should normalize lowercase status to uppercase', () => {
      const draftResult = listEventsQuerySchema.safeParse({
        status: 'draft',
      });
      expect(draftResult.success).toBe(true);
      expect(draftResult.data.status).toBe('DRAFT');

      const publishedResult = listEventsQuerySchema.safeParse({
        status: 'published',
      });
      expect(publishedResult.success).toBe(true);
      expect(publishedResult.data.status).toBe('PUBLISHED');
    });

    it('should reject invalid status strings', () => {
      const result = listEventsQuerySchema.safeParse({
        status: 'non_existent_status',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('eventIdParamSchema', () => {
    it('should accept a valid UUID', () => {
      const result = eventIdParamSchema.safeParse({
        id: '123e4567-e89b-12d3-a456-426614174000',
      });
      expect(result.success).toBe(true);
    });

    it('should reject an invalid UUID', () => {
      const result = eventIdParamSchema.safeParse({
        id: 'invalid-uuid-string',
      });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toContain('Must be a valid UUID');
    });
  });
});
