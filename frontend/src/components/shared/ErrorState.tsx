import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils/cn';
import type { ApiError } from '@/types/api';

export interface ErrorStateProps extends React.HTMLAttributes<HTMLDivElement> {
  error?: ApiError | Error | string | { message?: string; code?: string; status?: number } | null | unknown;
  title?: string;
  onRetry?: () => void;
  isRetrying?: boolean;
}

export function ErrorState({
  error,
  title = 'Something went wrong',
  onRetry,
  isRetrying = false,
  className,
  ...props
}: ErrorStateProps) {
  let message = 'An unexpected error occurred. Please try again.';
  let code: string | undefined;

  if (typeof error === 'string') {
    message = error;
  } else if (error && typeof error === 'object') {
    const errObj = error as Record<string, unknown>;
    if (typeof errObj.message === 'string' && errObj.message) {
      message = errObj.message;
    }
    if (errObj.code !== undefined && errObj.code !== null) {
      code = String(errObj.code);
    }
  }

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-rose-500/20 bg-rose-500/5 p-8 sm:p-12 text-center',
        className
      )}
      {...props}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-400 mb-4 shadow-sm">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h4 className="text-base sm:text-lg font-bold font-display uppercase tracking-tight text-[var(--fg)]">
        {title}
      </h4>
      <p className="mt-1.5 max-w-md text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
        {message}
      </p>
      {code && (
        <span className="mt-2 text-[0.7rem] font-mono uppercase tracking-wider text-[var(--muted)] opacity-75">
          Error code: {code}
        </span>
      )}
      {onRetry && (
        <div className="mt-6">
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            isLoading={isRetrying}
            className="border-rose-500/30 hover:bg-rose-500/10 text-rose-300"
          >
            <RefreshCw className="mr-2 h-3.5 w-3.5" />
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}
