import React from 'react';
import Link from 'next/link';
import { LogoMark } from './LogoMark';

/**
 * Shared application footer rendering branding, copyright, and system status information.
 *
 * @returns {React.ReactElement} Application footer
 */
export function Footer(): React.ReactElement {
  return (
    <footer className="border-t border-[var(--line)] bg-[var(--bg)] transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <Link
          href="/#top"
          className="brand flex items-center gap-2 font-display font-black text-lg text-[var(--fg)] hover:opacity-90"
        >
          <LogoMark />
          <span>Rally</span>
        </Link>
        <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-6 text-xs font-mono text-[var(--muted)]">
          <span>© 2026 Rally. All rights reserved.</span>
          <span className="hidden sm:inline">·</span>
          <span>Chapa Verified Payment Gateway</span>
        </div>
      </div>
    </footer>
  );
}

