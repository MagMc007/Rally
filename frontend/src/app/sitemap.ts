import type { MetadataRoute } from 'next';
import { serverFetch, type PaginatedResult } from '@/lib/api/server';
import type { EventSummary } from '@/features/events/types';

/**
 * Generates sitemap.xml dynamically with static public routes and published events.
 * Gracefully falls back to static routes if the backend API is unreachable at build time.
 *
 * @returns {Promise<MetadataRoute.Sitemap>} Sitemap entries for search engines
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/events`,
      changeFrequency: 'hourly',
      priority: 0.9,
    },
  ];

  try {
    const result = await serverFetch<PaginatedResult<EventSummary>>('/api/events?limit=100', {
      revalidate: 300,
      forwardCookies: false,
    });
    const items = result?.items ?? [];

    const eventRoutes: MetadataRoute.Sitemap = items
      .filter((event) => event.moderationStatus !== 'REMOVED')
      .map((event) => ({
        url: `${baseUrl}/events/${event.id}`,
        lastModified: event.updatedAt ? new Date(event.updatedAt) : undefined,
        changeFrequency: 'hourly',
        priority: 0.8,
      }));

    return [...staticRoutes, ...eventRoutes];
  } catch {
    return staticRoutes;
  }
}
