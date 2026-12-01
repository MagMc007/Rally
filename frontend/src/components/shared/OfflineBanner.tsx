'use client';

import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

/**
 * Displays a non-intrusive status banner when the browser loses network connectivity.
 * Announces connectivity changes via an aria-live polite region without clearing form state.
 *
 * @returns {React.ReactElement | null} Offline status banner when disconnected, or null online
 */
export function OfflineBanner(): React.ReactElement | null {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const syncStatus = () => {
      setIsOffline(typeof navigator !== 'undefined' && navigator.onLine === false);
    };

    syncStatus();
    window.addEventListener('online', syncStatus);
    window.addEventListener('offline', syncStatus);

    return () => {
      window.removeEventListener('online', syncStatus);
      window.removeEventListener('offline', syncStatus);
    };
  }, []);

  if (!isOffline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-amber-500/40 bg-amber-500/15 px-4 py-2 text-center font-mono text-xs font-semibold text-amber-200 backdrop-blur-md"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
      <span>You appear to be offline. Check your internet connection and retry.</span>
    </div>
  );
}

