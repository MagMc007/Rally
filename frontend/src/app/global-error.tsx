'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { reportClientError } from '@/lib/monitoring/errorReporter';

export interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Root-level error boundary rendered when the root layout itself throws.
 * Supplies its own html/body tags so recovery remains functional without layout providers.
 *
 * @param {GlobalErrorProps} props Caught error and reset callback
 * @returns {React.ReactElement} Minimal root error recovery document
 */
export default function GlobalError({ error, reset }: GlobalErrorProps): React.ReactElement {
  useEffect(() => {
    reportClientError(error, {
      source: 'global-error',
      digest: error.digest,
    });
  }, [error]);

  return (
    <html lang="en" data-theme="dark">
      <body className="min-h-screen flex flex-col items-center justify-center bg-[#0a0a0f] text-[#f3f3ef] p-6 font-sans antialiased">
        <div className="w-full max-w-md rounded-3xl border border-[#26262f] bg-[#15151d] p-8 text-center shadow-2xl">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-rose-400">
            Critical Error
          </p>
          <h1 className="mt-3 text-2xl font-extrabold uppercase tracking-tight">
            Application Interrupted
          </h1>
          <p className="mt-2 font-mono text-sm text-[#a0a0ab]">
            {error.message || 'An unexpected error prevented the application from loading.'}
          </p>
          {error.digest && (
            <p className="mt-3 font-mono text-xs text-[#a0a0ab]/80">
              Digest: {error.digest}
            </p>
          )}
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="flex-1 rounded-full bg-[#f3f3ef] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#0a0a0f] transition-opacity hover:opacity-90"
            >
              Try Again
            </button>
            <Link
              href="/"
              className="flex-1 rounded-full border border-[#26262f] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#f3f3ef] transition-colors hover:bg-[#1b1b25]"
            >
              Return Home
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}

