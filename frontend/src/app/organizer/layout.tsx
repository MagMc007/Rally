'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { RequireRole } from '@/features/auth';
import { LogoMark } from '@/components/layout/LogoMark';
import { SidebarNav, UserMenu, ORGANIZER_NAV_ITEMS } from '@/components/navigation';
import { useTheme } from '@/lib/hooks/useTheme';
import { ROUTES } from '@/lib/constants/routes';
import { Sun, Moon, Menu, X } from 'lucide-react';

/**
 * Organizer workspace layout shell enforcing organizer role permissions,
 * rendering responsive sidebar navigation, theme controls, and core content shell.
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

  const themeBtnRef = useRef<HTMLButtonElement | null>(null);
  const splashCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const splashRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (splashRafRef.current) {
        cancelAnimationFrame(splashRafRef.current);
      }
    };
  }, []);

  /**
   * Toggles theme with expanding circular transition originating
   * from the toggle button.
   */
  const handleToggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    const btn = themeBtnRef.current;
    const canvas = splashCanvasRef.current;

    if (!btn) {
      toggleTheme();
      return;
    }

    const rect = btn.getBoundingClientRect();
    const ox = rect.left + rect.width / 2;
    const oy = rect.top + rect.height / 2;

    const W = window.innerWidth;
    const H = window.innerHeight;

    const maxRadius =
      Math.max(
        Math.hypot(ox, oy),
        Math.hypot(W - ox, oy),
        Math.hypot(ox, H - oy),
        Math.hypot(W - ox, H - oy)
      ) + 40;

    const doc = document as unknown as {
      startViewTransition?: (callback: () => void) => {
        ready: Promise<void>;
      };
    };

    if (typeof doc.startViewTransition === 'function') {
      try {
        const transition = doc.startViewTransition(() => {
          toggleTheme();
        });

        transition.ready
          .then(() => {
            document.documentElement.animate(
              [
                { clipPath: `circle(0px at ${ox}px ${oy}px)` },
                { clipPath: `circle(${maxRadius}px at ${ox}px ${oy}px)` },
              ],
              {
                duration: 620,
                easing: 'cubic-bezier(0.2, 0, 0, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {
            toggleTheme();
          });
        return;
      } catch {
        // Fallback to canvas pulse below if startViewTransition throws
      }
    }

    // Fallback: Canvas-based circular pulse animation
    toggleTheme();

    if (!canvas) return;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (splashRafRef.current) {
      cancelAnimationFrame(splashRafRef.current);
    }

    const startTime = performance.now();
    const duration = 550;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      ctx.clearRect(0, 0, W, H);

      const ease = 1 - Math.pow(1 - progress, 2.5);
      const currentRadius = maxRadius * ease;

      ctx.save();
      ctx.beginPath();
      ctx.arc(ox, oy, currentRadius, 0, Math.PI * 2);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle =
        nextTheme === 'light'
          ? `rgba(0, 0, 0, ${0.35 * (1 - progress)})`
          : `rgba(255, 255, 255, ${0.45 * (1 - progress)})`;
      ctx.stroke();
      ctx.restore();

      if (progress < 1) {
        splashRafRef.current = requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, W, H);
      }
    };

    splashRafRef.current = requestAnimationFrame(animate);
  };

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
            </div>

            <div className="organizer-top-actions">
              <button
                ref={themeBtnRef}
                type="button"
                className="organizer-icon-btn theme-toggle"
                onClick={handleToggleTheme}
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

        <canvas ref={splashCanvasRef} className="water-splash-canvas" aria-hidden="true" />
      </div>
    </RequireRole>
  );
}

