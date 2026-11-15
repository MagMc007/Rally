import React from 'react';
import Link from 'next/link';
import { LogoMark } from '@/components/layout/LogoMark';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/lib/constants/routes';
import { ArrowLeft, Compass } from 'lucide-react';

/**
 * Global 404 Not Found application error page.
 * Rendered when a requested route or dynamic resource is absent.
 *
 * @returns {React.ReactElement} Branded 404 view
 */
export default function NotFound(): React.ReactElement {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-8 bg-[var(--bg)] text-[var(--fg)] selection:bg-[var(--fg)] selection:text-[var(--bg)]">
      <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-10 shadow-2xl text-center flex flex-col items-center">
        <div className="w-12 h-12 flex items-center justify-center mb-6">
          <LogoMark />
        </div>

        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider bg-[var(--bg)] border border-[var(--line)] text-amber-400">
          404 Not Found
        </span>

        <h1 className="text-3xl sm:text-4xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-4">
          Page Not Found
        </h1>

        <p className="text-sm font-mono text-[var(--muted)] mt-3 leading-relaxed">
          The requested page or event does not exist, has been removed, or is temporarily unavailable.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row gap-3 w-full">
          <Button
            asChild
            variant="default"
            className="flex-1 font-mono text-xs uppercase tracking-wider"
          >
            <Link href={ROUTES.HOME} className="flex items-center justify-center gap-2">
              <ArrowLeft className="h-4 w-4" />
              <span>Return Home</span>
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            className="flex-1 font-mono text-xs uppercase tracking-wider"
          >
            <Link href={ROUTES.EXPLORE} className="flex items-center justify-center gap-2">
              <Compass className="h-4 w-4" />
              <span>Explore Events</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

