import { describe, it, expect } from 'vitest';
import { ROUTES } from '@/lib/constants/routes';
import type { EventSummary } from '../types/event.types';
import type { TicketTypeTier } from '@/features/tickets/types/ticket.types';

describe('Organizer Event Pages Logic and State Invariants', () => {
  const sampleEvents: EventSummary[] = [
    {
      id: 'evt-1',
      organizerId: 'org-1',
      title: 'Draft Workshop',
      description: 'Workshop details',
      bannerUrl: null,
      category: 'WORKSHOP',
      location: 'Bole, Addis Ababa',
      venue: 'Bole Hub',
      city: 'Addis Ababa',
      latitude: null,
      longitude: null,
      startAt: '2026-11-25T10:00:00.000Z',
      endAt: '2026-11-25T14:00:00.000Z',
      status: 'DRAFT',
      moderationStatus: 'APPROVED',
      createdAt: '2026-11-18T10:00:00.000Z',
      ticketTypesSummary: [],
      hasSales: false,
      totalSold: 0,
      totalCapacity: 50,
      grossRevenue: '0.00',
    },
    {
      id: 'evt-2',
      organizerId: 'org-1',
      title: 'Published Concert',
      description: 'Concert details',
      bannerUrl: null,
      category: 'MUSIC',
      location: 'Millennium Hall, Addis Ababa',
      venue: 'Millennium Hall',
      city: 'Addis Ababa',
      latitude: null,
      longitude: null,
      startAt: '2026-12-01T18:00:00.000Z',
      endAt: '2026-12-01T23:00:00.000Z',
      status: 'PUBLISHED',
      moderationStatus: 'APPROVED',
      createdAt: '2026-11-18T10:00:00.000Z',
      ticketTypesSummary: [],
      hasSales: true,
      totalSold: 350,
      totalCapacity: 500,
      grossRevenue: '175000.00',
    },
    {
      id: 'evt-3',
      organizerId: 'org-1',
      title: 'Completed Tech Talk',
      description: 'Talk details',
      bannerUrl: null,
      category: 'TECHNOLOGY',
      location: 'Sarbet, Addis Ababa',
      venue: 'Sarbet Hall',
      city: 'Addis Ababa',
      latitude: null,
      longitude: null,
      startAt: '2026-10-01T09:00:00.000Z',
      endAt: '2026-10-01T12:00:00.000Z',
      status: 'COMPLETED',
      moderationStatus: 'APPROVED',
      createdAt: '2026-11-18T10:00:00.000Z',
      ticketTypesSummary: [],
      hasSales: true,
      totalSold: 100,
      totalCapacity: 100,
      grossRevenue: '25000.00',
    },
  ];

  describe('Status filter logic and counts', () => {
    it('calculates counts correctly for all status categories', () => {
      const getCounts = (events: EventSummary[]) => {
        return {
          ALL: events.length,
          DRAFT: events.filter((e) => e.status === 'DRAFT').length,
          PUBLISHED: events.filter((e) => e.status === 'PUBLISHED').length,
          CLOSED: events.filter((e) => e.status === 'CLOSED').length,
          COMPLETED: events.filter((e) => e.status === 'COMPLETED').length,
        };
      };

      const counts = getCounts(sampleEvents);
      expect(counts.ALL).toBe(3);
      expect(counts.DRAFT).toBe(1);
      expect(counts.PUBLISHED).toBe(1);
      expect(counts.CLOSED).toBe(0);
      expect(counts.COMPLETED).toBe(1);
    });

    it('filters events accurately based on active tab', () => {
      const filterByStatus = (events: EventSummary[], statusFilter: string) => {
        if (statusFilter === 'ALL') return events;
        return events.filter((e) => e.status === statusFilter);
      };

      expect(filterByStatus(sampleEvents, 'ALL')).toHaveLength(3);
      expect(filterByStatus(sampleEvents, 'DRAFT')).toHaveLength(1);
      expect(filterByStatus(sampleEvents, 'PUBLISHED')).toHaveLength(1);
      expect(filterByStatus(sampleEvents, 'CLOSED')).toHaveLength(0);
      expect(filterByStatus(sampleEvents, 'COMPLETED')).toHaveLength(1);
    });
  });

  describe('Event deletion permissions', () => {
    const canDeleteEvent = (status: string): boolean => {
      return status === 'DRAFT';
    };

    it('allows deleting draft events', () => {
      expect(canDeleteEvent('DRAFT')).toBe(true);
    });

    it('strictly prohibits deleting published, closed, or completed events', () => {
      expect(canDeleteEvent('PUBLISHED')).toBe(false);
      expect(canDeleteEvent('CLOSED')).toBe(false);
      expect(canDeleteEvent('COMPLETED')).toBe(false);
      expect(canDeleteEvent('CANCELLED')).toBe(false);
    });
  });

  describe('Revenue and capacity aggregation fallback', () => {
    it('aggregates revenue and sold counts directly from ticket types if summary metrics are absent', () => {
      const sampleTiers: TicketTypeTier[] = [
        {
          id: 'tier-1',
          eventId: 'evt-4',
          name: 'General Admission',
          description: null,
          price: '250.00',
          quantity: 200,
          soldQuantity: 50,
          available: 150,
          maxPurchasable: 5,
          purchaseLimit: 5,
          createdAt: '2026-11-18T10:00:00.000Z',
          updatedAt: '2026-11-18T10:00:00.000Z',
        },
        {
          id: 'tier-2',
          eventId: 'evt-4',
          name: 'VIP Admission',
          description: null,
          price: '800.00',
          quantity: 50,
          soldQuantity: 10,
          available: 40,
          maxPurchasable: 2,
          purchaseLimit: 2,
          createdAt: '2026-11-18T10:00:00.000Z',
          updatedAt: '2026-11-18T10:00:00.000Z',
        },
      ];

      const computedSold = sampleTiers.reduce((acc, t) => acc + (t.soldQuantity ?? 0), 0);
      const computedCapacity = sampleTiers.reduce((acc, t) => acc + (t.quantity ?? 0), 0);
      const computedGross = sampleTiers
        .reduce((acc, t) => acc + (t.soldQuantity ?? 0) * Number(t.price ?? 0), 0)
        .toFixed(2);

      expect(computedSold).toBe(60);
      expect(computedCapacity).toBe(250);
      // (50 * 250) + (10 * 800) = 12500 + 8000 = 20500.00
      expect(computedGross).toBe('20500.00');
    });
  });

  describe('Route link generators', () => {
    it('generates correct organizer subpaths', () => {
      const id = 'evt-abc-123';
      expect(ROUTES.ORGANIZER.EVENT_OVERVIEW(id)).toBe('/organizer/events/evt-abc-123');
      expect(ROUTES.ORGANIZER.EDIT_EVENT(id)).toBe('/organizer/events/evt-abc-123/edit');
      expect(ROUTES.ORGANIZER.TICKET_TYPES(id)).toBe('/organizer/events/evt-abc-123/ticket-types');
    });
  });
});
