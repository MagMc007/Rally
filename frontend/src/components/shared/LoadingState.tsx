import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface LoadingStateProps extends React.HTMLAttributes<HTMLDivElement> {
  message?: string;
  variant?: 'spinner' | 'card' | 'fullscreen';
}

export function LoadingState({
  message = 'Loading...',
  variant = 'spinner',
  className,
  ...props
}: LoadingStateProps) {
  if (variant === 'fullscreen') {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg)]/80 backdrop-blur-sm">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--fg)]" />
        <span className="mt-4 text-xs font-mono uppercase tracking-wider text-[var(--muted)]">
          {message}
        </span>
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-12 text-center',
          className
        )}
        {...props}
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--fg)]" />
        <span className="mt-3 text-xs font-mono uppercase tracking-wider text-[var(--muted)]">
          {message}
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn('flex items-center justify-center gap-3 py-8', className)}
      {...props}
    >
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--fg)]" />
      <span className="text-xs font-mono uppercase tracking-wider text-[var(--muted)]">
        {message}
      </span>
    </div>
  );
}

