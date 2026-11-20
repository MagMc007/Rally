'use client';

import { useEffect, useRef, useState } from 'react';

export interface HoldCountdownInput {
  expiresAt: string | null;
  remainingHoldSeconds: number;
  enabled?: boolean;
  tickMs?: number;
  onExpire?: () => void;
}

export interface HoldCountdownResult {
  secondsLeft: number;
  isExpired: boolean;
}

/**
 * Converts a backend expiry snapshot into a client clock offset.
 *
 * @param {string | null} expiresAt ISO expiry timestamp returned by the API
 * @param {number} remainingHoldSeconds Hold seconds remaining at response time
 * @param {number} now Client clock reading at response time
 * @returns {number} Offset applied to the client clock when rendering the countdown
 */
export function deriveHoldOffset(
  expiresAt: string | null,
  remainingHoldSeconds: number,
  now: number
): number {
  if (!expiresAt) {
    return 0;
  }
  const expiresAtMs = Date.parse(expiresAt);
  if (Number.isNaN(expiresAtMs)) {
    return 0;
  }
  return expiresAtMs - remainingHoldSeconds * 1000 - now;
}

/**
 * Computes the whole-second count left on a hold using the derived clock offset.
 *
 * @param {string | null} expiresAt ISO expiry timestamp returned by the API
 * @param {number} offsetMs Offset produced by deriveHoldOffset
 * @param {number} now Current client clock reading
 * @returns {number} Remaining seconds, clamped at zero
 */
export function computeRemainingSeconds(
  expiresAt: string | null,
  offsetMs: number,
  now: number
): number {
  if (!expiresAt) {
    return 0;
  }
  const expiresAtMs = Date.parse(expiresAt);
  if (Number.isNaN(expiresAtMs)) {
    return 0;
  }
  return Math.max(0, Math.ceil((expiresAtMs - (now + offsetMs)) / 1000));
}

/**
 * Drives a display-only hold countdown from the backend expiry snapshot.
 * Reaching zero only triggers the supplied callback; the backend response still decides expiry.
 * Ticks are skipped while the tab is hidden and recomputed when it becomes visible again.
 *
 * @param {HoldCountdownInput} input Expiry snapshot, clock settings and expiry callback
 * @returns {HoldCountdownResult} Current display value and whether it has reached zero
 */
export function useHoldCountdown({
  expiresAt,
  remainingHoldSeconds,
  enabled = true,
  tickMs = 1000,
  onExpire,
}: HoldCountdownInput): HoldCountdownResult {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.floor(remainingHoldSeconds))
  );
  const offsetRef = useRef(0);
  const hasExpiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    hasExpiredRef.current = false;
    offsetRef.current = deriveHoldOffset(expiresAt, remainingHoldSeconds, Date.now());
  }, [expiresAt, remainingHoldSeconds]);

  useEffect(() => {
    if (!enabled || !expiresAt || typeof document === 'undefined') {
      return;
    }

    const tick = () => {
      if (document.visibilityState === 'hidden') {
        return;
      }
      const next = computeRemainingSeconds(expiresAt, offsetRef.current, Date.now());
      setSecondsLeft(next);
      if (next === 0 && !hasExpiredRef.current) {
        hasExpiredRef.current = true;
        onExpireRef.current?.();
      }
    };

    const intervalId = window.setInterval(tick, tickMs);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, expiresAt, tickMs]);

  return { secondsLeft, isExpired: secondsLeft <= 0 };
}
