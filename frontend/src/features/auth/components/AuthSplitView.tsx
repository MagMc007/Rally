'use client';

import React, { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Sun, Moon, CheckCircle2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { LogoMark } from '@/components/layout/LogoMark';
import { useLoginMutation, useSignupMutation, useLogoutMutation } from '../api/authApi';
import { useSession } from '../hooks/useSession';
import { getSafeRedirectUrl } from '@/lib/utils/url';
import { ROUTES } from '@/lib/constants/routes';

interface AuthSplitViewProps {
  initialMode: 'login' | 'signup';
}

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

function getPasswordStrength(pass: string): { score: number; label: string } {
  if (!pass) return { score: 0, label: '' };
  let score = 0;
  if (pass.length >= 6) score++;
  if (pass.length >= 8) score++;
  if (/[0-9]/.test(pass) || /[^A-Za-z0-9]/.test(pass)) score++;
  if (pass.length >= 10 && /[A-Z]/.test(pass) && /[0-9]/.test(pass)) score++;
  score = Math.min(4, Math.max(1, score));

  const labels = ['', 'WEAK', 'FAIR', 'GOOD', 'STRONG'];
  return { score, label: labels[score] || 'STRONG' };
}

/**
 * Split-screen authentication view handling both Login and Signup workflows.
 * Strictly adheres to the reference draft design with live API integration.
 *
 * @param {AuthSplitViewProps} props Initial active mode ('login' | 'signup')
 * @returns {React.ReactElement} Responsive split authentication view
 */
export function AuthSplitView({ initialMode }: AuthSplitViewProps): React.ReactElement {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useSession();

  const [login, { isLoading: isLoginLoading }] = useLoginMutation();
  const [signup, { isLoading: isSignupLoading }] = useSignupMutation();
  const [logout] = useLogoutMutation();

  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const theme = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getServerSnapshot);
  const themeBtnRef = useRef<HTMLButtonElement | null>(null);
  const splashCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const splashRafRef = useRef<number | null>(null);

  // Form states
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');

  // Password visibility
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Validation & alerts
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [forgotSent, setForgotSent] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    return () => {
      if (splashRafRef.current) {
        cancelAnimationFrame(splashRafRef.current);
      }
    };
  }, []);

  const switchMode = (newMode: 'login' | 'signup') => {
    setMode(newMode);
    setSubmitted(false);
    setErrorMessage(null);
    setSuccessMessage(null);
    setForgotSent(false);

    // Update URL shallowly without full page reload
    if (newMode === 'login') {
      window.history.replaceState(null, '', ROUTES.LOGIN);
    } else {
      window.history.replaceState(null, '', ROUTES.SIGNUP);
    }
  };

  /**
   * Toggles light and dark themes with circular view transition animation
   * and canvas ripple fallback matching PublicNavbar exactly.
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

    // Use native View Transition for an expanding circular mask curve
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
   * Pre-fills inputs with demo account credentials for rapid testing.
   */
  const handlePrefillDemo = (
    demoEmail: string,
    demoPass: string,
    demoName?: string,
    demoPhone?: string
  ) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    if (demoName) {
      setFullName(demoName);
      setPasswordConfirm(demoPass);
      setPhone(demoPhone || '+251 91 123 4567');
    }
    setErrorMessage(null);
  };

  const strength = getPasswordStrength(password);

  // Field validation conditions
  const fullNameError = submitted && mode === 'signup' && !fullName.trim();
  const emailError = submitted && (!email.trim() || !email.includes('@'));
  const passwordError = submitted && (!password || password.length < (mode === 'signup' ? 8 : 4));
  const passwordConfirmError =
    submitted && mode === 'signup' && (!passwordConfirm || password !== passwordConfirm);

  const getTargetRedirect = (): string => {
    const nextParam = searchParams.get('next');
    return getSafeRedirectUrl(nextParam, ROUTES.HOME);
  };

  /**
   * Dispatches registration mutation and routes on successful response.
   */
  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    if (
      !fullName.trim() ||
      !email.trim() ||
      !email.includes('@') ||
      password.length < 8 ||
      password !== passwordConfirm
    ) {
      return;
    }

    try {
      await signup({
        name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim() || null,
      }).unwrap();

      setSuccessMessage('Account created! Welcome to Rally.');
      toast.success('Account created successfully');
      setTimeout(() => {
        router.push(getTargetRedirect());
      }, 700);
    } catch (err: unknown) {
      const apiError = err as { data?: { error?: { message?: string } }; message?: string };
      setErrorMessage(
        apiError?.data?.error?.message ||
          apiError?.message ||
          'Failed to create account. Please try again.'
      );
    }
  };

  /**
   * Dispatches login mutation and routes on successful response.
   */
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim() || !password) {
      return;
    }

    try {
      await login({
        email: email.trim().toLowerCase(),
        password,
      }).unwrap();

      setSuccessMessage('Welcome back! You are logged in.');
      toast.success('Signed in successfully');
      setTimeout(() => {
        router.push(getTargetRedirect());
      }, 500);
    } catch (err: unknown) {
      const apiError = err as { data?: { error?: { message?: string } }; message?: string };
      setErrorMessage(
        apiError?.data?.error?.message ||
          apiError?.message ||
          'Invalid email or password. Please try again.'
      );
    }
  };

  const isLoading = isLoginLoading || isSignupLoading;

  return (
    <>
      <canvas
        ref={splashCanvasRef}
        className="water-splash-canvas"
        aria-hidden="true"
      />

      <div className="auth-split-root">
        {/* Left Column: Form Section */}
        <div className="auth-split-left">
          <div className="auth-split-inner">
            {/* Header Bar */}
            <div className="auth-split-header">
              <Link href="/" className="auth-split-brand" aria-label="Back to Rally home">
                <LogoMark />
                <span className="brand-name">Rally</span>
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
                  <Sun size={17} strokeWidth={2.2} />
                ) : (
                  <Moon size={17} strokeWidth={2.2} />
                )}
              </button>
            </div>

            {/* Form Content */}
            <div className="auth-form-container">
              {/* Tag / Kicker with rainbow bar */}
              <div className="auth-kicker">
                <span className="auth-kicker-bar" aria-hidden="true" />
                <span className="auth-kicker-text">
                  {mode === 'signup' ? 'JOIN RALLY' : 'WELCOME BACK'}
                </span>
              </div>

              {/* Main Title */}
              <h1 className="auth-hero-heading">
                {mode === 'signup' ? 'SIGN UP.' : 'LOG IN.'}
              </h1>

              {/* Subtitle */}
              <p className="auth-hero-sub">
                One account to go to events or host your own.
              </p>

              {/* Current user session alert */}
              {user && (
                <div className="auth-session-pill">
                  <CheckCircle2 size={16} className="text-emerald-400" />
                  <span>
                    Signed in as <strong>{user.name}</strong> ({user.email})
                  </span>
                  <button
                    type="button"
                    className="auth-session-logout"
                    onClick={() => logout()}
                  >
                    Log out
                  </button>
                </div>
              )}

              {/* General error / success alert */}
              {errorMessage && (
                <div className="auth-msg-banner error" role="alert">
                  <AlertCircle size={16} />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="auth-msg-banner success" role="status">
                  <CheckCircle2 size={16} />
                  <span>{successMessage}</span>
                </div>
              )}

              {forgotSent && (
                <div className="auth-msg-banner info" role="status">
                  <CheckCircle2 size={16} />
                  <span>Password reset link simulated for {email || 'your email'}.</span>
                </div>
              )}

              {/* Form */}
              <form
                onSubmit={mode === 'signup' ? handleSignupSubmit : handleLoginSubmit}
                noValidate
                className="auth-exact-form"
              >
                {/* Full Name (Sign Up only) */}
                {mode === 'signup' && (
                  <div className="auth-exact-field">
                    <label className="auth-exact-label" htmlFor="auth-fullName">
                      FULL NAME
                    </label>
                    <input
                      id="auth-fullName"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Abebe Kebede"
                      autoComplete="name"
                      className={`auth-exact-input ${fullNameError ? 'has-error' : ''}`}
                    />
                    {fullNameError && (
                      <span className="auth-error-text">Enter your full name.</span>
                    )}
                  </div>
                )}

                {/* Phone Number (Sign Up only) */}
                {mode === 'signup' && (
                  <div className="auth-exact-field">
                    <label className="auth-exact-label" htmlFor="auth-phone">
                      PHONE NUMBER
                    </label>
                    <input
                      id="auth-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+251 91 234 5678"
                      autoComplete="tel"
                      className="auth-exact-input"
                    />
                  </div>
                )}

                {/* Email (Both) */}
                <div className="auth-exact-field">
                  <label className="auth-exact-label" htmlFor="auth-email">
                    EMAIL
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={mode === 'signup' ? 'abebe@example.com' : 'you@example.com'}
                    autoComplete="email"
                    className={`auth-exact-input ${emailError ? 'has-error' : ''}`}
                  />
                  {emailError && (
                    <span className="auth-error-text">Enter your email address.</span>
                  )}
                </div>

                {/* Password (Both) */}
                <div className="auth-exact-field">
                  <div className="auth-exact-field-head">
                    <label className="auth-exact-label" htmlFor="auth-password">
                      PASSWORD
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        className="auth-inline-link"
                        onClick={() => setForgotSent(true)}
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="auth-input-wrapper">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'At least 8 characters' : '••••••••'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      className={`auth-exact-input with-icon ${passwordError ? 'has-error' : ''}`}
                    />
                    <button
                      type="button"
                      className="auth-eye-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>

                  {/* Password strength meter in Sign Up mode */}
                  {mode === 'signup' && password.length > 0 && (
                    <div className="auth-strength-meter">
                      <div className="auth-strength-bars">
                        <div
                          className={`auth-bar-seg seg-1 ${strength.score >= 1 ? 'active' : ''}`}
                        />
                        <div
                          className={`auth-bar-seg seg-2 ${strength.score >= 2 ? 'active' : ''}`}
                        />
                        <div
                          className={`auth-bar-seg seg-3 ${strength.score >= 3 ? 'active' : ''}`}
                        />
                        <div
                          className={`auth-bar-seg seg-4 ${strength.score >= 4 ? 'active' : ''}`}
                        />
                      </div>
                      <span className="auth-strength-text">{strength.label}</span>
                    </div>
                  )}

                  {passwordError && (
                    <span className="auth-error-text">
                      {mode === 'signup'
                        ? 'Password must be at least 8 characters.'
                        : 'Enter your password.'}
                    </span>
                  )}
                </div>

                {/* Confirm Password (Sign Up only) */}
                {mode === 'signup' && (
                  <div className="auth-exact-field">
                    <label className="auth-exact-label" htmlFor="auth-confirm">
                      CONFIRM PASSWORD
                    </label>
                    <div className="auth-input-wrapper">
                      <input
                        id="auth-confirm"
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={passwordConfirm}
                        onChange={(e) => setPasswordConfirm(e.target.value)}
                        placeholder="Repeat your password"
                        autoComplete="new-password"
                        className={`auth-exact-input with-icon ${passwordConfirmError ? 'has-error' : ''}`}
                      />
                      <button
                        type="button"
                        className="auth-eye-toggle"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        aria-label={
                          showConfirmPassword
                            ? 'Hide password confirmation'
                            : 'Show password confirmation'
                        }
                      >
                        {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {passwordConfirmError && (
                      <span className="auth-error-text">
                        {!passwordConfirm ? 'Confirm your password.' : 'Passwords do not match.'}
                      </span>
                    )}
                  </div>
                )}

                {/* Submit Action Pill Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="auth-action-pill"
                >
                  {isLoading
                    ? 'PROCESSING...'
                    : mode === 'signup'
                    ? 'CREATE ACCOUNT →'
                    : 'LOG IN →'}
                </button>

                {/* Switcher Text */}
                <div className="auth-bottom-switch">
                  {mode === 'signup' ? (
                    <span>
                      Already have an account?{' '}
                      <button
                        type="button"
                        className="auth-underline-btn"
                        onClick={() => switchMode('login')}
                      >
                        LOG IN
                      </button>
                    </span>
                  ) : (
                    <span>
                      Don&apos;t have an account?{' '}
                      <button
                        type="button"
                        className="auth-underline-btn"
                        onClick={() => switchMode('signup')}
                      >
                        SIGN UP
                      </button>
                    </span>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Middle Vertical Rainbow Divider */}
        <div className="auth-vertical-rainbow" aria-hidden="true" />

        {/* Right Column: Hero Photo & Punchy Statement */}
        <div
          className="auth-split-right"
          style={{ backgroundImage: `url('/assets/aistudio/pic1_28e1669b.jpg')` }}
        >
          <div className="auth-photo-overlay">
            <div className="auth-photo-content">
              {/* Fact Badges Row */}
              <div className="auth-photo-badges">
                <span className="auth-badge-item">
                  <span className="auth-badge-dot" /> PAY WITH CHAPA
                </span>
                <span className="auth-badge-item">
                  <span className="auth-badge-dot" /> QR TICKETS
                </span>
                <span className="auth-badge-item">
                  <span className="auth-badge-dot" /> PRICES IN BIRR
                </span>
              </div>

              {/* Giant Punchy Headline */}
              <h2 className="auth-photo-headline">
                YOUR SEAT<br />STARTS HERE.
              </h2>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
