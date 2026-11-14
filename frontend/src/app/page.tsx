import React from 'react';
import type { Metadata } from 'next';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { LandingView } from '@/components/landing/LandingView';

export const metadata: Metadata = {
  title: 'Rally — Event Management & Ticketing in Ethiopia',
  description:
    'Find events, pay with Chapa in birr, and walk in with signed QR codes. Or publish events, track live sales, and collect payouts.',
};

/**
 * Root application landing page.
 * Renders the public brand navbar and the interactive marketing experience.
 *
 * @returns {React.ReactElement} Landing home page
 */
export default function HomePage(): React.ReactElement {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] selection:bg-[var(--fg)] selection:text-[var(--bg)]">
      <PublicNavbar />
      <LandingView />
    </div>
  );
}
