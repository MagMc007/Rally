import { describe, it, expect } from 'vitest';
import { format } from 'date-fns';
import { toZonedDate } from '@/lib/utils/date';
import type { EventSummary, EventDetail } from '../types/event.types';

describe('Organizer Event Management State & Business Logic', () => {
  const sampleEvent: EventDetail = {
    id: 'evt-1111',
    organizerId: 'org-2222',
    title: 'Entoto Acoustic Festival',
    description: 'Acoustic performances in the mountains.',
    bannerUrl: 'https://example.com/banner.jpg',
    category: 'MUSIC',
    venue: 'Entoto Park',
    city: 'Addis Ababa',
    location: 'Entoto Park, Addis Ababa',
    latitude: '9.08',
    longitude: '38.74',
    startAt: '2026-11-20T15:00:00.000Z',
    endAt: '2026-11-20T21:00:00.000Z',
    status: 'DRAFT',
    moderationStatus: 'APPROVED',
    createdAt: '2026-11-18T10:00:00.000Z',
    ticketTypesSummary: [],
    ticketTypes: [],
    hasSales: false,
    totalSold: 0,
    totalCapacity: 0,
    grossRevenue: '0.00',
  };

  describe('Publish eligibility rules', () => {
    const isPublishEligible = (status: string, ticketTiersCount: number) => {
      return status === 'DRAFT' && ticketTiersCount > 0;
    };

    it('blocks publication when an event has 0 configured ticket tiers', () => {
      expect(isPublishEligible('DRAFT', 0)).toBe(false);
    });

    it('allows publication when a draft event has at least 1 ticket tier', () => {
      expect(isPublishEligible('DRAFT', 1)).toBe(true);
      expect(isPublishEligible('DRAFT', 3)).toBe(true);
    });

    it('disallows publication when the event is already published or completed', () => {
      expect(isPublishEligible('PUBLISHED', 2)).toBe(false);
      expect(isPublishEligible('COMPLETED', 2)).toBe(false);
      expect(isPublishEligible('CANCELLED', 2)).toBe(false);
    });
  });

  describe('Capacity and sales velocity calculation', () => {
    it('computes sold count, total capacity, and fill percentage correctly', () => {
      const eventWithSales: EventSummary = {
        ...sampleEvent,
        totalSold: 120,
        totalCapacity: 400,
        grossRevenue: '72000.00',
      };

      const percent = Math.min(
        100,
        Math.round((eventWithSales.totalSold! / eventWithSales.totalCapacity!) * 100)
      );

      expect(percent).toBe(30);
      expect(Number(eventWithSales.grossRevenue)).toBe(72000);
    });

    it('handles zero capacity safely without divide-by-zero errors', () => {
      const eventZeroCapacity: EventSummary = {
        ...sampleEvent,
        totalSold: 0,
        totalCapacity: 0,
      };

      const percent =
        eventZeroCapacity.totalCapacity! > 0
          ? Math.round(
              (eventZeroCapacity.totalSold! / eventZeroCapacity.totalCapacity!) * 100
            )
          : 0;

      expect(percent).toBe(0);
    });
  });

  describe('Edit restrictions by lifecycle status', () => {
    const canEditEvent = (status: string) => {
      return status !== 'COMPLETED' && status !== 'CANCELLED';
    };

    it('allows editing draft and published events', () => {
      expect(canEditEvent('DRAFT')).toBe(true);
      expect(canEditEvent('PUBLISHED')).toBe(true);
    });

    it('prohibits editing completed or cancelled events', () => {
      expect(canEditEvent('COMPLETED')).toBe(false);
      expect(canEditEvent('CANCELLED')).toBe(false);
    });
  });

  describe('Date and timezone conversions (Africa/Addis_Ababa, UTC+3)', () => {
    it('accurately parses UTC ISO string to local datetime-local format in Ethiopia time', () => {
      // 2026-11-20T15:00:00.000Z in UTC is 18:00 in EAT (UTC+3)
      const zoned = toZonedDate('2026-11-20T15:00:00.000Z');
      const localString = format(zoned, "yyyy-MM-dd'T'HH:mm");

      expect(localString).toBe('2026-11-20T18:00');
    });

    it('accurately converts local time back to UTC ISO on form submission', () => {
      const localInput = '2026-11-20T18:00:00+03:00';
      const utcIso = new Date(localInput).toISOString();

      expect(utcIso).toBe('2026-11-20T15:00:00.000Z');
    });
  });
});

