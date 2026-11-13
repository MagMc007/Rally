import React from 'react';
import { LucideIcon, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils/cn';

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 sm:p-12 text-center text-[var(--fg)]',
        className
      )}
      {...props}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] mb-4 shadow-sm">
        <Icon className="h-7 w-7 stroke-[1.5]" />
      </div>
      <h4 className="text-base sm:text-lg font-bold font-display uppercase tracking-tight text-[var(--fg)]">
        {title}
      </h4>
      <p className="mt-1.5 max-w-sm text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <div className="mt-6">
          <Button variant="default" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

