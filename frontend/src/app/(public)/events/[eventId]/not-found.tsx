import React from 'react';
import Link from 'next/link';
import { CalendarX, ArrowLeft } from 'lucide-react';
import { ROUTES } from '@/lib/constants/routes';

/**
 * Not-found error page for unavailable, removed, or non-existent event identifiers.
 *
 * @returns {React.ReactElement} Event not found error view
 */
export default function EventNotFound(): React.ReactElement {
  return (
    <div className="wrap py-24 text-center">
      <div className="max-w-md mx-auto space-y-6">
        <div className="w-16 h-16 rounded-3xl bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center mx-auto text-[var(--muted)] shadow-inner">
          <CalendarX size={28} className="text-rose-400" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)]">
            Event Not Found
          </h1>
          <p className="text-sm text-[var(--muted)] leading-relaxed">
            This event may have been removed, concluded, or does not exist. Browse our public
            catalog to discover upcoming events across Ethiopia.
          </p>
        </div>

        <div>
          <Link
            href={ROUTES.EXPLORE}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--fg)] text-[var(--bg)] font-mono text-xs uppercase font-bold tracking-wider hover:bg-[var(--rainbow)] hover:text-[var(--on-rainbow)] transition-all shadow-md"
          >
            <ArrowLeft size={14} />
            <span>Discover Events</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

