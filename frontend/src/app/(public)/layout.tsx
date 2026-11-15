import React from 'react';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { Footer } from '@/components/layout/Footer';

/**
 * Public application shell layout wrapping discovery, marketing, and detail views.
 * Provides sticky branded header, accessibility skip link, and global footer.
 *
 * @param {{ children: React.ReactNode }} props Layout properties
 * @returns {React.ReactElement} Public shell layout
 */
export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--fg)] selection:bg-[var(--fg)] selection:text-[var(--bg)]">
      <a href="#main-content" className="skip-to-content">
        Skip to content
      </a>
      <PublicNavbar />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}

