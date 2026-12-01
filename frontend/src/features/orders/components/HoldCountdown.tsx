'use client';

import React from 'react';

export interface HoldCountdownProps {
  seconds: number;
}

const HOLD_WINDOW_SECONDS = 600;

/**
 * Formats a duration as a zero-padded mm:ss timer.
 *
 * @param {number} seconds Remaining hold duration in seconds
 * @returns {string} Timer text suitable for a display-only countdown
 */
function formatTimer(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60)
    .toString()
    .padStart(2, '0');
  const remainder = (safeSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

/**
 * Returns a screen-reader milestone announcement at key countdown thresholds
 * so assistive tech is not flooded every second.
 *
 * @param {number} seconds Remaining hold duration in seconds
 * @returns {string} Milestone text or empty string between milestones
 */
function getCountdownMilestone(seconds: number): string {
  if (seconds === 0) return 'Order hold expired.';
  if (seconds === 30) return '30 seconds remaining on your ticket hold.';
  if (seconds === 60) return '1 minute remaining on your ticket hold.';
  if (seconds === 120) return '2 minutes remaining on your ticket hold.';
  if (seconds === 300) return '5 minutes remaining on your ticket hold.';
  return '';
}

/**
 * Presentational hold indicator driven by a backend-derived second count.
 * It does not compute expiry; the order response remains authoritative.
 *
 * @param {HoldCountdownProps} props Remaining seconds reported for the order hold
 * @returns {React.ReactElement} Hold status pill and timer
 */
export function HoldCountdown({ seconds }: HoldCountdownProps): React.ReactElement {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const progress = Math.min(100, Math.max(0, (safeSeconds / HOLD_WINDOW_SECONDS) * 100));
  const milestone = getCountdownMilestone(safeSeconds);

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <span className="held-status-pill">
          <span className="pulsing-emerald-dot" aria-hidden="true" />
          HELD FOR YOU
        </span>
      </div>
      <div className="checkout-timer-row">
        <div className="timer-display-box">
          <span className="timer-label">Time remaining</span>
          <span className="timer-val" aria-label={`${formatTimer(safeSeconds)} remaining`}>
            {formatTimer(safeSeconds)}
          </span>
          <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {milestone}
          </span>
        </div>
        <div className="timer-gauge-box">
          <div className="timer-gauge-track">
            <div className="timer-gauge-fill" style={{ width: `${progress}%` }} />
          </div>
          <span className="timer-caption">Tickets reserved for your session</span>
        </div>
      </div>
    </div>
  );
}
