import type { MetadataRoute } from 'next';

/**
 * Generates robots.txt allowing public discovery while disallowing
 * authenticated attendee, organizer, and admin workspaces.
 *
 * @returns {MetadataRoute.Robots} Crawler rules and sitemap pointer
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/events', '/events/'],
        disallow: [
          '/admin',
          '/organizer',
          '/orders',
          '/my-tickets',
          '/profile',
          '/become-organizer',
          '/diagnostics',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

