import React from 'react';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Money } from '@/components/shared';
import { cn } from '@/lib/utils/cn';

/**
 * A single platform metric. Values are supplied by the API; no aggregation is
 * performed in the browser.
 */
export interface AdminStatItem {
  id: string;
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  accent?: boolean;
  money?: boolean;
  href?: string;
}

/**
 * Props accepted by the platform statistics grid.
 */
export interface AdminStatsProps {
  items: AdminStatItem[];
  isLoading?: boolean;
  className?: string;
}

/**
 * Renders backend-provided platform metrics as a responsive card grid. Monetary
 * values are formatted by the shared Money component rather than recalculated.
 *
 * @param {AdminStatsProps} props Metric definitions and loading flag
 * @returns {React.ReactElement} Metrics grid
 */
export function AdminStats({
  items,
  isLoading = false,
  className,
}: AdminStatsProps): React.ReactElement {
  if (isLoading) {
    return (
      <div className={cn('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6', className)}>
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={`stat-skeleton-${index}`} className="p-5 sm:p-6 space-y-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-3 w-40" />
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className={cn('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6', className)}>
      {items.map((item) => {
        const Icon = item.icon;
        const value = item.money ? (
          <Money amount={item.value} includeFree={false} className="text-2xl font-bold font-display tabular-nums" />
        ) : (
          <span className="text-2xl font-bold font-display tabular-nums text-[var(--fg)]">
            {item.value}
          </span>
        );

        const content = (
          <Card
            className={cn(
              'p-5 sm:p-6 space-y-2 transition-colors',
              item.href && 'hover:border-[var(--fg)]',
              item.accent && 'border-emerald-500/30'
            )}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-xs uppercase tracking-wider text-[var(--muted)]">
                {item.label}
              </span>
              {Icon && (
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 text-[var(--muted)]',
                    item.accent && 'text-emerald-400'
                  )}
                  aria-hidden="true"
                />
              )}
            </div>
            <div className="flex items-baseline">{value}</div>
            {item.hint && (
              <p className="text-xs font-mono text-[var(--muted)] leading-relaxed">{item.hint}</p>
            )}
          </Card>
        );

        return item.href ? (
          <Link key={item.id} href={item.href} className="rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]">
            {content}
          </Link>
        ) : (
          <React.Fragment key={item.id}>{content}</React.Fragment>
        );
      })}
    </div>
  );
}
