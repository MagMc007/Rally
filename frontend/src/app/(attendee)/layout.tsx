'use client';

import React from 'react';
import { RequireAuth } from '@/features/auth';
import { AttendeeNav } from '@/components/navigation';
import { Footer } from '@/components/layout';

/**
 * Attendee layout shell enforcing user authentication,
 * providing the attendee navigation bar, skip link, and universal footer.
 *
 * @param {{ children: React.ReactNode }} props Layout properties
 * @returns {React.ReactElement} Authenticated attendee shell layout
 */
export default function AttendeeLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <RequireAuth>
      <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--fg)] selection:bg-[var(--fg)] selection:text-[var(--bg)]">
        <a href="#main-content" className="skip-to-content">
          Skip to content
        </a>
        <AttendeeNav />
        <main id="main-content" className="attendee-main-content">
          <div className="attendee-content-container">{children}</div>
        </main>
        <Footer />
      </div>
    </RequireAuth>
  );
}

