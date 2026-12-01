'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/lib/constants/routes';
import { reportClientError } from '@/lib/monitoring/errorReporter';

export interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Root error boundary page catching uncaught runtime exceptions across route transitions.
 * Provides diagnostic digest tracking and recovery actions without unmounting root shells.
 *
 * @param {ErrorProps} props Component properties
 * @returns {React.ReactElement} Application error display
 */
export default function GlobalError({ error, reset }: ErrorProps): React.ReactElement {
  useEffect(() => {
    reportClientError(error, {
      source: 'route-error',
      digest: error.digest,
    });
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-8 bg-[var(--bg)] text-[var(--fg)] selection:bg-[var(--fg)] selection:text-[var(--bg)]">
      <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-10 shadow-2xl text-center flex flex-col items-center">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center mb-4 border border-rose-500/20 shadow-sm">
          <AlertTriangle size={24} />
        </div>

        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider bg-[var(--bg)] border border-[var(--line)] text-rose-400">
          Application Error
        </span>

        <h1 className="text-2xl sm:text-3xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-4">
          Something Went Wrong
        </h1>

        <p className="text-sm font-mono text-[var(--muted)] mt-2 leading-relaxed">
          {error.message || 'An unexpected error interrupted page rendering. Please try again.'}
        </p>

        {error.digest && (
          <span className="mt-3 text-[0.68rem] font-mono text-[var(--muted)]/70 bg-[var(--bg)] px-2 py-1 rounded border border-[var(--line)] max-w-full truncate">
            Digest: {error.digest}
          </span>
        )}

        <div className="mt-8 flex flex-col sm:flex-row gap-3 w-full">
          <Button
            type="button"
            variant="default"
            onClick={() => reset()}
            className="flex-1 font-mono text-xs uppercase tracking-wider flex items-center justify-center gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Try Again</span>
          </Button>

          <Button
            asChild
            variant="outline"
            className="flex-1 font-mono text-xs uppercase tracking-wider"
          >
            <Link href={ROUTES.HOME} className="flex items-center justify-center gap-2">
              <Home className="h-4 w-4" />
              <span>Return Home</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

