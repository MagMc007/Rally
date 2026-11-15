import { describe, it, expect } from 'vitest';
import { getUserMenuLinks } from './nav-config';

describe('UserMenu navigation contracts', () => {
  it('supplies appropriate profile links for each persona', () => {
    const userLinks = getUserMenuLinks('USER');
    expect(userLinks.some((l) => l.href === '/become-organizer')).toBe(true);

    const organizerLinks = getUserMenuLinks('ORGANIZER');
    expect(organizerLinks.some((l) => l.href === '/organizer/dashboard')).toBe(true);
    expect(organizerLinks.some((l) => l.href === '/become-organizer')).toBe(false);

    const adminLinks = getUserMenuLinks('ADMIN');
    expect(adminLinks.some((l) => l.href === '/admin/dashboard')).toBe(true);
    expect(adminLinks.some((l) => l.href === '/organizer/dashboard')).toBe(true);
  });
});

