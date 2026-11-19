import { describe, it, expect } from 'vitest';
import {
  createEventSchema,
  updateEventSchema,
  normalizeDateTimeInput,
  EVENT_CATEGORIES,
} from './eventSchema';

describe('createEventSchema', () => {
  const getFutureDates = (startHoursAhead = 24, durationHours = 4) => {
    const start = new Date(Date.now() + startHoursAhead * 3600 * 1000);
    const end = new Date(start.getTime() + durationHours * 3600 * 1000);
    return {
      startAt: start.toISOString(),
      endAt: end.toISOString(),
    };
  };

  const validPayload = {
    title: 'Addis Jazz Festival 2026',
    description: 'An open-air evening featuring legendary and contemporary Ethiopian jazz performers.',
    bannerUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4',
    category: 'MUSIC' as const,
    venue: 'Ghion Gardens',
    city: 'Addis Ababa',
    policies: 'Tickets are non-refundable.\nDoors open at 17:00.',
    latitude: 9.0123,
    longitude: 38.7567,
    ...getFutureDates(),
  };

  it('validates a complete and correct event creation payload', () => {
    const result = createEventSchema.safeParse(validPayload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe(validPayload.title);
      expect(result.data.category).toBe('MUSIC');
      expect(result.data.venue).toBe('Ghion Gardens');
      expect(result.data.city).toBe('Addis Ababa');
    }
  });

  it('validates with optional fields omitted or null', () => {
    const { startAt, endAt } = getFutureDates();
    const minimalPayload = {
      title: 'Minimal Startup Meetup',
      category: 'BUSINESS' as const,
      venue: 'Bole Hub',
      city: 'Addis Ababa',
      startAt,
      endAt,
    };

    const result = createEventSchema.safeParse(minimalPayload);
    expect(result.success).toBe(true);
  });

  describe('title validation', () => {
    it('rejects title shorter than 3 characters', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        title: 'AB',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/at least 3 characters/i);
      }
    });

    it('rejects title longer than 150 characters', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        title: 'A'.repeat(151),
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/not exceed 150 characters/i);
      }
    });

    it('trims leading and trailing whitespace', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        title: '   Trimmed Title Event   ',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.title).toBe('Trimmed Title Event');
      }
    });
  });

  describe('category validation', () => {
    it('accepts all canonical backend categories', () => {
      EVENT_CATEGORIES.forEach((cat) => {
        const result = createEventSchema.safeParse({
          ...validPayload,
          category: cat,
        });
        expect(result.success).toBe(true);
      });
    });

    it('rejects an invalid category string', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        category: 'UNKNOWN_CATEGORY',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('venue and city validation', () => {
    it('rejects venue shorter than 2 characters', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        venue: 'A',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/at least 2 characters/i);
      }
    });

    it('rejects city shorter than 2 characters', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        city: 'A',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/at least 2 characters/i);
      }
    });
  });

  describe('date and schedule validation', () => {
    it('rejects startAt in the past', () => {
      const pastStart = new Date(Date.now() - 3600 * 1000).toISOString();
      const futureEnd = new Date(Date.now() + 3600 * 1000).toISOString();

      const result = createEventSchema.safeParse({
        ...validPayload,
        startAt: pastStart,
        endAt: futureEnd,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        const startIssue = result.error.issues.find((i) => i.path.includes('startAt'));
        expect(startIssue?.message).toMatch(/must be in the future/i);
      }
    });

    it('rejects endAt earlier than or equal to startAt', () => {
      const futureTime = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

      const result = createEventSchema.safeParse({
        ...validPayload,
        startAt: futureTime,
        endAt: futureTime,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        const endIssue = result.error.issues.find((i) => i.path.includes('endAt'));
        expect(endIssue?.message).toMatch(/must be after start time/i);
      }
    });

    describe('datetime-local form values', () => {
      const startLocal = '2099-01-15T09:00';
      const endLocal = '2099-01-15T17:00';

      it('rejects raw datetime-local strings (the strict API schema is unchanged)', () => {
        const result = createEventSchema.safeParse({
          ...validPayload,
          startAt: startLocal,
          endAt: endLocal,
        });
        expect(result.success).toBe(false);
      });

      it('normalizes datetime-local strings into ISO 8601 datetimes the schema accepts', () => {
        expect(normalizeDateTimeInput(startLocal)).toBe(new Date(startLocal).toISOString());

        const result = createEventSchema.safeParse({
          ...validPayload,
          startAt: normalizeDateTimeInput(startLocal),
          endAt: normalizeDateTimeInput(endLocal),
        });
        expect(result.success).toBe(true);
      });

      it('leaves ISO strings untouched and passes invalid/empty values through', () => {
        const iso = '2099-01-15T09:00:00.000Z';
        expect(normalizeDateTimeInput(iso)).toBe(iso);
        expect(normalizeDateTimeInput('not-a-date')).toBe('not-a-date');
        expect(normalizeDateTimeInput('')).toBe('');
      });
    });
  });

  describe('coordinate pairing validation', () => {
    it('rejects when latitude is provided but longitude is omitted', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        latitude: 9.01,
        longitude: null,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        const latIssue = result.error.issues.find((i) => i.path.includes('latitude'));
        expect(latIssue?.message).toMatch(/both be provided or both be omitted/i);
      }
    });

    it('rejects when longitude is provided but latitude is omitted', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        latitude: null,
        longitude: 38.75,
      });
      expect(result.success).toBe(false);
    });

    it('rejects out-of-range coordinates', () => {
      const resultLat = createEventSchema.safeParse({
        ...validPayload,
        latitude: 95,
        longitude: 38.75,
      });
      expect(resultLat.success).toBe(false);

      const resultLng = createEventSchema.safeParse({
        ...validPayload,
        latitude: 9.01,
        longitude: 190,
      });
      expect(resultLng.success).toBe(false);
    });
  });

  describe('bannerUrl validation', () => {
    it('rejects invalid URL formats', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        bannerUrl: 'not-a-valid-url',
      });
      expect(result.success).toBe(false);
    });

    it('accepts empty string as bannerUrl', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        bannerUrl: '',
      });
      expect(result.success).toBe(true);
    });
  });
});

describe('updateEventSchema', () => {
  it('validates partial updates', () => {
    const result = updateEventSchema.safeParse({
      title: 'Updated Title Name',
      venue: 'New Venue Location',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe('Updated Title Name');
    }
  });

  it('rejects an empty update payload', () => {
    const result = updateEventSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/at least one field must be provided/i);
    }
  });

  it('validates date ordering when both dates are provided in update', () => {
    const start = new Date(Date.now() + 100000).toISOString();
    const end = new Date(Date.now() + 50000).toISOString();

    const result = updateEventSchema.safeParse({
      startAt: start,
      endAt: end,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const endIssue = result.error.issues.find((i) => i.path.includes('endAt'));
      expect(endIssue?.message).toMatch(/must be after start time/i);
    }
  });
});

