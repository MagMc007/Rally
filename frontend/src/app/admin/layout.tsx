'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { RequireRole } from '@/features/auth';
import { LogoMark } from '@/components/layout/LogoMark';
import { SidebarNav, Breadcrumbs, UserMenu, ADMIN_NAV_ITEMS } from '@/components/navigation';
import { useTheme } from '@/lib/hooks/useTheme';
import { ROUTES } from '@/lib/constants/routes';
import { Sun, Moon, Menu, X, ArrowUpRight } from 'lucide-react';

/**
 * Super Administrator workspace layout enforcing administrative permissions,
 * providing multi-portal hopping links, operational status monitoring indicators,
 * responsive sidebar controls, and breadcrumbs.
 *
 * @param {{ children: React.ReactNode }} props Layout properties
 * @returns {React.ReactElement} Authenticated super admin shell layout
 */
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();

  // Close mobile drawer on desktop resize and Escape keypress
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
    <RequireRole allowedRoles={['ADMIN']}>
      <div className="admin-root selection:bg-[var(--fg)] selection:text-[var(--bg)]">
        <a href="#main-content" className="skip-to-content">
          Skip to content
        </a>

        {/* Top Navbar */}
        <header className="admin-topbar">
          <div className="admin-topbar-inner">
            <div className="admin-brand-group">
              <Link
                href={ROUTES.ADMIN.DASHBOARD}
                className="admin-brand-btn"
                aria-label="Admin Dashboard Home"
              >
                <LogoMark />
                <span className="admin-brand-text">Rally</span>
              </Link>
              <span className="admin-badge-pill">SUPER ADMIN</span>
            </div>

            <div className="admin-top-actions">
              <Link
                href={ROUTES.ORGANIZER.DASHBOARD}
                className="admin-portal-link"
                title="Open Organizer Portal"
              >
                <span>ORGANIZER</span>
                <ArrowUpRight size={13} />
              </Link>

              <Link
                href={ROUTES.EXPLORE}
                className="admin-portal-link"
                title="Open Attendee Portal"
              >
                <span>ATTENDEE</span>
                <ArrowUpRight size={13} />
              </Link>

              <button
                type="button"
                className="admin-icon-btn theme-toggle"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>

              <UserMenu align="end" />

              <button
                type="button"
                className="admin-mobile-menu-btn"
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
        <div className="admin-shell">
          {/* Left Sidebar */}
          <aside className={`admin-sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
            <SidebarNav
              items={ADMIN_NAV_ITEMS}
              variant="admin"
              onItemClick={() => setMobileMenuOpen(false)}
            />

            <div className="admin-sidebar-footer">
              <span className="admin-sec-status">
                <span className="admin-sec-dot" />
                SYSTEM OPERATIONAL
              </span>
              <span className="admin-sec-sub">CHAPA GATEWAY LIVE · BIRR</span>
            </div>
          </aside>

          {/* Content Area */}
          <main id="main-content" className="admin-main-content">
            <div className="admin-content-container">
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

