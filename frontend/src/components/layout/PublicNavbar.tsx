'use client';

import React, { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogoMark } from './LogoMark';
import { useSession, useLogoutMutation } from '@/features/auth';
import { ROUTES } from '@/lib/constants/routes';
import { Sun, Moon, Menu, X } from 'lucide-react';

function subscribeToTheme(callback: () => void): () => void {
  window.addEventListener('storage', callback);
  return () => window.removeEventListener('storage', callback);
}

function getThemeSnapshot(): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'dark';
  const saved = localStorage.getItem('rally-theme');
  return saved === 'light' ? 'light' : 'dark';
}

function getServerSnapshot(): 'dark' | 'light' {
  return 'dark';
}

/**
 * Public application navbar rendering navigation links, theme toggle,
 * and session-aware authentication controls. Includes expanding circular
 * theme transition animation matching the draft design.
 *
 * @returns {React.ReactElement} Navigation header
 */
export function PublicNavbar(): React.ReactElement {
  const router = useRouter();
  const { user, isAuthenticated } = useSession();
  const [logout] = useLogoutMutation();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const theme = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getServerSnapshot);

  const themeBtnRef = useRef<HTMLButtonElement | null>(null);
  const splashCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const splashRafRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 760) {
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

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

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
      localStorage.setItem('rally-theme', nextTheme);
      document.documentElement.dataset.theme = nextTheme;
      window.dispatchEvent(new Event('storage'));
      return;
    }

    const rect = btn.getBoundingClientRect();
    const ox = rect.left + rect.width / 2;
    const oy = rect.top + rect.height / 2;

    const W = window.innerWidth;
    const H = window.innerHeight;

    // Maximum distance from the toggle button to the furthest viewport corner
    const maxRadius =
      Math.max(
        Math.hypot(ox, oy),
        Math.hypot(W - ox, oy),
        Math.hypot(ox, H - oy),
        Math.hypot(W - ox, H - oy)
      ) + 40;

    // Use native View Transition for a clean expanding circular curve
    const doc = document as unknown as {
      startViewTransition?: (callback: () => void) => {
        ready: Promise<void>;
      };
    };

    if (typeof doc.startViewTransition === 'function') {
      try {
        const transition = doc.startViewTransition(() => {
          localStorage.setItem('rally-theme', nextTheme);
          document.documentElement.dataset.theme = nextTheme;
          window.dispatchEvent(new Event('storage'));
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
            localStorage.setItem('rally-theme', nextTheme);
            document.documentElement.dataset.theme = nextTheme;
            window.dispatchEvent(new Event('storage'));
          });
        return;
      } catch {
        // Fallback to canvas pulse below if startViewTransition throws
      }
    }

    // Fallback: Canvas-based circular pulse animation
    localStorage.setItem('rally-theme', nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.dispatchEvent(new Event('storage'));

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

  /**
   * Handles user logout and navigates to the home view.
   */
  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch {
      // Local state resets automatically via onQueryStarted finally
    } finally {
      router.push(ROUTES.HOME);
      router.refresh();
    }
  };

  return (
    <>
      <header className={`navbar-container ${scrolled ? 'scrolled' : ''} ${mobileMenuOpen ? 'menu-open' : ''}`}>
        <div className="wrap nav">
          <Link
            className="brand"
            href="/#top"
            aria-label="Rally home"
            onClick={() => setMobileMenuOpen(false)}
          >
            <LogoMark />
            Rally
          </Link>
          <div className="nav-right">
            <ul className="nav-links">
              <li>
                <a href="#attendees">Attendees</a>
              </li>
              <li>
                <a href="#organizers">Organizers</a>
              </li>
              <li>
                <a href="#faq">FAQ</a>
              </li>
              {isAuthenticated && user ? (
                <li className="user-nav-item">
                  <span className="user-greeting" title={user.email ?? undefined}>
                    {user.name ? user.name.split(' ')[0] : 'User'}
                  </span>
                  <button
                    type="button"
                    className="auth-link-btn"
                    onClick={handleLogout}
                    style={{ fontSize: '0.8rem' }}
                  >
                    Logout
                  </button>
                </li>
              ) : (
                <li>
                  <Link href={ROUTES.LOGIN}>Log in</Link>
                </li>
              )}
            </ul>
            <Link className="pill nav-cta-desktop" href={ROUTES.SIGNUP}>
              Get started
            </Link>
            <button
              ref={themeBtnRef}
              type="button"
              className="theme-toggle-btn"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to night mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to night mode'}
            >
              {theme === 'dark' ? (
                <Sun size={18} strokeWidth={2.2} />
              ) : (
                <Moon size={18} strokeWidth={2.2} />
              )}
            </button>
            <button
              type="button"
              className="nav-mobile-toggle"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            className="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
          >
            <ul className="mobile-nav-links">
              <li>
                <a href="#attendees" onClick={() => setMobileMenuOpen(false)}>
                  For attendees
                </a>
              </li>
              <li>
                <a href="#organizers" onClick={() => setMobileMenuOpen(false)}>
                  For organizers
                </a>
              </li>
              <li>
                <a href="#faq" onClick={() => setMobileMenuOpen(false)}>
                  FAQ
                </a>
              </li>
              {isAuthenticated && user ? (
                <li className="mobile-nav-user-item">
                  <span className="user-greeting" title={user.email ?? undefined}>
                    Signed in as {user.name ? user.name.split(' ')[0] : 'User'}
                  </span>
                  <button
                    type="button"
                    className="auth-link-btn"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleLogout();
                    }}
                  >
                    Logout
                  </button>
                </li>
              ) : (
                <li>
                  <Link href={ROUTES.LOGIN} onClick={() => setMobileMenuOpen(false)}>
                    Log in
                  </Link>
                </li>
              )}
            </ul>
            <div className="mobile-nav-action">
              <Link
                className="mobile-nav-pill"
                href={ROUTES.SIGNUP}
                onClick={() => setMobileMenuOpen(false)}
              >
                Get started →
              </Link>
            </div>
          </div>
        )}
      </header>

      {mobileMenuOpen && (
        <div
          className="mobile-nav-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <canvas ref={splashCanvasRef} className="water-splash-canvas" aria-hidden="true" />
    </>
  );
}
