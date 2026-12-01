import React from 'react';
import type { Metadata } from 'next';
import { LandingView } from '@/components/landing/LandingView';

export const metadata: Metadata = {
  title: 'Rally — Event Management & Ticketing in Ethiopia',
  description:
    'Find events, pay with Chapa in birr, and walk in with signed QR codes. Or publish events, track live sales, and collect payouts.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Rally — Event Management & Ticketing in Ethiopia',
    description:
      'Find events, pay with Chapa in birr, and walk in with signed QR codes.',
    url: '/',
    type: 'website',
  },
};

/**
 * Public landing home page.
 * Renders the interactive marketing hero, feature steps, and event discovery CTA.
 *
 * @returns {React.ReactElement} Landing view component
 */
export default function PublicHomePage(): React.ReactElement {
  return <LandingView />;
}

