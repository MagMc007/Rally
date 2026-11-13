import { EventCategory } from '@/types/common';

export interface CategoryOption {
  value: EventCategory;
  label: string;
  description: string;
}

/**
 * Event categories synchronized with backend constants (events/constants.js).
 */
export const EVENT_CATEGORIES: CategoryOption[] = [
  { value: 'CONFERENCE', label: 'Conference', description: 'Professional conferences, keynotes, and conventions' },
  { value: 'WORKSHOP', label: 'Workshop', description: 'Hands-on training, masterclasses, and skill building' },
  { value: 'CONCERT', label: 'Concert', description: 'Live concerts, tours, and musical performances' },
  { value: 'MUSIC', label: 'Music', description: 'Music festivals, DJ sets, and acoustic sessions' },
  { value: 'TECHNOLOGY', label: 'Technology', description: 'Hackathons, tech talks, and developer meetups' },
  { value: 'BUSINESS', label: 'Business', description: 'Networking, startups, investing, and career fairs' },
  { value: 'ARTS', label: 'Arts & Culture', description: 'Theater, dance, film screenings, and cultural exhibitions' },
  { value: 'EXHIBITION', label: 'Exhibition', description: 'Art galleries, trade shows, and expo showcases' },
  { value: 'SPORTS', label: 'Sports & Fitness', description: 'Tournaments, matches, marathons, and wellness events' },
  { value: 'NETWORKING', label: 'Networking', description: 'Social gatherings, mixer events, and community meetups' },
  { value: 'COMMUNITY', label: 'Community', description: 'Local gatherings, charity events, and town halls' },
  { value: 'EDUCATION', label: 'Education', description: 'Seminars, academic lectures, and bootcamps' },
  { value: 'ENTERTAINMENT', label: 'Entertainment', description: 'Comedy shows, gaming, and lifestyle experiences' },
  { value: 'OTHER', label: 'Other', description: 'Specialized or uncategorized gatherings' },
];

export const CATEGORY_VALUES = EVENT_CATEGORIES.map((c) => c.value);

