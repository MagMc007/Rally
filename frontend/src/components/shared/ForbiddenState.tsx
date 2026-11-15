'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils/cn';

export interface ForbiddenStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  message?: string;
  onReturnHome?: () => void;
  variant?: 'inline' | 'fullscreen';
}

/**
 * Accessible 403 Access Denied presentation indicating insufficient user privileges.
 * Rendered inline within restricted regions or as a dedicated full-viewport error display.
 *
 * @param {ForbiddenStateProps} props Component properties
 * @returns {React.ReactElement} Forbidden access state display
 */
export function ForbiddenState({
  title = 'Access Restricted',
  message = 'Your account does not possess the required permissions to view this section.',
  onReturnHome,
  variant = 'fullscreen',
  className,
  ...props
}: ForbiddenStateProps): React.ReactElement {
  const router = useRouter();

  const handleReturn = () => {
    if (onReturnHome) {
      onReturnHome();
    } else {
      router.push(ROUTES.HOME);
    }
  };

  const containerClass =
    variant === 'fullscreen'
      ? 'min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 sm:p-8'
      : 'flex items-center justify-center p-4 sm:p-6';

  return (
    <div className={cn(containerClass, className)} role="alert" aria-live="polite" {...props}>
      <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-8 shadow-2xl text-center">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto mb-4 border border-rose-500/20">
          <ShieldAlert size={24} />
        </div>
        <span className="font-mono text-xs uppercase tracking-wider text-rose-400 font-bold">
          403 Forbidden
        </span>
        <h2 className="text-2xl font-extrabold font-display uppercase tracking-tight text-[var(--fg)] mt-1">
          {title}
        </h2>
        <p className="text-sm text-[var(--muted)] mt-2 font-mono">
          {message}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          {onReturnHome ? (
            <Button
              type="button"
              variant="default"
              onClick={handleReturn}
              className="w-full font-mono text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Return to Home</span>
            </Button>
          ) : (
            <Button
              asChild
              variant="default"
              className="w-full font-mono text-xs uppercase tracking-wider"
            >
              <Link href={ROUTES.HOME} className="flex items-center justify-center gap-2">
                <ArrowLeft className="h-4 w-4" />
                <span>Return to Home</span>
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

