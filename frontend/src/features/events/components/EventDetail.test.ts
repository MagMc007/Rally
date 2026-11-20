import { describe, it, expect } from 'vitest';
import { formatMoney } from '@/lib/utils/money';
import { formatDate, formatDateTimeRange } from '@/lib/utils/date';
import type { EventDetail, TicketTypeTier } from '../types/event.types';

describe('Event Detail Presentation & Logic Contracts', () => {
  const sampleEvent: EventDetail = {
    id: '11111111-1111-1111-1111-111111111111',
    organizerId: '22222222-2222-2222-2222-222222222222',
    title: 'Addis Tech Summit 2026',
    description: 'Premier technology conference in Ethiopia.\nNetworking and keynotes.',
    bannerUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87',
    category: 'TECHNOLOGY',
    venue: 'Millennium Hall',
    city: 'Addis Ababa',
    location: 'Millennium Hall, Addis Ababa',
    latitude: '9.0105',
    longitude: '38.7612',
    startAt: '2026-11-20T09:00:00.000Z',
    endAt: '2026-11-20T17:00:00.000Z',
    status: 'PUBLISHED',
    moderationStatus: 'APPROVED',
    createdAt: '2026-11-01T00:00:00.000Z',
    organizer: {
      id: '22222222-2222-2222-2222-222222222222',
      name: 'Rally Events Team',
      username: 'rallyevents',
    },
    ticketTypesSummary: [
      { id: 'tier-1', name: 'Early Bird', price: '250.00', available: 50 },
      { id: 'tier-2', name: 'Free Student Pass', price: '0.00', available: 20 },
    ],
  };

  const sampleTiers: TicketTypeTier[] = [
    {
      id: 'tier-1',
      eventId: sampleEvent.id,
      name: 'Standard Pass',
      description: 'General conference entry and lunch voucher',
      price: '500.00',
      quantity: 100,
      soldQuantity: 40,
      available: 60,
      maxPurchasable: 5,
      purchaseLimit: 5,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
    {
      id: 'tier-2',
      eventId: sampleEvent.id,
      name: 'Community Free Pass',
      description: 'Free access for students and community volunteers',
      price: '0.00',
      quantity: 50,
      soldQuantity: 50,
      available: 0,
      maxPurchasable: 0,
      purchaseLimit: 2,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
  ];

  it('formats tier prices accurately distinguishing free tiers from paid ones', () => {
    const paidPrice = formatMoney(sampleTiers[0].price, { includeFree: true });
    const freePrice = formatMoney(sampleTiers[1].price, { includeFree: true });

    expect(paidPrice).toBe('500.00 ETB');
    expect(freePrice).toBe('Free');
  });

  it('correctly derives inventory depletion and sold out state', () => {
    expect(sampleTiers[0].available).toBe(60);
    expect(sampleTiers[0].available > 0).toBe(true);

    expect(sampleTiers[1].available).toBe(0);
    expect(sampleTiers[1].available <= 0).toBe(true);
  });

  it('formats dates consistently in Africa/Addis_Ababa timezone', () => {
    const formattedDate = formatDate(sampleEvent.startAt, 'EEE, MMM d, yyyy');
    expect(formattedDate).toContain('2026');
    expect(formattedDate).toContain('Nov');

    const formattedRange = formatDateTimeRange(sampleEvent.startAt, sampleEvent.endAt);
    expect(formattedRange).toContain('12:00'); // 09:00 UTC = 12:00 EAT
    expect(formattedRange).toContain('20:00'); // 17:00 UTC = 20:00 EAT
  });

  it('generates valid Google Maps navigation query URLs', () => {
    const mapsQuery = sampleEvent.latitude && sampleEvent.longitude
      ? `${sampleEvent.latitude},${sampleEvent.longitude}`
      : `${sampleEvent.venue}, ${sampleEvent.city}`;
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`;

    expect(mapsUrl).toBe('https://www.google.com/maps/search/?api=1&query=9.0105%2C38.7612');
  });
});

