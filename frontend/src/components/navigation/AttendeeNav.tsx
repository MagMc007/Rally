'use client';

import React, { useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogoMark } from '@/components/layout/LogoMark';
import { UserMenu } from './UserMenu';
import { useSession } from '@/features/auth';
import { useTheme } from '@/lib/hooks/useTheme';
import { ROUTES } from '@/lib/constants/routes';
import { isRouteActive } from './nav-config';
import { Sun, Moon, ArrowUpRight } from 'lucide-react';

/**
 * Attendee navigation bar featuring centered pill routes,
 * multi-role portal switcher, theme toggling with circular view transition animation,
 * and user profile menu.
 *
 * @returns {React.ReactElement} Attendee navigation header
 */
export function AttendeeNav(): React.ReactElement {
  const pathname = usePathname();
  const { role, isAuthenticated, user } = useSession();
  const { theme, toggleTheme } = useTheme();

  const themeBtnRef = useRef<HTMLButtonElement | null>(null);
  const splashCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const splashRafRef = useRef<number | null>(null);

  const isOrganizerAllowed = role === 'ORGANIZER' || role === 'ADMIN';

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

  return (
    <>
      <header className="attendee-nav-bar">
        <div className="attendee-nav-container">
          {/* Brand */}
          <Link
            href="/#top"
            className="attendee-brand-btn"
            aria-label="Back to Rally home"
          >
            <LogoMark />
            <span className="brand-title">Rally</span>
          </Link>

          {/* Center Pill Navigation */}
          <nav className="attendee-center-pill" aria-label="Attendee navigation">
            <Link
              href={ROUTES.EXPLORE}
              className={`attendee-nav-pill-item ${
                isRouteActive(pathname, ROUTES.EXPLORE) ? 'active' : ''
              }`}
            >
              DISCOVER
            </Link>
            <Link
              href={ROUTES.ATTENDEE.MY_TICKETS}
              className={`attendee-nav-pill-item ${
                isRouteActive(pathname, ROUTES.ATTENDEE.MY_TICKETS) ? 'active' : ''
              }`}
            >
              MY TICKETS
            </Link>
            <Link
              href={ROUTES.ATTENDEE.ORDERS}
              className={`attendee-nav-pill-item ${
                isRouteActive(pathname, ROUTES.ATTENDEE.ORDERS) ? 'active' : ''
              }`}
            >
              ORDERS
            </Link>
          </nav>

          {/* Right Actions */}
          <div className="attendee-nav-right">
            {isOrganizerAllowed && (
              <Link
                href={ROUTES.ORGANIZER.DASHBOARD}
                className="organizer-attendee-view-btn font-mono text-[0.68rem] tracking-wider uppercase flex items-center gap-1"
                title="Switch to Organizer Portal"
              >
                <span>ORGANIZER</span>
                <ArrowUpRight size={12} />
              </Link>
            )}

            <button
              ref={themeBtnRef}
              type="button"
              className="theme-toggle-btn"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? (
                <Sun size={17} strokeWidth={2.2} />
              ) : (
                <Moon size={17} strokeWidth={2.2} />
              )}
            </button>

            {isAuthenticated && user ? (
              <UserMenu align="end" compact />
            ) : (
              <Link
                href={ROUTES.LOGIN}
                className="attendee-avatar-btn"
                title="Sign In"
                aria-label="Sign In"
              >
                AK
              </Link>
            )}
          </div>
        </div>
      </header>
      <canvas ref={splashCanvasRef} className="water-splash-canvas" aria-hidden="true" />
    </>
  );
}
