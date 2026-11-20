'use client';

import { useEffect, useRef, useState } from 'react';

export interface PollingContinuationInput {
  enabled: boolean;
  shouldStop: boolean;
  hasTimedOut: boolean;
}

export interface UseOrderPollingInput {
  enabled: boolean;
  shouldStop: boolean;
  intervalMs?: number;
  timeoutMs?: number;
  onPoll: () => void;
}

export interface OrderPollingResult {
  isPolling: boolean;
  hasTimedOut: boolean;
}

/**
 * Decides whether the bounded polling window is still active.
 *
 * @param {PollingContinuationInput} input Polling trigger, terminal state and timeout flag
 * @returns {boolean} True while polling should continue
 */
export function shouldContinuePolling({
  enabled,
  shouldStop,
  hasTimedOut,
}: PollingContinuationInput): boolean {
  return enabled && !shouldStop && !hasTimedOut;
}

/**
 * Polls the order on a bounded interval after returning from hosted checkout.
 * Stops on a terminal order state, after the timeout window, or when the view unmounts.
 * Reaching the timeout does not change payment state; it only changes the displayed copy.
 *
 * @param {UseOrderPollingInput} input Trigger, stop condition, timings and poll callback
 * @returns {OrderPollingResult} Current polling activity and timeout flag
 */
export function useOrderPolling({
  enabled,
  shouldStop,
  intervalMs = 3000,
  timeoutMs = 120000,
  onPoll,
}: UseOrderPollingInput): OrderPollingResult {
  const [hasTimedOut, setHasTimedOut] = useState(false);
  const onPollRef = useRef(onPoll);

  useEffect(() => {
    onPollRef.current = onPoll;
  }, [onPoll]);

  useEffect(() => {
    if (!shouldContinuePolling({ enabled, shouldStop, hasTimedOut })) {
      return;
    }

    const timeoutId = window.setTimeout(() => setHasTimedOut(true), timeoutMs);
    const intervalId = window.setInterval(() => onPollRef.current(), intervalMs);

    return () => {
      window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
    };
  }, [enabled, shouldStop, hasTimedOut, intervalMs, timeoutMs]);

  return {
    isPolling: shouldContinuePolling({ enabled, shouldStop, hasTimedOut }),
    hasTimedOut,
  };
}
