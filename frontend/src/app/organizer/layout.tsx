'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { RequireRole } from '@/features/auth';
import { LogoMark } from '@/components/layout/LogoMark';
import { SidebarNav, Breadcrumbs, UserMenu, ORGANIZER_NAV_ITEMS } from '@/components/navigation';
import { useTheme } from '@/lib/hooks/useTheme';
import { ROUTES } from '@/lib/constants/routes';
import { Sun, Moon, Menu, X, ArrowUpRight } from 'lucide-react';

/**
 * Organizer workspace layout shell enforcing organizer role permissions,
 * rendering responsive sidebar navigation, attendee view portal toggle,
 * theme controls, and breadcrumb hierarchy.
 *
 * @param {{ children: React.ReactNode }} props Layout properties
 * @returns {React.ReactElement} Authenticated organizer shell layout
 */
export default function OrganizerLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();

  // Close mobile drawer on resize to desktop viewports
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 768) {
        setMobileMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <RequireRole allowedRoles={['ORGANIZER', 'ADMIN']}>
      <div className="organizer-root selection:bg-[var(--fg)] selection:text-[var(--bg)]">
        <a href="#main-content" className="skip-to-content">
          Skip to content
        </a>

        {/* Top Navbar */}
        <header className="organizer-topbar">
          <div className="organizer-topbar-inner">
            <div className="organizer-brand-group">
              <Link
                href={ROUTES.ORGANIZER.DASHBOARD}
                className="organizer-brand-btn"
                aria-label="Organizer Dashboard Home"
              >
                <LogoMark />
                <span className="organizer-brand-text">Rally</span>
              </Link>
              <span className="organizer-badge-pill">ORGANIZER</span>
            </div>

            <div className="organizer-top-actions">
              <Link
                href={ROUTES.EXPLORE}
                className="organizer-attendee-view-btn"
                title="Switch to Attendee Portal"
              >
                <span>ATTENDEE VIEW</span>
                <ArrowUpRight size={13} />
              </Link>

              <button
                type="button"
                className="organizer-icon-btn theme-toggle"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>

              <UserMenu align="end" />

              <button
                type="button"
                className="organizer-mobile-menu-btn"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
        </header>

        {/* Main Shell with Sidebar */}
        <div className="organizer-shell">
          {/* Left Sidebar */}
          <aside className={`organizer-sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
            <SidebarNav
              items={ORGANIZER_NAV_ITEMS}
              variant="organizer"
              onItemClick={() => setMobileMenuOpen(false)}
            />

            <div className="organizer-sidebar-footer">
              <span className="sidebar-version-tag">RALLY ORGANIZER v2.4</span>
              <span className="sidebar-chapa-note">CHAPA VERIFIED · BIRR</span>
            </div>
          </aside>

          {/* Content Area */}
          <main id="main-content" className="organizer-main-content">
            <div className="organizer-content-container">
              <Breadcrumbs className="mb-4" />
              {children}
            </div>
          </main>
        </div>

        {/* Mobile backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black/60 z-50 md:hidden backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}
      </div>
    </RequireRole>
  );
}

