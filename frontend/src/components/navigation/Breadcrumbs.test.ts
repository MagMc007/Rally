import { describe, it, expect } from 'vitest';
import { formatSegmentLabel } from './Breadcrumbs';

describe('Breadcrumbs formatSegmentLabel', () => {
  it('maps standard application route segments to human-readable labels', () => {
    expect(formatSegmentLabel('dashboard')).toBe('Dashboard');
    expect(formatSegmentLabel('events')).toBe('Events');
    expect(formatSegmentLabel('new')).toBe('New Event');
    expect(formatSegmentLabel('check-in')).toBe('Check-In Scanner');
    expect(formatSegmentLabel('settlements')).toBe('Settlements & Fees');
    expect(formatSegmentLabel('my-tickets')).toBe('My Tickets');
    expect(formatSegmentLabel('become-organizer')).toBe('Become an Organizer');
  });

  it('maps dynamic UUID resource parameters to Details', () => {
    expect(formatSegmentLabel('550e8400-e29b-41d4-a716-446655440000')).toBe('Details');
    expect(formatSegmentLabel('c73bcdcc-eb29-4115-9ddf-a2123531ecc0')).toBe('Details');
  });

  it('converts hyphenated unknown segments into capitalized words', () => {
    expect(formatSegmentLabel('custom-feature-item')).toBe('Custom Feature Item');
  });
});

